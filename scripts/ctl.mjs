#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { checkAudioBackend, playSound } from './lib/audio.mjs';
import { DEFAULT_CONFIG, loadConfig, resolveSoundPath, saveConfig } from './lib/config.mjs';
import { checkNotifyBackend, sendDesktopNotificationWithResult } from './lib/notify.mjs';
import { SOUND_THEMES, getConfigPath, getDataDir, getPluginRoot, getStatePath } from './lib/paths.mjs';
import { loadState } from './lib/state.mjs';

const VALID_EVENTS = new Set(['complete', 'error', 'question']);

function parseToggle(value) {
  const v = String(value ?? '').trim().toLowerCase();
  if (['on', 'true', '1', 'yes', 'enable', 'enabled'].includes(v)) return true;
  if (['off', 'false', '0', 'no', 'disable', 'disabled'].includes(v)) return false;
  return null;
}

function resolveConversationTarget(target, state) {
  const raw = String(target ?? '').trim();
  if (!raw) return null;

  if (/^\d+$/.test(raw)) {
    const idx = Number(raw) - 1;
    const entry = state.recent?.[idx];
    if (!entry?.conversationId) {
      throw new Error(`No recent conversation at index #${raw}. Run "recent" to inspect indices.`);
    }
    return entry.conversationId;
  }
  return raw;
}

function printHelp() {
  console.log(`Task Chime CLI — manage Antigravity conversation chimes

Usage:
  node scripts/ctl.mjs <command> [options]

Commands:
  status                                       Show current configuration and resolved sound files
  doctor                                       Verify runtime environment, manifests, sounds, and OS backends
  recent                                       List recently seen conversations (with index for mute/unmute)
  test [complete|error|question|all] [--toast] Play a chime (or all 3) synchronously (default: complete)
  mute <conversationId|index>                  Mute chimes for a conversation (ID or index from "recent")
  unmute <conversationId|index|--all>          Unmute a conversation or all conversations
  muted                                        List muted conversation IDs
  set enabled <on|off>                         Enable or disable all chimes
  set threshold <seconds>                      Minimum turn duration in seconds (default: 10)
  set cooldown <ms>                            Minimum interval between chimes per conversation (default: 1500)
  set theme <default|minimal|zen|retro>        Select built-in chime sound theme (default: default)
  set toast <on|off>                           Enable or disable optional desktop toast notifications
  set fully-idle <on|off>                      Require fullyIdle=true for normal completion (default: on)
  set bypass <complete|error|question> <on|off>
                                               Skip duration threshold for a specific event (or "set bypass none")
  set event <complete|error|question> <on|off>
                                               Toggle a specific trigger event
  set sound <complete|error|question> <path|default|off>
                                               Set custom audio file, "default", or "off"
  reset                                        Reset config.json to defaults
  help                                         Show this help message`);
}

function cmdStatus() {
  const configPath = getConfigPath();
  const statePath = getStatePath();
  const pluginRoot = getPluginRoot();
  const config = loadConfig(configPath);
  const state = loadState(statePath);
  const configExists = fs.existsSync(configPath);

  console.log(`Plugin root : ${pluginRoot}`);
  console.log(`Data dir    : ${getDataDir()}`);
  console.log(`Config file : ${configPath}${configExists ? '' : ' (using defaults, not yet saved)'}`);
  console.log(`State file  : ${statePath}`);
  console.log('');
  console.log(`Enabled             : ${config.enabled ? 'on' : 'off'}`);
  console.log(`Min duration (s)    : ${config.minDurationSeconds}`);
  console.log(`Cooldown (ms)       : ${config.cooldownMs}`);
  console.log(`Sound theme         : ${config.theme}`);
  console.log(`Require fullyIdle   : ${config.requireFullyIdle ? 'on' : 'off'}`);
  console.log(`Desktop notification: ${config.desktopNotification ? 'on' : 'off'}`);
  console.log(
    `Bypass duration     : ${config.bypassDurationForEvents.length ? config.bypassDurationForEvents.join(', ') : '(none)'}`,
  );
  console.log('');
  console.log('Events & Sounds:');
  for (const kind of ['complete', 'error', 'question']) {
    const active = config.events[kind] ? 'on ' : 'off';
    const spec = config.sounds[kind];
    const resolved = resolveSoundPath(kind, config, pluginRoot);
    console.log(`  - ${kind.padEnd(8)} [${active}] spec=${spec} -> ${resolved ?? '(disabled/missing)'}`);
  }
  console.log('');
  console.log(`Muted conversations (${config.mutedConversations.length}):`);
  if (config.mutedConversations.length === 0) {
    console.log('  (none)');
  } else {
    for (const cid of config.mutedConversations) {
      console.log(`  - ${cid}`);
    }
  }
  if (state.lastPlayback) {
    const lp = state.lastPlayback;
    const when = lp.at ? new Date(lp.at).toLocaleString() : 'unknown';
    const outcome = lp.ok ? `ok (${lp.durationMs ?? 0}ms)` : `failed: ${lp.error || 'unknown error'}`;
    console.log('');
    console.log(`Last playback: ${when} | ${lp.kind} | ${outcome}`);
    console.log(`  sound: ${lp.soundPath ?? '(none)'}`);
  }
}

