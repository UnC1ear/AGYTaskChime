import fs from 'node:fs';
import { playSound } from './lib/audio.mjs';
import { loadConfig, resolveSoundPath } from './lib/config.mjs';
import { evaluateHookEvent } from './lib/logic.mjs';
import { sendDesktopNotification } from './lib/notify.mjs';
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

function main() {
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

  const config = loadConfig(getConfigPath());
  const statePath = getStatePath();
  const state = loadState(statePath);

  const result = evaluateHookEvent(payload, config, state, Date.now());

  if (result.stateChanged) {
    try {
      saveState(state, statePath);
    } catch {
      // Fail open if state cannot be persisted
    }
  }

  if (result.action === 'notify') {
    const soundPath = resolveSoundPath(result.kind, config, getPluginRoot());
    if (soundPath) {
      playSound(soundPath, { sync: false });
    }
    if (config.desktopNotification) {
      sendDesktopNotification(result.title, result.message, { sync: false });
    }
  }

  emitAndExit(result.output);
}

try {
  main();
} catch {
  // Never emit non-JSON or fail-closed on unexpected hook errors
  emitAndExit({});
}
