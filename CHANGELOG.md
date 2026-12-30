# Changelog

All notable changes to `AGYTaskChime` (`task-chime`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Deprecated
- `AGYTaskChime` (`task-chime`) is deprecated because Google Antigravity now includes built-in notification sounds; `plugin.json` now ships with `"disabled": true`.

## [1.1.1] - 2026-12-11

### Fixed
- Upgraded Windows desktop toast notifications to `-EncodedCommand`, modern `ToastGeneric` XML with `<audio silent="true"/>`, native `electron.app.Antigravity` AppID priority, `$notifier.Setting` diagnostics, and `NotifyIcon` balloon fallback.
- Added `sendDesktopNotificationWithResult` and actionable `ctl.mjs test --toast` diagnostics plus Windows notification screenshot & troubleshooting FAQ in READMEs.

## [1.1.0] - 2026-12-11

### Added
- Four built-in synthesized WAV sound themes (`default`, `minimal`, `zen`, `retro`) selectable via `config.json` (`theme`) or `ctl.mjs set theme <name>`.
- New CLI capabilities in `scripts/ctl.mjs`: `doctor`, `test all`, `set theme`, `set cooldown`, and `set bypass`.
- Concurrent audio playback + desktop toast notification execution in `scripts/hook.mjs` when `desktopNotification` is enabled.
- One-line installers (`tools/install.ps1`, `tools/install.sh`) and `--stage <dir>` release staging in `tools/install.mjs`.
- `package.json` with zero dependencies, npm scripts, and `task-chime` CLI binary entry.
- Interactive bilingual chime preview & install showcase page (`docs/index.html`) and Open Graph card (`docs/social-preview.svg`).
- Cross-platform GitHub Actions workflows for CI (`ci.yml`), automated releases (`release.yml`), and GitHub Pages (`pages.yml`), plus issue templates.
- Expanded integration tests in `tests/ctl.test.mjs` and `tests/install.test.mjs`.

### Changed
- Promoted English documentation to `README.md` and moved Chinese documentation to `README_ZH.md`.

## [1.0.0] - 2026-12-11

### Added
- Initial release of `task-chime` (`AGYTaskChime`) with zero-context lifecycle hooks (`PreInvocation`, `PreToolUse`, `PostToolUse`, `Stop`).
- Bundled pure Node.js synthesized chimes (`complete.wav`, `question.wav`, `error.wav`).
- Cross-platform audio playback and optional desktop toast notifications for Windows, macOS, and Linux.
- CLI management (`scripts/ctl.mjs`), install helper (`tools/install.mjs`), and unit/subprocess test suite (`tests/hook.test.mjs`).
