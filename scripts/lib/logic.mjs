import { extractWorkspaceName, recordRecent, truncateSummary } from './state.mjs';

const NORMAL_STOP_REASONS = new Set(['NO_TOOL_CALL', 'TERMINAL_STEP_TYPE', 'INJECTED_RESPONSE', '']);
const ERROR_STOP_REASONS = new Set([
  'ERROR',
  'MAX_INVOCATIONS',
  'MAX_FORCED_INVOCATIONS',
  'MAX_TOKEN_BUDGET_EXCEEDED',
  'TERMINAL_CUSTOM_HOOK',
]);

function classifyStopKind(payload) {
  const reason = typeof payload?.terminationReason === 'string' ? payload.terminationReason.trim() : '';
  if (reason === 'USER_CANCELED') {
    return null;
  }

  const hasErrorText = typeof payload?.error === 'string' && payload.error.trim().length > 0;
  if (ERROR_STOP_REASONS.has(reason) || (hasErrorText && !NORMAL_STOP_REASONS.has(reason))) {
    return 'error';
  }
  if (hasErrorText && reason === '') {
    return 'error';
  }
  if (NORMAL_STOP_REASONS.has(reason)) {
    return 'complete';
  }
  return null;
}

function formatDuration(elapsedMs) {
  const seconds = Math.max(0, Math.round(elapsedMs / 1000));
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

function buildNotificationText(kind, payload, elapsedMs) {
  const workspace = extractWorkspaceName(payload);
  const summary = truncateSummary(payload?.lastUserInput ?? '', 70);
  const durationText = elapsedMs > 0 ? ` (${formatDuration(elapsedMs)})` : '';

  const labels = {
    complete: `Task Complete${durationText}`,
    error: `Task Stopped With Issue${durationText}`,
    question: `Input Needed${durationText}`,
  };

  const title = `${workspace} — ${labels[kind] ?? 'Antigravity'}`;
  const message = summary || (kind === 'error' ? truncateSummary(payload?.error ?? 'Check conversation for details.', 80) : 'Conversation is ready.');
  return { title, message };
}

function shouldNotify(kind, conversationId, elapsedMs, config, state, nowMs) {
  if (!config?.enabled) return false;
  if (!config?.events?.[kind]) return false;

  if (conversationId && Array.isArray(config.mutedConversations) && config.mutedConversations.includes(conversationId)) {
    return false;
  }

  const bypassList = Array.isArray(config.bypassDurationForEvents) ? config.bypassDurationForEvents : [];
  if (!bypassList.includes(kind)) {
    const minMs = (Number(config.minDurationSeconds) || 0) * 1000;
    if (elapsedMs < minMs) {
      return false;
    }
  }

  if (conversationId) {
    const lastTs = state.lastNotifiedAt?.[conversationId];
    const cooldownMs = Number(config.cooldownMs) || 0;
    if (typeof lastTs === 'number' && nowMs - lastTs < cooldownMs) {
      return false;
    }
  }

  return true;
}

/**
 * Evaluates a hook payload against config and state without side effects.
 * Mutates the passed `state` object in place and sets `stateChanged` accordingly.
 * @param {object} payload
 * @param {object} config
 * @param {object} state
 * @param {number} [nowMs]
 * @returns {{ action: 'none'|'notify', kind?: 'complete'|'error'|'question', elapsedMs?: number, title?: string, message?: string, stateChanged: boolean, output: object }}
 */
export function evaluateHookEvent(payload, config, state, nowMs = Date.now()) {
  const eventName = payload?.hookEventName;
  const conversationId = typeof payload?.conversationId === 'string' ? payload.conversationId : '';

  if (eventName === 'PreInvocation') {
    const invocationNum = payload?.invocationNum;
    const isTurnStart = invocationNum === 0 || (invocationNum === undefined && conversationId && !state.turns[conversationId]);
    if (!isTurnStart) {
      return { action: 'none', stateChanged: false, output: {} };
    }
    if (conversationId) {
      state.turns[conversationId] = { startedAt: nowMs };
      recordRecent(state, payload, nowMs);
      return { action: 'none', stateChanged: true, output: {} };
    }
    return { action: 'none', stateChanged: false, output: {} };
  }

  if (eventName === 'PostToolUse') {
    if (payload?.toolCall?.name === 'ask_question' && conversationId) {
      // Reset start time so user think/answer time does not count toward post-answer task duration.
      state.turns[conversationId] = { startedAt: nowMs };
      return { action: 'none', stateChanged: true, output: {} };
    }
    return { action: 'none', stateChanged: false, output: {} };
  }

  if (eventName === 'PreToolUse') {
    if (payload?.toolCall?.name !== 'ask_question') {
      return { action: 'none', stateChanged: false, output: { decision: 'allow' } };
    }

    const startedAt = conversationId ? state.turns?.[conversationId]?.startedAt : undefined;
    const elapsedMs = typeof startedAt === 'number' ? Math.max(0, nowMs - startedAt) : 0;

    if (!shouldNotify('question', conversationId, elapsedMs, config, state, nowMs)) {
      return { action: 'none', stateChanged: false, output: { decision: 'allow' } };
    }

    if (conversationId) {
      state.lastNotifiedAt[conversationId] = nowMs;
      recordRecent(state, payload, nowMs);
    }

    const { title, message } = buildNotificationText('question', payload, elapsedMs);
    return {
      action: 'notify',
      kind: 'question',
      elapsedMs,
      title,
      message,
      stateChanged: true,
      output: { decision: 'allow' },
    };
  }

  if (eventName === 'Stop') {
    let stateChanged = false;
    const startedAt = conversationId ? state.turns?.[conversationId]?.startedAt : undefined;
    const elapsedMs = typeof startedAt === 'number' ? Math.max(0, nowMs - startedAt) : 0;

    if (conversationId && state.turns[conversationId]) {
      delete state.turns[conversationId];
      stateChanged = true;
    }
    if (conversationId) {
      recordRecent(state, payload, nowMs);
      stateChanged = true;
    }

    const kind = classifyStopKind(payload);
    if (!kind) {
      return { action: 'none', stateChanged, output: { decision: 'allow' } };
    }

    if (kind === 'complete' && config?.requireFullyIdle && payload?.fullyIdle === false) {
      return { action: 'none', stateChanged, output: { decision: 'allow' } };
    }

    if (!shouldNotify(kind, conversationId, elapsedMs, config, state, nowMs)) {
      return { action: 'none', stateChanged, output: { decision: 'allow' } };
    }

    if (conversationId) {
      state.lastNotifiedAt[conversationId] = nowMs;
      stateChanged = true;
    }

    const { title, message } = buildNotificationText(kind, payload, elapsedMs);
    return {
      action: 'notify',
      kind,
      elapsedMs,
      title,
      message,
      stateChanged,
      output: { decision: 'allow' },
    };
  }

  return { action: 'none', stateChanged: false, output: {} };
}
