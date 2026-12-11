import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(TESTS_DIR, '..');
const INSTALL_SCRIPT = path.join(PLUGIN_ROOT, 'tools', 'install.mjs');

test('install.mjs supports --copy, --uninstall, and --stage while excluding dev directories', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'task-chime-install-'));
  const pluginsDir = path.join(tempRoot, 'plugins');
  const stageDir = path.join(tempRoot, 'stage');
  try {
    const env = { ...process.env, AGY_PLUGINS_DIR: pluginsDir };

    // Copy install
    const copyOut = execFileSync(process.execPath, [INSTALL_SCRIPT, '--copy'], { env, encoding: 'utf8' });
    assert.match(copyOut, /Copied runtime files/);

    const installed = path.join(pluginsDir, 'task-chime');
    assert.ok(fs.existsSync(path.join(installed, 'plugin.json')));
    assert.ok(fs.existsSync(path.join(installed, 'hooks.json')));
    assert.ok(fs.existsSync(path.join(installed, 'scripts', 'hook.mjs')));
    assert.ok(fs.existsSync(path.join(installed, 'assets', 'sounds', 'themes', 'zen', 'complete.wav')));
    assert.ok(!fs.existsSync(path.join(installed, 'tests')));
    assert.ok(!fs.existsSync(path.join(installed, 'docs')));
    assert.ok(!fs.existsSync(path.join(installed, '.github')));

    // Uninstall
    const uninstallOut = execFileSync(process.execPath, [INSTALL_SCRIPT, '--uninstall'], { env, encoding: 'utf8' });
    assert.match(uninstallOut, /Removed/);
    assert.ok(!fs.existsSync(installed));

    // Stage bundle
    const stageOut = execFileSync(process.execPath, [INSTALL_SCRIPT, '--stage', stageDir], { env, encoding: 'utf8' });
    assert.match(stageOut, /Staged runtime bundle/);
    const staged = path.join(stageDir, 'task-chime');
    assert.ok(fs.existsSync(path.join(staged, 'plugin.json')));
    assert.ok(fs.existsSync(path.join(staged, 'README_ZH.md')));
    assert.ok(!fs.existsSync(path.join(staged, 'tests')));
    assert.ok(!fs.existsSync(path.join(staged, 'docs')));
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('install.mjs rejects conflicting or invalid flags', () => {
  for (const args of [['--copy', '--uninstall'], ['--stage'], ['--bogus']]) {
    const res = spawnSync(process.execPath, [INSTALL_SCRIPT, ...args], { encoding: 'utf8' });
    assert.notEqual(res.status, 0, `Expected non-zero exit for ${args.join(' ')}`);
  }
});
