import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { resolveWindowsPowerShell } from './audio.mjs';

function buildWindowsToastScript() {
  return `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$title = [string]$env:TASK_CHIME_TITLE
$body = [string]$env:TASK_CHIME_BODY

$candidates = New-Object System.Collections.Generic.List[string]
$shortcutPaths = @(
  (Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs\\Antigravity\\Antigravity.lnk'),
  (Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs\\Antigravity.lnk'),
  (Join-Path $env:ProgramData 'Microsoft\\Windows\\Start Menu\\Programs\\Antigravity\\Antigravity.lnk'),
  (Join-Path $env:ProgramData 'Microsoft\\Windows\\Start Menu\\Programs\\Antigravity.lnk')
)
foreach ($p in $shortcutPaths) {
  try {
    if ($p -and (Test-Path -LiteralPath $p -ErrorAction SilentlyContinue)) {
      $candidates.Add('electron.app.Antigravity')
      break
    }
  } catch {
    # Ignore inaccessible Start Menu folders
  }
}
$candidates.Add('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe')
$candidates.Add('{D65231B0-B2F1-4857-A4CE-A8E7C6EA7D27}\\WindowsPowerShell\\v1.0\\powershell.exe')

$reasons = New-Object System.Collections.Generic.List[string]
$globalDisabled = $null

try {
  [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
  [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null
  $t = [System.Security.SecurityElement]::Escape($title)
  $b = [System.Security.SecurityElement]::Escape($body)
  $xml = New-Object Windows.Data.Xml.Dom.XmlDocument
  $xml.LoadXml("<toast><visual><binding template='ToastGeneric'><text>$t</text><text>$b</text></binding></visual><audio silent='true'/></toast>")

  foreach ($appId in $candidates) {
    try {
      $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId)
      $setting = [string]$notifier.Setting
      if ($setting -eq 'Enabled') {
        $toast = [Windows.UI.Notifications.ToastNotification]::new($xml)
        $notifier.Show($toast)
        Start-Sleep -Milliseconds 150
        Write-Output "OK:winrt:$appId"
        exit 0
      }
      if ($setting -eq 'DisabledForUser' -or $setting -eq 'DisabledByGroupPolicy') {
        $globalDisabled = $setting
      }
      $reasons.Add("$appId=$setting")
    } catch {
      $reasons.Add("$appId=$($_.Exception.Message)")
    }
  }
} catch {
  $reasons.Add("winrt-init=$($_.Exception.Message)")
}

if ($globalDisabled) {
  [Console]::Error.WriteLine("Windows notifications are disabled ($globalDisabled). Check Settings > System > Notifications and Do Not Disturb.")
  exit 1
}

try {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
  $icon = New-Object System.Windows.Forms.NotifyIcon
  $icon.Icon = [System.Drawing.SystemIcons]::Information
  $icon.BalloonTipTitle = $title
  $icon.BalloonTipText = $body
  $icon.Visible = $true
  $icon.ShowBalloonTip(5000)
  Start-Sleep -Milliseconds 3500
  $icon.Visible = $false
  $icon.Dispose()
  Write-Output 'OK:balloon'
  exit 0
} catch {
  $reasons.Add("balloon=$($_.Exception.Message)")
  [Console]::Error.WriteLine(($reasons -join '; '))
  exit 1
}
`.trim();
}

function buildToastCommand(title, message, platform = process.platform) {
  if (platform === 'win32') {
    const psExe = resolveWindowsPowerShell();
    const encoded = Buffer.from(buildWindowsToastScript(), 'utf16le').toString('base64');

    return {
      cmd: psExe,
      args: ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded],
      env: {
        ...process.env,
        TASK_CHIME_TITLE: String(title ?? ''),
        TASK_CHIME_BODY: String(message ?? ''),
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
        String(title ?? ''),
        String(message ?? ''),
      ],
      env: process.env,
    };
  }

  return {
    cmd: 'notify-send',
    args: [String(title ?? ''), String(message ?? '')],
    env: process.env,
  };
}

function parseToastOutcome(status, stdout = '', stderr = '', error = null, platform = process.platform) {
  const out = String(stdout ?? '').trim();
  const err = String(stderr ?? '').trim();
  if (!error && status === 0) {
    let backend = platform === 'darwin' ? 'osascript' : platform === 'win32' ? 'winrt' : 'notify-send';
    if (out.startsWith('OK:')) {
      backend = out.slice(3);
    }
    return { ok: true, backend, error: '' };
  }
  return {
    ok: false,
    backend: '',
    error: error?.message || err || `Exit code ${status}`,
  };
}

/**
 * Displays a desktop toast notification and returns diagnostic details `{ ok, backend, error }`.
 * Synchronous by default so hook runners do not kill child processes early.
 * @param {string} title
 * @param {string} message
 * @param {{ sync?: boolean, platform?: string, timeoutMs?: number }} [options]
 * @returns {{ ok: boolean, backend: string, error: string }}
 */
export function sendDesktopNotificationWithResult(
  title,
  message,
  { sync = true, platform = process.platform, timeoutMs = 8000 } = {},
) {
  const spec = buildToastCommand(title, message, platform);

  if (sync) {
    const res = spawnSync(spec.cmd, spec.args, {
      env: spec.env,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      windowsHide: true,
      timeout: timeoutMs,
    });
    return parseToastOutcome(res.status, res.stdout, res.stderr, res.error, platform);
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
  return { ok: true, backend: 'detached', error: '' };
}

/**
 * Displays a desktop toast notification. Synchronous by default so hook runners do not kill it early.
 * @param {string} title
 * @param {string} message
 * @param {{ sync?: boolean, platform?: string, timeoutMs?: number }} [options]
 * @returns {boolean}
 */
export function sendDesktopNotification(title, message, options = {}) {
  return sendDesktopNotificationWithResult(title, message, options).ok;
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
      stdio: ['ignore', 'pipe', 'pipe'],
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
      hint: ok ? 'Windows WinRT ToastNotificationManager / NotifyIcon fallback ready' : 'powershell.exe not found in System32',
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
