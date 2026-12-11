import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function resolveWindowsPowerShell() {
  const systemRoot = process.env.SystemRoot || 'C:\\Windows';
  const fullPath = path.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return fs.existsSync(fullPath) ? fullPath : 'powershell.exe';
}

function buildWindowsCommand(filePath) {
  const psExe = resolveWindowsPowerShell();
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.wav') {
    const script = [
      "$ErrorActionPreference = 'Stop';",
      '$p = New-Object System.Media.SoundPlayer $env:TASK_CHIME_SOUND;',
      '$p.Load();',
      '$p.PlaySync()',
    ].join(' ');
    return {
      cmd: psExe,
      args: ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script],
      env: { ...process.env, TASK_CHIME_SOUND: filePath },
    };
  }

  // Fallback via WPF MediaPlayer for mp3, m4a, wma, etc.
  const script = [
    "$ErrorActionPreference = 'Stop';",
    'Add-Type -AssemblyName PresentationCore;',
    '$player = New-Object System.Windows.Media.MediaPlayer;',
    '$player.Open([Uri]$env:TASK_CHIME_SOUND);',
    '$deadline = [DateTime]::UtcNow.AddSeconds(3);',
    'while (-not $player.NaturalDuration.HasTimeSpan -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 50 };',
    '$player.Play();',
    '$ms = if ($player.NaturalDuration.HasTimeSpan) { [Math]::Min(12000, [int]$player.NaturalDuration.TimeSpan.TotalMilliseconds + 150) } else { 2000 };',
    'Start-Sleep -Milliseconds $ms;',
    '$player.Close()',
  ].join(' ');

  return {
    cmd: psExe,
    args: ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script],
    env: { ...process.env, TASK_CHIME_SOUND: filePath },
  };
}

function buildAudioCommand(filePath, platform = process.platform) {
  if (platform === 'win32') {
    return [buildWindowsCommand(filePath)];
  }
  if (platform === 'darwin') {
    return [{ cmd: 'afplay', args: [filePath], env: process.env }];
  }
  // Linux: try PulseAudio, PipeWire, ALSA, or FFmpeg in order
  return [
    { cmd: 'paplay', args: [filePath], env: process.env },
    { cmd: 'pw-play', args: [filePath], env: process.env },
    { cmd: 'aplay', args: ['-q', filePath], env: process.env },
    { cmd: 'ffplay', args: ['-nodisp', '-autoexit', '-loglevel', 'quiet', filePath], env: process.env },
  ];
}

function spawnDetached(spec) {
  const child = spawn(spec.cmd, spec.args, {
    env: spec.env,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.on('error', () => {
    // Ignore playback errors so hook execution never fails
  });
  child.unref();
  return { ok: true, error: '', durationMs: 0 };
}

function spawnCommandAsync(spec, timeoutMs = 12000) {
  return new Promise((resolve) => {
    let settled = false;
    let stderr = '';
    const child = spawn(spec.cmd, spec.args, {
      env: spec.env,
      stdio: ['ignore', 'ignore', 'pipe'],
      windowsHide: true,
    });

    const finish = (ok, error = '') => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ok, error });
    };

    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        // ignore kill failures
      }
      finish(false, `Timed out after ${timeoutMs}ms`);
    }, timeoutMs);

    if (child.stderr) {
      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (chunk) => {
        if (stderr.length < 1024) stderr += chunk;
      });
    }

    child.on('error', (err) => {
      finish(false, err?.message || 'Spawn error');
    });

    child.on('close', (code) => {
      if (code === 0) {
        finish(true, '');
      } else {
        finish(false, stderr.trim() || `Exit code ${code}`);
      }
    });
  });
}

/**
 * Plays an audio file and returns diagnostic result `{ ok, error, durationMs }`.
 * Synchronous by default so hook runners do not kill child audio processes on exit.
 * @param {string|null} filePath
 * @param {{ sync?: boolean, platform?: string }} [options]
 * @returns {{ ok: boolean, error: string, durationMs: number }}
 */
