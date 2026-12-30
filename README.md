<div align="center">
  <img src="assets/logo.svg" alt="AGYTaskChime Logo" width="88" height="88" />
  <h1>AGYTaskChime</h1>
  <p>Zero-context-overhead, cross-platform notification chime and toast plugin for Google Antigravity (<code>task-chime</code>)</p>
  <p>
    <img src="https://img.shields.io/badge/status-deprecated-orange" alt="Deprecated" />
    <a href="https://github.com/UnC1ear/AGYTaskChime/actions/workflows/ci.yml"><img src="https://github.com/UnC1ear/AGYTaskChime/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="https://github.com/UnC1ear/AGYTaskChime/releases"><img src="https://img.shields.io/github/v/release/UnC1ear/AGYTaskChime" alt="Release" /></a>
    <a href="https://github.com/biTQ-m/awesome-antigravity-plugins"><img src="https://img.shields.io/badge/Awesome-Antigravity%20Plugins-6366f1?logo=google&logoColor=white" alt="Mentioned in Awesome Antigravity Plugins" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/node-%3E%3D18-brightgreen" alt="Node.js >= 18" />
    <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey" alt="Platforms" />
  </p>
  <p>
    <strong>English</strong> | <a href="./README_ZH.md">简体中文</a> ·
    <a href="https://unc1ear.github.io/AGYTaskChime/">🔊 Live Chime Preview</a>
  </p>
</div>

---

> [!WARNING]
> **Deprecated:** Google Antigravity now includes built-in notification sounds, so **`AGYTaskChime` (`task-chime`) is deprecated and no longer actively maintained**.
>
> Please switch to Antigravity's built-in notification sound and disable or uninstall `task-chime` to avoid duplicate chimes.
>
> This repository remains available as a reference for building zero-context `hooks.json` Antigravity plugins — or if you specifically want custom local audio files, synthesized WAV themes, `minDurationSeconds` / `fullyIdle` filtering, or per-conversation muting.
>
> **How to disable or uninstall:**
> - **UI:** Disable or uninstall `task-chime` in Antigravity **Customizations / Plugins**.
> - **CLI:** Run `node tools/install.mjs --uninstall` (or delete `~/.gemini/config/plugins/task-chime`; on Windows: `%USERPROFILE%\.gemini\config\plugins\task-chime`).
> - **Optional config cleanup:** Delete `~/.gemini/antigravity/plugin_data/task-chime` (on Windows: `%USERPROFILE%\.gemini\antigravity\plugin_data\task-chime`).

When running long tasks or switching windows, it is easy to miss when an Antigravity conversation finishes, stops on an error, or pauses to ask a question.

**`AGYTaskChime`** is the repository for the Antigravity plugin **`task-chime`** (installed under `~/.gemini/config/plugins/task-chime`). It hooks into Antigravity's native lifecycle events (`hooks.json`) without loading any Skill, Rule, or MCP server — consuming **zero conversation context tokens**.

