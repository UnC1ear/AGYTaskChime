import fs from 'node:fs';
import { playSoundWithResult, playSoundWithResultAsync } from './lib/audio.mjs';
import { loadConfig, resolveSoundPath } from './lib/config.mjs';
import { evaluateHookEvent } from './lib/logic.mjs';
import { sendDesktopNotificationAsync } from './lib/notify.mjs';
import { getConfigPath, getPluginRoot, getStatePath } from './lib/paths.mjs';
import { loadState, saveState } from './lib/state.mjs';

function readStdinUtf8() {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function emitAndExit(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

async function main() {
  const raw = readStdinUtf8().trim();
  if (!raw) {
    emitAndExit({});
    return;
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    emitAndExit({});
    return;
  }

  // Hot-path optimization: PreInvocation fires before every model call; skip disk I/O after invocation 0.
  if (payload?.hookEventName === 'PreInvocation' && Number(payload?.invocationNum) > 0) {
    emitAndExit({});
    return;
  }

  const pluginRoot = getPluginRoot();
  const config = loadConfig(getConfigPath());
  const statePath = getStatePath();
  const state = loadState(statePath);

  const result = evaluateHookEvent(payload, config, state, Date.now());
  let shouldSaveState = result.stateChanged;

  if (result.action === 'notify') {
    const soundPath = resolveSoundPath(result.kind, config, pluginRoot);
    let playback;

    if (config.desktopNotification) {
      const soundPromise = soundPath
        ? playSoundWithResultAsync(soundPath)
        : Promise.resolve({ ok: false, error: 'Sound disabled or missing', durationMs: 0 });
      const toastPromise = sendDesktopNotificationAsync(result.title, result.message).catch(() => false);
      const [soundResult] = await Promise.all([soundPromise, toastPromise]);
      playback = soundResult;
    } else {
      playback = soundPath
        ? playSoundWithResult(soundPath, { sync: true })
        : { ok: false, error: 'Sound disabled or missing', durationMs: 0 };
    }

    state.lastPlayback = {
      at: Date.now(),
      kind: result.kind,
      soundPath: soundPath ?? null,
      ok: playback.ok,
      error: playback.error ?? '',
      durationMs: playback.durationMs,
      pluginRoot,
    };
    shouldSaveState = true;
  }

  if (shouldSaveState) {
    try {
      saveState(state, statePath);
    } catch {
      // Fail open if state cannot be persisted
    }
  }

  emitAndExit(result.output);
}

main().catch(() => {
  // Never emit non-JSON or fail-closed on unexpected hook errors
  emitAndExit({});
});
