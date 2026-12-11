import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DEFAULT_CONFIG, loadConfig, resolveSoundPath, saveConfig } from '../scripts/lib/config.mjs';
import { evaluateHookEvent } from '../scripts/lib/logic.mjs';
import { checkNotifyBackend, sendDesktopNotificationWithResult } from '../scripts/lib/notify.mjs';
import { SOUND_THEMES, getDataDir, getPluginRoot, normalizeFsPath } from '../scripts/lib/paths.mjs';
import { createEmptyState, loadState } from '../scripts/lib/state.mjs';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(TESTS_DIR, '..');
const HOOK_SCRIPT = path.join(PLUGIN_ROOT, 'scripts', 'hook.mjs');

function makeConfig(overrides = {}) {
  return {
    ...structuredClone(DEFAULT_CONFIG),
    ...overrides,
    events: { ...DEFAULT_CONFIG.events, ...(overrides.events ?? {}) },
    sounds: { ...DEFAULT_CONFIG.sounds, ...(overrides.sounds ?? {}) },
  };
}

test('PreInvocation records turn start only on invocationNum === 0', () => {
  const config = makeConfig();
  const state = createEmptyState();

  const r0 = evaluateHookEvent(
    {
      hookEventName: 'PreInvocation',
      invocationNum: 0,
      conversationId: 'conv-1',
      workspacePaths: ['C:/projects/demo'],
      lastUserInput: 'Refactor auth flow',
    },
    config,
    state,
    1000,
  );
  assert.equal(r0.action, 'none');
  assert.equal(r0.stateChanged, true);
  assert.deepEqual(r0.output, {});
  assert.equal(state.turns['conv-1'].startedAt, 1000);

  const r1 = evaluateHookEvent(
    {
      hookEventName: 'PreInvocation',
      invocationNum: 1,
      conversationId: 'conv-1',
    },
    config,
    state,
    8000,
  );
  assert.equal(r1.action, 'none');
  assert.equal(r1.stateChanged, false);
  assert.equal(state.turns['conv-1'].startedAt, 1000);
});

test('Stop NO_TOOL_CALL respects minDurationSeconds and clears active turn', () => {
  const config = makeConfig({ minDurationSeconds: 10 });
  const state = createEmptyState();
  state.turns['conv-1'] = { startedAt: 1000 };

  // Too fast: 4 seconds -> silent, turn cleared
  const fastStop = evaluateHookEvent(
    {
      hookEventName: 'Stop',
      conversationId: 'conv-1',
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
      workspacePaths: ['C:/projects/demo'],
    },
    config,
    state,
    5000,
  );
  assert.equal(fastStop.action, 'none');
  assert.deepEqual(fastStop.output, { decision: 'allow' });
  assert.equal(state.turns['conv-1'], undefined);

  // Slow enough: 12 seconds -> notifies complete
  state.turns['conv-1'] = { startedAt: 10_000 };
  const slowStop = evaluateHookEvent(
    {
      hookEventName: 'Stop',
      conversationId: 'conv-1',
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
      workspacePaths: ['C:/projects/demo'],
      lastUserInput: 'Implement caching layer',
    },
    config,
    state,
    22_000,
  );
  assert.equal(slowStop.action, 'notify');
  assert.equal(slowStop.kind, 'complete');
  assert.deepEqual(slowStop.output, { decision: 'allow' });
  assert.match(slowStop.title, /demo/);
});

test('Stop respects requireFullyIdle for normal completion but not for errors', () => {
  const config = makeConfig({ minDurationSeconds: 10, requireFullyIdle: true });
  const state = createEmptyState();

  state.turns['conv-1'] = { startedAt: 0 };
  const nonIdleComplete = evaluateHookEvent(
    {
      hookEventName: 'Stop',
      conversationId: 'conv-1',
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: false,
    },
    config,
    state,
    15_000,
  );
  assert.equal(nonIdleComplete.action, 'none');

  // With requireFullyIdle disabled, it notifies
  const relaxedCfg = makeConfig({ minDurationSeconds: 10, requireFullyIdle: false });
  state.turns['conv-1'] = { startedAt: 0 };
  const allowedComplete = evaluateHookEvent(
    {
      hookEventName: 'Stop',
      conversationId: 'conv-1',
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: false,
    },
    relaxedCfg,
    state,
    20_000,
  );
  assert.equal(allowedComplete.action, 'notify');
  assert.equal(allowedComplete.kind, 'complete');

  // Error ignores fullyIdle=false
  state.turns['conv-2'] = { startedAt: 0 };
  const errStop = evaluateHookEvent(
    {
      hookEventName: 'Stop',
      conversationId: 'conv-2',
      terminationReason: 'ERROR',
      error: 'Tool timeout',
      fullyIdle: false,
    },
    config,
    state,
    15_000,
  );
  assert.equal(errStop.action, 'notify');
  assert.equal(errStop.kind, 'error');
});

