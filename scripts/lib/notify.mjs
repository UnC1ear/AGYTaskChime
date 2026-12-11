import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { resolveWindowsPowerShell } from './audio.mjs';

function buildToastCommand(title, message, platform = process.platform) {
  if (platform === 'win32') {
    const psExe = resolveWindowsPowerShell();
    const script = [
      "$ErrorActionPreference = 'Stop';",
      '[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null;',
      '[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null;',
      '$t = [System.Security.SecurityElement]::Escape($env:TASK_CHIME_TITLE);',
      '$b = [System.Security.SecurityElement]::Escape($env:TASK_CHIME_BODY);',
      '$xml = New-Object Windows.Data.Xml.Dom.XmlDocument;',
      '$xml.LoadXml("<toast><visual><binding template=`"ToastText02`"><text id=`"1`">$t</text><text id=`"2`">$b</text></binding></visual></toast>");',
      '$toast = [Windows.UI.Notifications.ToastNotification]::new($xml);',
      '$appId = "{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe";',
      '[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId).Show($toast)',
    ].join(' ');

    return {
      cmd: psExe,
      args: ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script],
      env: {
        ...process.env,
        TASK_CHIME_TITLE: title,
        TASK_CHIME_BODY: message,
      },
    };
  }

  if (platform === 'darwin') {
    return {
      cmd: 'osascript',
      args: [
        '-e',
        'on run argv',
        '-e',
        'display notification (item 2 of argv) with title (item 1 of argv)',
        '-e',
        'end run',
        title,
        message,
      ],
      env: process.env,
    };
  }

  return {
    cmd: 'notify-send',
    args: [title, message],
    env: process.env,
  };
}

/**
 * Displays a desktop toast notification. Synchronous by default so hook runners do not kill it early.
 * @param {string} title
 * @param {string} message
 * @param {{ sync?: boolean, platform?: string }} [options]
 * @returns {boolean}
 */
export function sendDesktopNotification(title, message, { sync = true, platform = process.platform } = {}) {
  const spec = buildToastCommand(title, message, platform);

  if (sync) {
    const res = spawnSync(spec.cmd, spec.args, {
      env: spec.env,
      stdio: 'ignore',
      windowsHide: true,
      timeout: 8000,
    });
    return !res.error && res.status === 0;
  }

  const child = spawn(spec.cmd, spec.args, {
    env: spec.env,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.on('error', () => {
    // Fail open if desktop notifications are unavailable
  });
  child.unref();
  return true;
}

/**
 * Asynchronously displays a desktop toast notification (non-detached) for concurrent execution with audio.
 * @param {string} title
 * @param {string} message
 * @param {{ platform?: string, timeoutMs?: number }} [options]
 * @returns {Promise<boolean>}
 */
export function sendDesktopNotificationAsync(title, message, { platform = process.platform, timeoutMs = 8000 } = {}) {
  const spec = buildToastCommand(title, message, platform);

  return new Promise((resolve) => {
    let settled = false;
    const child = spawn(spec.cmd, spec.args, {
      env: spec.env,
      stdio: 'ignore',
      windowsHide: true,
    });

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };

    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        // ignore kill failures
      }
      finish(false);
    }, timeoutMs);

    child.on('error', () => finish(false));
    child.on('close', (code) => finish(code === 0));
  });
}

/**
 * Checks whether a desktop notification backend is available on the current platform.
 * @param {string} [platform]
 * @returns {{ ok: boolean, backend: string, hint: string }}
 */
export function checkNotifyBackend(platform = process.platform) {
  if (platform === 'win32') {
    const psExe = resolveWindowsPowerShell();
    const ok = psExe === 'powershell.exe' || fs.existsSync(psExe);
    return {
      ok,
      backend: psExe,
      hint: ok ? 'Windows WinRT ToastNotificationManager ready' : 'powershell.exe not found in System32',
    };
  }

  if (platform === 'darwin') {
    const res = spawnSync('which', ['osascript'], { encoding: 'utf8', timeout: 2000 });
    const ok = !res.error && res.status === 0;
    return {
      ok,
      backend: (res.stdout || '').trim() || 'osascript',
      hint: ok ? 'macOS osascript ready' : 'osascript command not found in PATH',
    };
  }

  const probe = spawnSync('sh', ['-c', 'command -v notify-send'], { encoding: 'utf8', timeout: 2000 });
  const found = (probe.stdout || '').trim();
  const ok = !probe.error && probe.status === 0 && found.length > 0;
  return {
    ok,
    backend: found || 'none',
    hint: ok ? 'Linux notify-send ready' : 'Install libnotify-bin / libnotify (notify-send) for desktop notifications',
  };
}