function cmdRecent() {
  const config = loadConfig(getConfigPath());
  const state = loadState(getStatePath());
  const mutedSet = new Set(config.mutedConversations);

  if (!state.recent.length) {
    console.log('No conversations recorded yet.');
    return;
  }

  console.log('Recent conversations:');
  state.recent.forEach((entry, idx) => {
    const num = String(idx + 1).padStart(2, ' ');
    const muteTag = mutedSet.has(entry.conversationId) ? ' [MUTED]' : '';
    const when = entry.updatedAt ? new Date(entry.updatedAt).toLocaleString() : 'unknown';
    const summary = entry.lastUserInput || '(no prompt summary)';
    console.log(`  #${num} ${entry.conversationId}${muteTag}`);
    console.log(`      ${entry.workspace} | ${when} | ${summary}`);
  });
}

async function cmdTest(args) {
  const withToast = args.includes('--toast');
  const kindArg = args.find((a) => !a.startsWith('-')) ?? 'complete';
  if (kindArg !== 'all' && !VALID_EVENTS.has(kindArg)) {
    throw new Error(`Invalid event kind "${kindArg}". Expected: complete, error, question, or all.`);
  }

  const config = loadConfig(getConfigPath());
  const pluginRoot = getPluginRoot();
  const kindsToPlay = kindArg === 'all' ? ['complete', 'question', 'error'] : [kindArg];

  for (let i = 0; i < kindsToPlay.length; i++) {
    const kind = kindsToPlay[i];
    const soundPath = resolveSoundPath(kind, config, pluginRoot);
    if (!soundPath) {
      console.log(`Sound for "${kind}" is disabled or missing.`);
    } else {
      console.log(`Playing ${kind} (theme: ${config.theme}): ${soundPath}`);
      const ok = playSound(soundPath, { sync: true });
      if (!ok) {
        throw new Error(`Audio player exited with failure for ${soundPath}`);
      }
    }
    if (i < kindsToPlay.length - 1) {
      await delay(350);
    }
  }

  if (withToast) {
    const toastRes = sendDesktopNotificationWithResult(
      `Task Chime — Test (${kindArg})`,
      'Notification test from task-chime.',
      { sync: true },
    );
    if (toastRes.ok) {
      console.log(`Desktop notification sent (${toastRes.backend}).`);
      if (process.platform === 'win32') {
        console.log('Tip: If no banner appeared, check Windows Settings > System > Notifications and Do Not Disturb.');
      }
    } else {
      console.log(`Desktop notification failed: ${toastRes.error}`);
    }
  }
}

function cmdMute(args) {
  const target = args[0];
  if (!target) {
    throw new Error('Usage: mute <conversationId|recentIndex>');
  }
  const configPath = getConfigPath();
  const config = loadConfig(configPath);
  const state = loadState(getStatePath());
  const conversationId = resolveConversationTarget(target, state);

  if (!config.mutedConversations.includes(conversationId)) {
    config.mutedConversations.push(conversationId);
    saveConfig(config, configPath);
    console.log(`Muted conversation: ${conversationId}`);
  } else {
    console.log(`Already muted: ${conversationId}`);
  }
}