> 🎧 **Hear it before installing:** Try all 4 built-in sound themes live on the [Interactive Chime Preview](https://unc1ear.github.io/AGYTaskChime/).

## Features

- **Zero Context Overhead**: Ships only `plugin.json` and `hooks.json` — no system prompts, rules, or tool schemas are injected into your conversations.
- **4 Synthesized Sound Themes (12 Bundled WAVs)**: Choose between `default`, `minimal`, `zen`, and `retro` (44.1 kHz 16-bit PCM WAV), or plug in your own local audio files:
  - `complete`: Task finished normally (`complete.wav`)
  - `question`: Waiting for user input (`question.wav`)
  - `error`: Error or invocation/token limit reached (`error.wav`)
- **Smart Anti-Spam**: Default `10`-second minimum turn duration filters out quick Q&A; `requireFullyIdle: true` avoids premature chimes while background tasks or subagents are still running; `PostToolUse` (`ask_question`) resets turn start time after you answer; includes per-conversation mute and a `1500 ms` cooldown window.
- **Concurrent Sound + Optional Desktop Toasts**: Sound-only by default; when `desktopNotification` is enabled, audio playback and native OS toast notifications launch concurrently so there is no sequential delay.
- **Cross-Platform & Zero Dependencies**: Pure Node.js (ESM) supporting Windows, macOS, and Linux with no `npm install`.

<p align="center"><img src="docs/toast-preview.png" alt="Antigravity Task Chime Windows Toast Notification" width="380" /></p>

## Quick Start

### Prerequisites

- [Antigravity](https://antigravity.google/) installed
- **Node.js** (v18+ recommended, available as `node` in `PATH`)

### Installation

#### Option 1: One-Line Installer (Recommended)

```powershell
# Windows PowerShell
irm https://raw.githubusercontent.com/UnC1ear/AGYTaskChime/main/tools/install.ps1 | iex
```

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/UnC1ear/AGYTaskChime/main/tools/install.sh | sh
```

#### Option 2: Download Release Archive (No Git required)

1. Download the latest `task-chime-v*.zip` from [GitHub Releases](https://github.com/UnC1ear/AGYTaskChime/releases/latest).
2. Extract the `task-chime/` directory inside the zip directly into your global Antigravity plugins directory:
   - **Windows**: `%USERPROFILE%\.gemini\config\plugins\task-chime`
   - **macOS / Linux**: `~/.gemini/config/plugins/task-chime`

#### Option 3: Install Script from Local Clone (Copies runtime files only)

```bash
git clone https://github.com/UnC1ear/AGYTaskChime.git
cd AGYTaskChime
node tools/install.mjs --copy
```

> **Windows Note**: Antigravity's Windows plugin scanner skips directory junctions (`--link`), so use `--copy` (the default) on Windows. On macOS / Linux, you can use `node tools/install.mjs --link` if you want repo edits to apply live.

#### Option 4: Direct Clone into Plugins Directory (Update with `git pull`)

```bash
# macOS / Linux
git clone https://github.com/UnC1ear/AGYTaskChime.git ~/.gemini/config/plugins/task-chime
```

```powershell
# Windows PowerShell
git clone https://github.com/UnC1ear/AGYTaskChime.git "$env:USERPROFILE\.gemini\config\plugins\task-chime"
```

### Verify & Uninstall

```bash
# Check environment, manifests, resolved sounds, and OS audio/toast backends
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs doctor

# Audition all 3 chimes for the active theme
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs test all

# Inspect status, config paths, and last playback diagnostics
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs status

# Uninstall (preserves user config under ~/.gemini/antigravity/plugin_data/task-chime)
node tools/install.mjs --uninstall
```

> Once installed, you can also toggle or inspect `task-chime` directly in Antigravity's **Customizations / Plugins** UI.

## Trigger Rules

| State | Hook & Condition | `fullyIdle` Check | Duration Threshold | Default Sound |
| :--- | :--- | :--- | :--- | :--- |
| **Normal Completion** (`complete`) | `Stop` with `terminationReason` in `NO_TOOL_CALL` / `TERMINAL_STEP_TYPE` / `INJECTED_RESPONSE` (or empty with no `error`) | Requires `fullyIdle !== false` (configurable) | `>= minDurationSeconds` (default `10s`) | `complete.wav` |
| **Error / Limit** (`error`) | `Stop` with `ERROR` / `MAX_INVOCATIONS` / `MAX_FORCED_INVOCATIONS` / `MAX_TOKEN_BUDGET_EXCEEDED` / `TERMINAL_CUSTOM_HOOK`, or non-empty `error` | **Ignored** (alerts even with background tasks) | `>= minDurationSeconds` (skippable via `bypassDurationForEvents`) | `error.wav` |
| **Input Prompt** (`question`) | `PreToolUse` matching `ask_question` | — | `>= minDurationSeconds` (`PostToolUse` resets turn timer) | `question.wav` |
| **User Canceled** | `Stop` with `terminationReason === "USER_CANCELED"` | — | — | **Never triggers** |

## CLI Management (`scripts/ctl.mjs`)

Set a shell variable for convenient daily usage (or run `npm link` in a cloned repo to expose the `task-chime` command globally):

```powershell
# Windows PowerShell
$ctl = "$env:USERPROFILE\.gemini\config\plugins\task-chime\scripts\ctl.mjs"
```

```bash
# macOS / Linux
CTL="$HOME/.gemini/config/plugins/task-chime/scripts/ctl.mjs"
```

### Command Reference

| Command | Description |
| :--- | :--- |
| `status` | Show effective configuration, data paths, resolved sounds, and last playback diagnostics |
| `doctor` | Verify Node.js version, manifests, Windows junction check, sound files, and OS backends |
| `test [complete\|error\|question\|all] [--toast]` | Play a chime (or all 3 in sequence); add `--toast` to test desktop notification |
| `recent` | List the last 20 conversations that triggered hooks (with numeric index, workspace, and summary) |
| `mute <index\|conversationId>` | Mute chimes for a conversation by `recent` index or full UUID |
| `unmute <index\|conversationId\|--all>` | Unmute a conversation, or clear all mutes with `--all` |
| `muted` | List all muted conversation IDs |
| `set enabled <on\|off>` | Master switch for all chimes |
| `set threshold <seconds>` | Set minimum turn duration in seconds (`0` disables the threshold) |
| `set cooldown <ms>` | Set minimum interval in milliseconds between chimes per conversation |
| `set theme <default\|minimal\|zen\|retro>` | Select one of the 4 built-in synthesized sound themes |
| `set toast <on\|off>` | Enable or disable OS desktop toast notifications |
| `set fully-idle <on\|off>` | Require `fullyIdle !== false` for normal completion |
| `set bypass <complete\|error\|question> <on\|off>` | Toggle duration-threshold bypass for an event (or `set bypass none` to clear) |
| `set event <complete\|error\|question> <on\|off>` | Toggle a specific trigger event |
| `set sound <complete\|error\|question> <path\|default\|off>` | Set a custom audio file, `"default"`, or `"off"` |
| `reset` | Reset `config.json` to defaults |
| `help` | Show CLI usage help |

### Examples

```powershell
# Windows PowerShell
node $ctl doctor
node $ctl test all --toast
node $ctl set theme zen
node $ctl set bypass error on
node $ctl set bypass question on
node $ctl set toast on
node $ctl mute 1
```

```bash
# macOS / Linux
node "$CTL" doctor
node "$CTL" test all --toast
node "$CTL" set theme minimal
node "$CTL" set bypass error on
node "$CTL" set toast on
node "$CTL" set sound complete ~/Music/chime.wav
```

## Configuration (`config.json`)

Persistent data is stored under `PLUGIN_DATA` if set; otherwise it defaults to:

- **Windows**: `%USERPROFILE%\.gemini\antigravity\plugin_data\task-chime\config.json`
- **macOS / Linux**: `~/.gemini/antigravity/plugin_data/task-chime/config.json`

Runtime state is saved in `state.json` in the same directory (active turn start timestamps, cooldowns, recent 20 conversations, and `lastPlayback` diagnostics), automatically pruning turn and cooldown entries older than 7 days.

Default `config.json`:

```json
{
  "enabled": true,
  "minDurationSeconds": 10,
  "requireFullyIdle": true,
  "desktopNotification": false,
  "cooldownMs": 1500,
  "theme": "default",
  "events": {
    "complete": true,
    "error": true,
    "question": true
  },
  "bypassDurationForEvents": [],
  "sounds": {
    "complete": "default",
    "error": "default",
    "question": "default"
  },
  "mutedConversations": []
}
```

| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | Master switch for all chimes |
| `minDurationSeconds` | `number` | `10` | Minimum turn duration in seconds (`0` disables threshold) |
| `requireFullyIdle` | `boolean` | `true` | Require `fullyIdle !== false` for normal completion |
| `desktopNotification` | `boolean` | `false` | Also display an OS desktop toast notification |
| `cooldownMs` | `number` | `1500` | Minimum interval in milliseconds between chimes per conversation |
| `theme` | `string` | `"default"` | Built-in sound theme: `"default"`, `"minimal"`, `"zen"`, or `"retro"` |
| `events` | `object` | all `true` | Toggle `complete`, `error`, and `question` individually |
| `bypassDurationForEvents` | `string[]` | `[]` | Events that skip `minDurationSeconds`, e.g. `["error", "question"]` |
| `sounds` | `object` | all `"default"` | `"default"` (uses active `theme`), `"off"`/`"none"` (silent), plugin-relative path, `~/...`, or absolute path |
| `mutedConversations` | `string[]` | `[]` | Conversation IDs muted from notifications |

## How It Works & Architecture

```mermaid
flowchart LR
    A["PreInvocation (invocationNum = 0)"] -->|Record startedAt| S["state.json"]
    B["PreToolUse (ask_question)"] -->|elapsed >= threshold| Q["Play question.wav"]
    C["PostToolUse (ask_question)"] -->|Reset startedAt| S
    D["Stop"] -->|Classify reason + check fullyIdle / threshold / mute| E{"Should notify?"}
    E -->|Yes| P["Play chime + optional OS toast concurrently"]
    E -->|No / USER_CANCELED| X["Exit silently"]
```

### Design Notes

- **Zero-I/O Hot Path**: `PreInvocation` records the start timestamp on `invocationNum === 0`; for subsequent calls (`invocationNum > 0`), it outputs `{}` immediately without reading config or state files.
- **Reliable Playback Before Hook Exit**: Notifying `Stop` and `ask_question` hooks complete short playback before returning `{"decision":"allow"}` (12s playback timeout; 15s hook timeout in `hooks.json`), preventing hook runners on Windows from terminating child audio processes mid-chime. When `desktopNotification` is enabled, audio and toast launch concurrently so there is no sequential PowerShell delay.
- **Fail-Open Protojson Contract**: `scripts/hook.mjs` always writes valid JSON to `stdout`, so audio or disk errors never block tool execution or stop hooks.
- **Playback Diagnostics**: Every triggered notification saves `lastPlayback` (`at`, `kind`, `soundPath`, `ok`, `error`, `durationMs`) to `state.json`, inspectable via `ctl.mjs status`.

### Cross-Platform Backends

| Platform | `.wav` Playback | Other Formats (`.mp3`, `.m4a`, `.wma`, etc.) | Desktop Notification |
| :--- | :--- | :--- | :--- |
| **Windows** | `powershell.exe` + `System.Media.SoundPlayer` | `powershell.exe` + WPF `MediaPlayer` | WinRT `ToastNotificationManager` |
| **macOS** | `afplay` | `afplay` | `osascript` (`display notification`) |
| **Linux** | Probes `paplay` -> `pw-play` -> `aplay` -> `ffplay` | Probes `paplay` -> `pw-play` -> `aplay` (WAV/PCM only) -> `ffplay` | `notify-send` |

## Repository Structure & Development

```text
AGYTaskChime/
├── LICENSE
├── package.json                     # Metadata, npm scripts, and CLI bin entrypoint
├── README.md                        # English README
├── README_ZH.md                     # Chinese README
├── CHANGELOG.md                     # Release history
├── CONTRIBUTING.md                  # Contribution guidelines
├── plugin.json                      # Antigravity plugin manifest
├── hooks.json                       # Lifecycle hook definitions
├── assets/
│   ├── logo.svg                     # Plugin icon
│   └── sounds/                      # Bundled WAV chimes (default + themes/)
├── docs/
│   ├── index.html                   # Interactive chime audition & install page
│   └── social-preview.svg           # GitHub Open Graph card
├── scripts/                         # Runtime plugin scripts
│   ├── hook.mjs                     # Hook entrypoint (reads stdin, emits strict protojson)
│   ├── ctl.mjs                      # CLI for config, themes, doctor, mute, and testing
│   └── lib/
│       ├── audio.mjs                # Sync/async cross-platform audio playback & diagnostics
│       ├── config.mjs               # Config load/save, defaults merge, sound/theme resolution
│       ├── logic.mjs                # Pure hook event classification & filtering
│       ├── notify.mjs               # Sync/async cross-platform desktop toast notifications
│       ├── paths.mjs                # PLUGIN_ROOT / PLUGIN_DATA / theme path resolution
│       └── state.mjs                # Turn timing, recent 20 history, 7-day pruning
├── tests/                           # Unit & subprocess integration tests
│   ├── hook.test.mjs
│   ├── ctl.test.mjs
│   └── install.test.mjs
└── tools/
    ├── install.mjs                  # Global install / link / uninstall / release staging script
    ├── install.ps1                  # Windows PowerShell one-line installer
    ├── install.sh                   # macOS / Linux one-line installer
    └── generate-sounds.mjs          # Pure Node.js synthesizer for all 4 WAV themes
```

Run tests and regenerate bundled chimes:

```bash
# Run full test suite (unit + CLI + installer + hook subprocess e2e)
npm test

# Re-synthesize all 4 built-in WAV themes
npm run generate-sounds

# Stage a clean release bundle under dist/task-chime
npm run stage-release
```

## FAQ & Troubleshooting

**1. Why didn't a short reply chime?**
`minDurationSeconds` defaults to `10` seconds to avoid noise on quick Q&A turns. Also, if background tasks or subagents are still running (`fullyIdle === false`), normal completion will wait until everything finishes. Adjust with `ctl.mjs set threshold 0` or `ctl.mjs set fully-idle off`.

**2. No sound played even when conditions were met — how do I debug?**
Run `node <plugin_dir>/scripts/ctl.mjs doctor` first to verify your OS audio backend and resolved files, then `node <plugin_dir>/scripts/ctl.mjs test all` and `ctl.mjs status` to inspect `Last playback`.

**3. How can errors and questions chime immediately regardless of duration?**
Run `ctl.mjs set bypass error on` and `ctl.mjs set bypass question on` (or set `"bypassDurationForEvents": ["error", "question"]` in `config.json`).

**4. Why doesn't `task-chime` appear in Antigravity on Windows when using `--link`?**
Antigravity's Windows plugin scanner skips directory junctions. Use the one-line installer (`install.ps1`), `node tools/install.mjs --copy`, or extract the Release zip instead.

**5. Sound works on Windows, why didn't the desktop toast banner appear?**
Check **Windows Settings → System → Notifications** (ensure notifications are enabled globally and for **Antigravity** / **Windows PowerShell**) and confirm **Do Not Disturb** is off. You can test and inspect which backend fired (`winrt` or `balloon` fallback) via `node <plugin_dir>/scripts/ctl.mjs test complete --toast`.

## License

Licensed under the [MIT License](./LICENSE).