test('Stop USER_CANCELED never notifies', () => {
  const config = makeConfig({ minDurationSeconds: 0 });
  const state = createEmptyState();
  state.turns['conv-1'] = { startedAt: 0 };

  const res = evaluateHookEvent(
    {
      hookEventName: 'Stop',
      conversationId: 'conv-1',
      terminationReason: 'USER_CANCELED',
      fullyIdle: true,
    },
    config,
    state,
    30_000,
  );
  assert.equal(res.action, 'none');
  assert.deepEqual(res.output, { decision: 'allow' });
});

test('PreToolUse & PostToolUse on ask_question handle duration and reset timer', () => {
  const config = makeConfig({ minDurationSeconds: 10 });
  const state = createEmptyState();
  state.turns['conv-q'] = { startedAt: 1000 };

  // Below threshold: silent
  const earlyAsk = evaluateHookEvent(
    {
      hookEventName: 'PreToolUse',
      conversationId: 'conv-q',
      toolCall: { name: 'ask_question' },
    },
    config,
    state,
    4000,
  );
  assert.equal(earlyAsk.action, 'none');
  assert.deepEqual(earlyAsk.output, { decision: 'allow' });

  // Above threshold: notifies question
  const lateAsk = evaluateHookEvent(
    {
      hookEventName: 'PreToolUse',
      conversationId: 'conv-q',
      toolCall: { name: 'ask_question' },
      workspacePaths: ['C:/repo'],
    },
    config,
    state,
    15_000,
  );
  assert.equal(lateAsk.action, 'notify');
  assert.equal(lateAsk.kind, 'question');
  assert.deepEqual(lateAsk.output, { decision: 'allow' });

  // PostToolUse resets startedAt after user answers
  const postAsk = evaluateHookEvent(
    {
      hookEventName: 'PostToolUse',
      conversationId: 'conv-q',
      toolCall: { name: 'ask_question' },
    },
    config,
    state,
    60_000,
  );
  assert.equal(postAsk.stateChanged, true);
  assert.equal(state.turns['conv-q'].startedAt, 60_000);

  // Quick stop 3s after answer is silent
  const quickStop = evaluateHookEvent(
    {
      hookEventName: 'Stop',
      conversationId: 'conv-q',
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
    },
    config,
    state,
    63_000,
  );
  assert.equal(quickStop.action, 'none');
});

test('Per-conversation mute and cooldown filter duplicate or muted chimes', () => {
  const config = makeConfig({ minDurationSeconds: 0, cooldownMs: 2000, mutedConversations: ['conv-muted'] });
  const state = createEmptyState();

  state.turns['conv-muted'] = { startedAt: 0 };
  const mutedRes = evaluateHookEvent(
    {
      hookEventName: 'Stop',
      conversationId: 'conv-muted',
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
    },
    config,
    state,
    5000,
  );
  assert.equal(mutedRes.action, 'none');

  // Unmuted conversation notifies, then cooldown blocks immediate repeat
  state.turns['conv-ok'] = { startedAt: 0 };
  const first = evaluateHookEvent(
    {
      hookEventName: 'Stop',
      conversationId: 'conv-ok',
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
    },
    config,
    state,
    5000,
  );
  assert.equal(first.action, 'notify');

  state.turns['conv-ok'] = { startedAt: 5000 };
  const withinCooldown = evaluateHookEvent(
    {
      hookEventName: 'Stop',
      conversationId: 'conv-ok',
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
    },
    config,
    state,
    6000,
  );
  assert.equal(withinCooldown.action, 'none');
});

test('Bundled default WAV sound files exist across all themes and fallback cleanly', () => {
  for (const theme of SOUND_THEMES) {
    const config = makeConfig({ theme });
    for (const kind of ['complete', 'error', 'question']) {
      const resolved = resolveSoundPath(kind, config, PLUGIN_ROOT);
      assert.ok(resolved, `Expected resolved path for theme=${theme}, kind=${kind}`);
      const header = fs.readFileSync(resolved).subarray(0, 4).toString('ascii');
      assert.equal(header, 'RIFF');
    }
  }

  // Unknown theme falls back cleanly to default
  const fallbackCfg = makeConfig({ theme: 'nonexistent-theme' });
  const fallbackPath = resolveSoundPath('complete', fallbackCfg, PLUGIN_ROOT);
  assert.equal(fallbackPath, path.join(PLUGIN_ROOT, 'assets', 'sounds', 'complete.wav'));
});