function cmdUnmute(args) {
  const target = args[0];
  if (!target) {
    throw new Error('Usage: unmute <conversationId|recentIndex|--all>');
  }
  const configPath = getConfigPath();
  const config = loadConfig(configPath);

  if (target === '--all') {
    const count = config.mutedConversations.length;
    config.mutedConversations = [];
    saveConfig(config, configPath);
    console.log(`Unmuted ${count} conversation(s).`);
    return;
  }

  const state = loadState(getStatePath());
  const conversationId = resolveConversationTarget(target, state);
  const next = config.mutedConversations.filter((id) => id !== conversationId);
  if (next.length === config.mutedConversations.length) {
    console.log(`Conversation was not muted: ${conversationId}`);
    return;
  }
  config.mutedConversations = next;
  saveConfig(config, configPath);
  console.log(`Unmuted conversation: ${conversationId}`);
}

function cmdMuted() {
  const config = loadConfig(getConfigPath());
  if (!config.mutedConversations.length) {
    console.log('No muted conversations.');
    return;
  }
  for (const cid of config.mutedConversations) {
    console.log(cid);
  }
}

function cmdSet(args) {
  const [key, arg1, arg2] = args;
  if (!key) {
    throw new Error('Missing setting key. Run "help" for usage.');
  }
  const configPath = getConfigPath();
  const config = loadConfig(configPath);

  if (key === 'enabled') {
    const val = parseToggle(arg1);
    if (val === null) throw new Error('Usage: set enabled <on|off>');
    config.enabled = val;
  } else if (key === 'threshold') {
    const sec = Number(arg1);
    if (!Number.isFinite(sec) || sec < 0) throw new Error('Usage: set threshold <non-negative seconds>');
    config.minDurationSeconds = sec;
  } else if (key === 'cooldown') {
    const ms = Number(arg1);
    if (!Number.isFinite(ms) || ms < 0) throw new Error('Usage: set cooldown <non-negative ms>');
    config.cooldownMs = Math.round(ms);
  } else if (key === 'theme') {
    const theme = String(arg1 ?? '').trim().toLowerCase();
    if (!SOUND_THEMES.includes(theme)) {
      throw new Error(`Usage: set theme <${SOUND_THEMES.join('|')}>`);
    }
    config.theme = theme;
  } else if (key === 'toast') {
    const val = parseToggle(arg1);
    if (val === null) throw new Error('Usage: set toast <on|off>');
    config.desktopNotification = val;
  } else if (key === 'fully-idle') {
    const val = parseToggle(arg1);
    if (val === null) throw new Error('Usage: set fully-idle <on|off>');
    config.requireFullyIdle = val;
  } else if (key === 'bypass') {
    if (arg1 === 'none') {
      config.bypassDurationForEvents = [];
    } else {
      if (!VALID_EVENTS.has(arg1)) {
        throw new Error('Usage: set bypass <complete|error|question> <on|off> | set bypass none');
      }
      const val = parseToggle(arg2);
      if (val === null) {
        throw new Error('Usage: set bypass <complete|error|question> <on|off> | set bypass none');
      }
      const current = new Set(config.bypassDurationForEvents);
      if (val) current.add(arg1);
      else current.delete(arg1);
      config.bypassDurationForEvents = [...current];
    }
  } else if (key === 'event') {
    if (!VALID_EVENTS.has(arg1)) throw new Error('Usage: set event <complete|error|question> <on|off>');
    const val = parseToggle(arg2);
    if (val === null) throw new Error('Usage: set event <complete|error|question> <on|off>');
    config.events[arg1] = val;
  } else if (key === 'sound') {
    if (!VALID_EVENTS.has(arg1) || !arg2) {
      throw new Error('Usage: set sound <complete|error|question> <path|default|off>');
    }
    if (arg2 !== 'default' && arg2 !== 'off' && arg2 !== 'none') {
      const testCfg = { ...config, sounds: { ...config.sounds, [arg1]: arg2 } };
      if (!resolveSoundPath(arg1, testCfg, getPluginRoot())) {
        throw new Error(`Sound file not found: ${arg2}`);
      }
    }
    config.sounds[arg1] = arg2;
  } else {
    throw new Error(`Unknown setting "${key}". Run "help" for usage.`);
  }

  saveConfig(config, configPath);
  console.log(`Updated ${key} in ${configPath}`);
}

