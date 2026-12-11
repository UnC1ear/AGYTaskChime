import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../scripts/lib/config.mjs';
import { saveState } from '../scripts/lib/state.mjs';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(TESTS_DIR, '..');
const CTL_SCRIPT = path.join(PLUGIN_ROOT, 'scripts', 'ctl.mjs');

function runCtl(args, env) {
  return execFileSync(process.execPath, [CTL_SCRIPT, ...args], {
    env,
    encoding: 'utf8',
  });
}

test('ctl.mjs manages settings, themes, bypass, cooldown, mute, and reset', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'task-chime-ctl-'));
  try {
    const env = { ...process.env, PLUGIN_ROOT, PLUGIN_DATA: tempDir };

    const helpOut = runCtl(['help'], env);
    assert.match(helpOut, /doctor/);
    assert.match(helpOut, /set theme/);

    const doctorRes = spawnSync(process.execPath, [CTL_SCRIPT, 'doctor'], { env, encoding: 'utf8' });
    const doctorOut = doctorRes.stdout;
    assert.match(doctorOut, /\[OK\]\s+Node\.js/);
    assert.match(doctorOut, /\[OK\]\s+plugin\.json/);
    assert.match(doctorOut, /\[OK\]\s+hooks\.json/);
    assert.match(doctorOut, /\[OK\]\s+Sound \(complete\)/);
    assert.match(doctorOut, /Doctor summary:/);
    if (process.platform === 'linux' && /\[FAIL\]\s+Audio backend/.test(doctorOut)) {
      assert.equal(doctorRes.status, 1);
      assert.match(doctorOut, /Doctor summary: 1 failure\(s\)/);
    } else {
      assert.equal(doctorRes.status, 0);
      assert.match(doctorOut, /Doctor summary: 0 failure\(s\)/);
    }

    runCtl(['set', 'enabled', 'off'], env);
    runCtl(['set', 'threshold', '5'], env);
    runCtl(['set', 'cooldown', '2500'], env);
    runCtl(['set', 'theme', 'zen'], env);
    runCtl(['set', 'toast', 'on'], env);
    runCtl(['set', 'fully-idle', 'off'], env);
    runCtl(['set', 'event', 'question', 'off'], env);
    runCtl(['set', 'bypass', 'error', 'on'], env);
    runCtl(['set', 'bypass', 'question', 'on'], env);
    runCtl(['set', 'sound', 'complete', 'off'], env);

    let cfg = loadConfig(path.join(tempDir, 'config.json'));
    assert.equal(cfg.enabled, false);
    assert.equal(cfg.minDurationSeconds, 5);
    assert.equal(cfg.cooldownMs, 2500);
    assert.equal(cfg.theme, 'zen');
    assert.equal(cfg.desktopNotification, true);
    assert.equal(cfg.requireFullyIdle, false);
    assert.equal(cfg.events.question, false);
    assert.deepEqual(cfg.bypassDurationForEvents, ['error', 'question']);
    assert.equal(cfg.sounds.complete, 'off');

    const statusOut = runCtl(['status'], env);
    assert.match(statusOut, /Sound theme\s+:\s+zen/);
    assert.match(statusOut, /Bypass duration\s+:\s+error, question/);

    runCtl(['set', 'bypass', 'none'], env);
    cfg = loadConfig(path.join(tempDir, 'config.json'));
    assert.deepEqual(cfg.bypassDurationForEvents, []);

    // Seed recent state for index-based mute/unmute
    saveState(
      {
        turns: {},
        lastNotifiedAt: {},
        recent: [
          { conversationId: 'conv-alpha', workspace: 'demo', lastUserInput: 'Task A', updatedAt: Date.now() },
        ],
        lastPlayback: null,
      },
      path.join(tempDir, 'state.json'),
    );

    const recentOut = runCtl(['recent'], env);
    assert.match(recentOut, /conv-alpha/);

    runCtl(['mute', '1'], env);
    assert.match(runCtl(['muted'], env), /conv-alpha/);

    runCtl(['unmute', '--all'], env);
    assert.match(runCtl(['muted'], env), /No muted conversations/);

    runCtl(['reset'], env);
    cfg = loadConfig(path.join(tempDir, 'config.json'));
    assert.equal(cfg.enabled, true);
    assert.equal(cfg.theme, 'default');
    assert.equal(cfg.minDurationSeconds, 10);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('ctl.mjs exits non-zero on invalid commands or invalid values', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'task-chime-ctl-err-'));
  try {
    const env = { ...process.env, PLUGIN_ROOT, PLUGIN_DATA: tempDir };
    for (const args of [
      ['unknown-cmd'],
      ['set', 'theme', 'invalid-theme'],
      ['set', 'cooldown', '-10'],
      ['set', 'sound', 'complete', './does-not-exist.wav'],
    ]) {
      const res = spawnSync(process.execPath, [CTL_SCRIPT, ...args], { env, encoding: 'utf8' });
      assert.notEqual(res.status, 0, `Expected non-zero exit for ${args.join(' ')}`);
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
