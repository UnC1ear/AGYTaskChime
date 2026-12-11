import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';

function buildWindowsCommand(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.wav') {
    return {
      cmd: 'powershell.exe',
      args: [
        '-NoProfile',
        '-NonInteractive',
        '-WindowStyle',
        'Hidden',
        '-Command',
        '(New-Object System.Media.SoundPlayer $env:TASK_CHIME_SOUND).PlaySync()',
      ],
      env: { ...process.env, TASK_CHIME_SOUND: filePath },
    };
  }

  // Fallback via WPF MediaPlayer for mp3, m4a, wma, etc.
  const script = [
    'Add-Type -AssemblyName PresentationCore;',
    '$player = New-Object System.Windows.Media.MediaPlayer;',
    '$player.Open([Uri]$env:TASK_CHIME_SOUND);',
    '$deadline = [DateTime]::UtcNow.AddSeconds(3);',
    'while (-not $player.NaturalDuration.HasTimeSpan -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 50 };',
    '$player.Play();',
    '$ms = if ($player.NaturalDuration.HasTimeSpan) { [Math]::Min(15000, [int]$player.NaturalDuration.TimeSpan.TotalMilliseconds + 150) } else { 2000 };',
    'Start-Sleep -Milliseconds $ms;',
    '$player.Close()',
  ].join(' ');

  return {
    cmd: 'powershell.exe',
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
  return true;
}

/**
 * Plays an audio file asynchronously (detached) by default, or synchronously when `sync` is true.
 */
export function playSound(filePath, { sync = false, platform = process.platform } = {}) {
  if (!filePath) return false;
  const candidates = buildAudioCommand(filePath, platform);

  if (sync) {
    for (const spec of candidates) {
      const res = spawnSync(spec.cmd, spec.args, {
        env: spec.env,
        stdio: 'ignore',
        windowsHide: true,
        timeout: 15000,
      });
      if (!res.error && res.status === 0) {
        return true;
      }
    }
    return false;
  }

  if (platform === 'linux' && candidates.length > 1) {
    // Resolve an installed Linux player synchronously in ~2ms before detaching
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