function cmdReset() {
  const configPath = getConfigPath();
  saveConfig(DEFAULT_CONFIG, configPath);
  console.log(`Reset configuration to defaults at ${configPath}`);
}

function cmdDoctor() {
  const pluginRoot = getPluginRoot();
  const dataDir = getDataDir();
  const config = loadConfig(getConfigPath());
  let failures = 0;
  let warnings = 0;

  const report = (level, label, detail) => {
    const tag = `[${level}]`.padEnd(6);
    console.log(`${tag} ${label}: ${detail}`);
    if (level === 'FAIL') failures += 1;
    if (level === 'WARN') warnings += 1;
  };

  // 1. Node.js runtime check
  const major = Number(process.versions.node.split('.')[0]);
  if (major >= 18) {
    report('OK', 'Node.js', `v${process.versions.node}`);
  } else {
    report('FAIL', 'Node.js', `v${process.versions.node} (Node.js >= 18 required)`);
  }

  // 2. Manifest & hooks validation
  for (const filename of ['plugin.json', 'hooks.json']) {
    const fullPath = path.join(pluginRoot, filename);
    if (!fs.existsSync(fullPath)) {
      report('FAIL', filename, `Missing at ${fullPath}`);
      continue;
    }
    try {
      JSON.parse(fs.readFileSync(fullPath, 'utf8'));
      report('OK', filename, fullPath);
    } catch (err) {
      report('FAIL', filename, `Invalid JSON (${err.message})`);
    }
  }

  // 3. Windows symlink / junction check
  if (process.platform === 'win32') {
    try {
      const stat = fs.lstatSync(pluginRoot);
      if (stat.isSymbolicLink()) {
        report(
          'WARN',
          'Install mode',
          `Directory junction/symlink detected at ${pluginRoot}; Antigravity on Windows skips junctions. Reinstall with: node tools/install.mjs --copy`,
        );
      } else {
        report('OK', 'Install mode', `Regular directory (${pluginRoot})`);
      }
    } catch (err) {
      report('WARN', 'Install mode', `Could not inspect ${pluginRoot}: ${err.message}`);
    }
  }

  // 4. Sound resolution for current theme/overrides
  for (const kind of ['complete', 'error', 'question']) {
    const resolved = resolveSoundPath(kind, config, pluginRoot);
    if (resolved) {
      report('OK', `Sound (${kind})`, resolved);
    } else {
      const spec = config.sounds[kind];
      report('WARN', `Sound (${kind})`, spec === 'off' || spec === 'none' ? 'Muted by config' : `Missing (${spec})`);
    }
  }

  // 5. OS audio & notification backends
  const audioCheck = checkAudioBackend();
  report(audioCheck.ok ? 'OK' : 'FAIL', 'Audio backend', `${audioCheck.backend} — ${audioCheck.hint}`);

  const notifyCheck = checkNotifyBackend();
  report(notifyCheck.ok ? 'OK' : 'WARN', 'Notify backend', `${notifyCheck.backend} — ${notifyCheck.hint}`);

  // 6. Data directory writability
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.accessSync(dataDir, fs.constants.W_OK);
    report('OK', 'Data dir', dataDir);
  } catch (err) {
    report('WARN', 'Data dir', `Not writable (${dataDir}): ${err.message}`);
  }

  console.log('');
  console.log(`Doctor summary: ${failures} failure(s), ${warnings} warning(s).`);
  if (failures > 0) {
    process.exitCode = 1;
  }
}

async function main() {
  const [, , command = 'status', ...args] = process.argv;

  switch (command) {
    case 'status':
      cmdStatus();
      break;
    case 'doctor':
      cmdDoctor();
      break;
    case 'recent':
      cmdRecent();
      break;
    case 'test':
      await cmdTest(args);
      break;
    case 'mute':
      cmdMute(args);
      break;
    case 'unmute':
      cmdUnmute(args);
      break;
    case 'muted':
      cmdMuted();
      break;
    case 'set':
      cmdSet(args);
      break;
    case 'reset':
      cmdReset();
      break;
    case 'help':
    case '--help':
    case '-h':
      printHelp();
      break;
    default:
      throw new Error(`Unknown command "${command}". Run "help" for usage.`);
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