export function playSoundWithResult(filePath, { sync = true, platform = process.platform } = {}) {
  if (!filePath) {
    return { ok: false, error: 'Missing sound file path', durationMs: 0 };
  }
  const candidates = buildAudioCommand(filePath, platform);

  if (sync) {
    const start = Date.now();
    let lastError = '';
    for (const spec of candidates) {
      const res = spawnSync(spec.cmd, spec.args, {
        env: spec.env,
        stdio: ['ignore', 'ignore', 'pipe'],
        encoding: 'utf8',
        windowsHide: true,
        timeout: 12000,
      });
      if (!res.error && res.status === 0) {
        return { ok: true, error: '', durationMs: Date.now() - start };
      }
      lastError = res.error?.message || res.stderr?.trim() || `Exit code ${res.status}`;
    }
    return { ok: false, error: lastError, durationMs: Date.now() - start };
  }

  if (platform === 'linux' && candidates.length > 1) {
    const probe = spawnSync('sh', ['-c', 'command -v paplay || command -v pw-play || command -v aplay || command -v ffplay'], {
      encoding: 'utf8',
      timeout: 1000,
    });
    const found = path.basename((probe.stdout || '').trim());
    const chosen = candidates.find((c) => c.cmd === found) ?? candidates[0];
    return spawnDetached(chosen);
  }

  return spawnDetached(candidates[0]);
}

/**
 * Asynchronously plays an audio file (non-detached) so it can run concurrently with desktop notifications.
 * @param {string|null} filePath
 * @param {{ platform?: string, timeoutMs?: number }} [options]
 * @returns {Promise<{ ok: boolean, error: string, durationMs: number }>}
 */
export async function playSoundWithResultAsync(filePath, { platform = process.platform, timeoutMs = 12000 } = {}) {
  if (!filePath) {
    return { ok: false, error: 'Missing sound file path', durationMs: 0 };
  }
  const candidates = buildAudioCommand(filePath, platform);
  const start = Date.now();
  let lastError = '';

  for (const spec of candidates) {
    const res = await spawnCommandAsync(spec, timeoutMs);
    if (res.ok) {
      return { ok: true, error: '', durationMs: Date.now() - start };
    }
    lastError = res.error;
  }

  return { ok: false, error: lastError, durationMs: Date.now() - start };
}

/**
 * Checks whether an audio playback backend is available on the current platform.
 * @param {string} [platform]
 * @returns {{ ok: boolean, backend: string, hint: string }}
 */
export function checkAudioBackend(platform = process.platform) {
  if (platform === 'win32') {
    const psExe = resolveWindowsPowerShell();
    const ok = psExe === 'powershell.exe' || fs.existsSync(psExe);
    return {
      ok,
      backend: psExe,
      hint: ok ? 'Windows PowerShell SoundPlayer / WPF MediaPlayer ready' : 'powershell.exe not found in System32',
    };
  }

  if (platform === 'darwin') {
    const res = spawnSync('which', ['afplay'], { encoding: 'utf8', timeout: 2000 });
    const ok = !res.error && res.status === 0;
    return {
      ok,
      backend: (res.stdout || '').trim() || 'afplay',
      hint: ok ? 'macOS afplay ready' : 'afplay command not found in PATH',
    };
  }

  const probe = spawnSync(
    'sh',
    ['-c', 'command -v paplay || command -v pw-play || command -v aplay || command -v ffplay'],
    { encoding: 'utf8', timeout: 2000 },
  );
  const found = (probe.stdout || '').trim().split(/\r?\n/)[0] || '';
  const ok = !probe.error && probe.status === 0 && found.length > 0;
  return {
    ok,
    backend: found || 'none',
    hint: ok
      ? `Linux audio backend ready (${path.basename(found)})`
      : 'Install pulseaudio-utils (paplay), pipewire-utils (pw-play), alsa-utils (aplay), or ffmpeg (ffplay)',
  };
}

/**
 * Plays an audio file. Synchronous by default so hook runners do not terminate playback early.
 * @param {string|null} filePath
 * @param {{ sync?: boolean, platform?: string }} [options]
 * @returns {boolean}
 */
export function playSound(filePath, options = {}) {
  return playSoundWithResult(filePath, options).ok;
}
