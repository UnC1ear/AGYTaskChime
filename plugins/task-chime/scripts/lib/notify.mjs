import { spawn, spawnSync } from 'node:child_process';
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