test('bypassDurationForEvents skips minDurationSeconds threshold', () => {
  const config = makeConfig({
    minDurationSeconds: 10,
    bypassDurationForEvents: ['error', 'question'],
  });
  const state = createEmptyState();
  state.turns['conv-b'] = { startedAt: 1000 };

  const quickErr = evaluateHookEvent(
    {
      hookEventName: 'Stop',
      conversationId: 'conv-b',
      terminationReason: 'ERROR',
      error: 'Immediate failure',
    },
    config,
    state,
    2000,
  );
  assert.equal(quickErr.action, 'notify');
  assert.equal(quickErr.kind, 'error');

  state.turns['conv-q'] = { startedAt: 1000 };
  const quickQuestion = evaluateHookEvent(
    {
      hookEventName: 'PreToolUse',
      conversationId: 'conv-q',
      toolCall: { name: 'ask_question' },
    },
    config,
    state,
    2500,
  );
  assert.equal(quickQuestion.action, 'notify');
  assert.equal(quickQuestion.kind, 'question');
});

test('hook.mjs subprocess fails open on empty or malformed stdin', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'task-chime-failopen-'));
  try {
    const env = { ...process.env, PLUGIN_ROOT, PLUGIN_DATA: tempDir };
    for (const badInput of ['', 'not-json{']) {
      const stdout = execFileSync(process.execPath, [HOOK_SCRIPT], {
        input: badInput,
        env,
        encoding: 'utf8',
      });
      assert.deepEqual(JSON.parse(stdout.trim()), {});
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('hook.mjs subprocess emits valid strict protojson on stdout for all hook events', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'task-chime-test-'));
  try {
    const env = {
      ...process.env,
      PLUGIN_ROOT,
      PLUGIN_DATA: tempDir,
    };

    saveConfig(
      {
        minDurationSeconds: 0,
        cooldownMs: 0,
        sounds: { complete: 'off', error: 'off', question: 'off' },
      },
      path.join(tempDir, 'config.json'),
    );

    const runHook = (payload) => {
      const stdout = execFileSync(process.execPath, [HOOK_SCRIPT], {
        input: JSON.stringify(payload),
        env,
        encoding: 'utf8',
      });
      return JSON.parse(stdout.trim());
    };

    assert.deepEqual(
      runHook({ hookEventName: 'PreInvocation', invocationNum: 0, conversationId: 'e2e-1', cwd: 'C:/app' }),
      {},
    );
    assert.deepEqual(
      runHook({ hookEventName: 'PreInvocation', invocationNum: 2, conversationId: 'e2e-1' }),
      {},
    );
    assert.deepEqual(
      runHook({ hookEventName: 'PreToolUse', conversationId: 'e2e-1', toolCall: { name: 'ask_question' } }),
      { decision: 'allow' },
    );
    assert.deepEqual(
      runHook({ hookEventName: 'PostToolUse', conversationId: 'e2e-1', toolCall: { name: 'ask_question' } }),
      {},
    );
    assert.deepEqual(
      runHook({
        hookEventName: 'Stop',
        conversationId: 'e2e-1',
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        lastUserInput: 'Build plugin',
      }),
      { decision: 'allow' },
    );

    const loaded = loadConfig(path.join(tempDir, 'config.json'));
    assert.equal(loaded.minDurationSeconds, 0);

    const savedState = loadState(path.join(tempDir, 'state.json'));
    assert.ok(savedState.lastPlayback, 'Expected state.lastPlayback to be recorded');
    assert.equal(savedState.lastPlayback.kind, 'complete');
    assert.equal(savedState.lastPlayback.ok, false);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('paths.mjs normalizes file:// URIs and defaults data dir to antigravity/plugin_data', () => {
  const fileUrl = pathToFileURL(PLUGIN_ROOT).href;
  assert.equal(normalizeFsPath(fileUrl), PLUGIN_ROOT);

  const prevRoot = process.env.PLUGIN_ROOT;
  const prevData = process.env.PLUGIN_DATA;
  try {
    process.env.PLUGIN_ROOT = fileUrl;
    assert.equal(getPluginRoot(), PLUGIN_ROOT);

    delete process.env.PLUGIN_DATA;
    const defaultDataDir = getDataDir();
    assert.equal(defaultDataDir, path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'task-chime'));

    process.env.PLUGIN_DATA = fileUrl;
    assert.equal(getDataDir(), PLUGIN_ROOT);
  } finally {
    if (prevRoot === undefined) delete process.env.PLUGIN_ROOT;
    else process.env.PLUGIN_ROOT = prevRoot;
    if (prevData === undefined) delete process.env.PLUGIN_DATA;
    else process.env.PLUGIN_DATA = prevData;
  }
});

test('notify.mjs exposes structured backend check and notification result shape', () => {
  const check = checkNotifyBackend();
  assert.equal(typeof check.ok, 'boolean');
  assert.equal(typeof check.backend, 'string');
  assert.equal(typeof check.hint, 'string');

  const detachedRes = sendDesktopNotificationWithResult('Test Title', 'Test Body', {
    sync: false,
    platform: 'nonexistent-os',
  });
  assert.deepEqual(detachedRes, { ok: true, backend: 'detached', error: '' });
});
