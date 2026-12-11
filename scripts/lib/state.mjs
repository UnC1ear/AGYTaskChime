import fs from 'node:fs';
import path from 'node:path';
import { writeJsonAtomic } from './config.mjs';
import { getStatePath } from './paths.mjs';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_RECENT_ITEMS = 20;

/**
 * Creates a fresh empty state object.
 * @returns {{ turns: object, lastNotifiedAt: object, recent: Array, lastPlayback: object|null }}
 */
export function createEmptyState() {
  return {
    turns: {},
    lastNotifiedAt: {},
    recent: [],
    lastPlayback: null,
  };
}

function normalizeState(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    turns: obj.turns && typeof obj.turns === 'object' && !Array.isArray(obj.turns) ? { ...obj.turns } : {},
    lastNotifiedAt:
      obj.lastNotifiedAt && typeof obj.lastNotifiedAt === 'object' && !Array.isArray(obj.lastNotifiedAt)
        ? { ...obj.lastNotifiedAt }
        : {},
    recent: Array.isArray(obj.recent) ? obj.recent.slice(0, MAX_RECENT_ITEMS) : [],
    lastPlayback:
      obj.lastPlayback && typeof obj.lastPlayback === 'object' && !Array.isArray(obj.lastPlayback)
        ? { ...obj.lastPlayback }
        : null,
  };
}

export function loadState(statePath = getStatePath()) {
  try {
    if (!fs.existsSync(statePath)) {
      return createEmptyState();
    }
    const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    return normalizeState(parsed);
  } catch {
    return createEmptyState();
  }
}

export function saveState(state, statePath = getStatePath()) {
  const normalized = normalizeState(state);
  writeJsonAtomic(statePath, normalized);
  return normalized;
}

/**
 * Extracts a short human-readable workspace label from hook payload metadata.
 */
export function extractWorkspaceName(payload) {
  const firstWorkspace =
    Array.isArray(payload?.workspacePaths) && payload.workspacePaths.length > 0
      ? payload.workspacePaths[0]
      : payload?.cwd;
  if (typeof firstWorkspace !== 'string' || !firstWorkspace.trim()) {
    return 'Antigravity';
  }
  const cleaned = firstWorkspace.replace(/[\\/]+$/, '');
  return path.basename(cleaned) || cleaned;
}

export function truncateSummary(text, maxLen = 80) {
  if (typeof text !== 'string') return '';
  const singleLine = text.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= maxLen) return singleLine;
  return `${singleLine.slice(0, maxLen - 1)}…`;
}

/**
 * Upserts conversation metadata into recent history and prunes stale turn/cooldown records.
 */
export function recordRecent(state, payload, nowMs = Date.now()) {
  const conversationId = payload?.conversationId;
  if (typeof conversationId !== 'string' || !conversationId.trim()) {
    return;
  }

  const workspace = extractWorkspaceName(payload);
  const lastUserInput = truncateSummary(payload?.lastUserInput ?? '', 80);

  const filtered = (state.recent ?? []).filter((entry) => entry?.conversationId !== conversationId);
  filtered.unshift({
    conversationId,
    workspace,
    lastUserInput,
    updatedAt: nowMs,
  });
  state.recent = filtered.slice(0, MAX_RECENT_ITEMS);

  const cutoff = nowMs - SEVEN_DAYS_MS;
  for (const [cid, turn] of Object.entries(state.turns)) {
    if (!turn || typeof turn.startedAt !== 'number' || turn.startedAt < cutoff) {
      delete state.turns[cid];
    }
  }
  for (const [cid, ts] of Object.entries(state.lastNotifiedAt)) {
    if (typeof ts !== 'number' || ts < cutoff) {
      delete state.lastNotifiedAt[cid];
    }
  }
}
