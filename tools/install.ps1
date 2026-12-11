$ErrorActionPreference = 'Stop'

$RepoSlug = 'UnC1ear/AGYTaskChime'
$PluginName = 'task-chime'
$PluginsDir = if ($env:AGY_PLUGINS_DIR) { $env:AGY_PLUGINS_DIR } else { Join-Path $env:USERPROFILE '.gemini\config\plugins' }
$DestDir = Join-Path $PluginsDir $PluginName
$TempRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("task-chime-install-" + [guid]::NewGuid().ToString('N'))

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  New-Item -ItemType Directory -Path $TempRoot -Force | Out-Null

  $DownloadUrl = $null
  $ArchiveKind = 'main'
  try {
    $Release = Invoke-RestMethod -Uri "https://api.github.com/repos/$RepoSlug/releases/latest" -Headers @{ 'User-Agent' = 'AGYTaskChime-Installer' }
    $Asset = $Release.assets | Where-Object { $_.name -match '^task-chime-.*\.zip$' } | Select-Object -First 1
    if ($Asset -and $Asset.browser_download_url) {
      $DownloadUrl = $Asset.browser_download_url
      $ArchiveKind = 'release'
    }
  } catch {
    # Fallback to main branch archive when Releases API is unavailable
  }

  if (-not $DownloadUrl) {
    $DownloadUrl = "https://github.com/$RepoSlug/archive/refs/heads/main.zip"
  }

  $ZipPath = Join-Path $TempRoot 'bundle.zip'
  $ExtractDir = Join-Path $TempRoot 'extract'
  Write-Host "Downloading $DownloadUrl ..."
  Invoke-WebRequest -Uri $DownloadUrl -OutFile $ZipPath -UseBasicParsing
  Expand-Archive -Path $ZipPath -DestinationPath $ExtractDir -Force

  $SourceRoot = $null
  if ($ArchiveKind -eq 'release') {
    $Candidate = Join-Path $ExtractDir $PluginName
    if (Test-Path (Join-Path $Candidate 'plugin.json')) {
      $SourceRoot = $Candidate
    }
  }
  if (-not $SourceRoot) {
    $Manifest = Get-ChildItem -Path $ExtractDir -Filter 'plugin.json' -Recurse | Select-Object -First 1
    if (-not $Manifest) {
      throw 'Could not locate plugin.json inside downloaded archive.'
    }
    $SourceRoot = $Manifest.Directory.FullName
  }

  New-Item -ItemType Directory -Path $PluginsDir -Force | Out-Null
  if (Test-Path $DestDir) {
    Remove-Item -Path $DestDir -Recurse -Force
  }
  New-Item -ItemType Directory -Path $DestDir -Force | Out-Null

  foreach ($Entry in @('plugin.json', 'hooks.json', 'assets', 'scripts', 'README.md', 'README_ZH.md', 'LICENSE')) {
    $Src = Join-Path $SourceRoot $Entry
    if (Test-Path $Src) {
      Copy-Item -Path $Src -Destination (Join-Path $DestDir $Entry) -Recurse -Force
    }
  }

  Write-Host "Installed $PluginName to $DestDir"
  Write-Host 'Personal settings in ~/.gemini/antigravity/plugin_data/task-chime are preserved.'

  $NodeCmd = Get-Command node -ErrorAction SilentlyContinue
  if ($NodeCmd) {
    Write-Host ''
    & $NodeCmd.Source (Join-Path $DestDir 'scripts\ctl.mjs') doctor
  } else {
    Write-Warning 'Node.js >= 18 was not found in PATH. Install Node.js so Antigravity hooks can execute scripts/hook.mjs.'
  }
} finally {
  if (Test-Path $TempRoot) {
    Remove-Item -Path $TempRoot -Recurse -Force -ErrorAction SilentlyContinue
  }
}
