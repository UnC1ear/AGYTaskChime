<div align="center">
  <img src="assets/logo.svg" alt="AGYTaskChime Logo" width="88" height="88" />
  <h1>AGYTaskChime</h1>
  <p>Zero-context-overhead, cross-platform notification chime plugin for Google Antigravity (<code>task-chime</code>)</p>
  <p>
    <a href="https://github.com/UnC1ear/AGYTaskChime/releases"><img src="https://img.shields.io/github/v/release/UnC1ear/AGYTaskChime" alt="Release" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/node-%3E%3D18-brightgreen" alt="Node.js >= 18" />
    <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey" alt="Platforms" />
  </p>
  <p><a href="./README.md">简体中文</a> | <strong>English</strong></p>
</div>

---

When running long tasks or switching to another window, it is easy to miss when an Antigravity conversation finishes, stops on an error, or pauses to ask a question.

**`task-chime`** hooks into Antigravity's native lifecycle events (`hooks.json`) to play notification chimes without loading any Skill, Rule, or MCP server — consuming **zero conversation context tokens**.

## Features

- **Zero Context Overhead**: Ships only `plugin.json` and `hooks.json` — no system prompts, rules, or tool schemas are injected into your conversations.
- **Three Distinct Chimes**: Bundled 44.1 kHz 16-bit PCM WAV chimes, or use your own local audio files:
  - `complete`: Task finished normally — warm ascending triad (`C5 -> E5 -> G5`, `complete.wav`)
  - `question`: Waiting for user input — gentle two-note prompt (`D5 -> A5`, `question.wav`)
  - `error`: Error or invocation/token limit reached — soft descending alert (`E4 -> C4`, `error.wav`)
- **Smart Anti-Spam**: Default `10`-second minimum turn duration filters out quick Q&A; `requireFullyIdle: true` avoids premature chimes while background tasks or subagents are still running; `PostToolUse` (`ask_question`) resets turn start time after you answer; includes per-conversation mute and a `1500 ms` cooldown window.
- **Optional Desktop Notifications**: Sound-only by default; optionally enable OS toast notifications displaying workspace name, elapsed time, and task summary.
- **Cross-Platform & Zero Dependencies**: Pure Node.js (ESM) supporting Windows, macOS, and Linux with no `npm install`.

## Quick Start

### Prerequisites

- [Antigravity](https://antigravity.google/) installed
- **Node.js** (v18+ recommended, available as `node` in `PATH`)

### Installation

#### Option 1: Download Release Archive (Recommended, no Git required)

1. Download the latest `task-chime-v1.0.0.zip` from [GitHub Releases](https://github.com/UnC1ear/AGYTaskChime/releases/latest).
2. Extract the `task-chime/` directory inside the zip directly into your global Antigravity plugins directory:
   - **Windows**: `%USERPROFILE%\.gemini\config\plugins\task-chime`
   - **macOS / Linux**: `~/.gemini/config/plugins/task-chime`

#### Option 2: Install via Script (Copies runtime files only)

```bash
git clone https://github.com/UnC1ear/AGYTaskChime.git
cd AGYTaskChime
node tools/install.mjs --copy
```

> **Windows Note**: Antigravity's Windows plugin scanner skips directory junctions (`--link`), so use `--copy` (the default) on Windows. On macOS / Linux, you can use `node tools/install.mjs --link` if you want repo edits to apply live.

#### Option 3: Direct Clone into Plugins Directory (Update with `git pull`)

Because the repository root is itself a complete Antigravity plugin bundle, you can clone it directly into your global plugins directory:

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
# Inspect status, config paths, resolved sounds, and last playback diagnostics
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs status

# Audition a chime
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs test complete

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

Set a shell variable for convenient daily usage:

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
| `test [complete\|error\|question] [--toast]` | Play a chime synchronously (default: `complete`); add `--toast` to test desktop notification |
| `recent` | List the last 20 conversations that triggered hooks (with numeric index, workspace, and summary) |
| `mute <index\|conversationId>` | Mute chimes for a conversation by `recent` index or full UUID |
| `unmute <index\|conversationId\|--all>` | Unmute a conversation, or clear all mutes with `--all` |
| `muted` | List all muted conversation IDs |
| `set enabled <on\|off>` | Master switch for all chimes |
| `set threshold <seconds>` | Set minimum turn duration in seconds (`0` disables the threshold) |
| `set toast <on\|off>` | Enable or disable OS desktop toast notifications |
| `set fully-idle <on\|off>` | Require `fullyIdle !== false` for normal completion |
| `set event <complete\|error\|question> <on\|off>` | Toggle a specific trigger event |
| `set sound <complete\|error\|question> <path\|default\|off>` | Set a custom audio file, `"default"`, or `"off"` |
| `reset` | Reset `config.json` to defaults |
| `help` | Show CLI usage help |

### Examples

```powershell
# Windows PowerShell
node $ctl status
node $ctl test question --toast
node $ctl recent
node $ctl mute 1
node $ctl set threshold 5
node $ctl set toast on
node $ctl set sound complete "C:\Windows\Media\notify.wav"
```

```bash
# macOS / Linux
node "$CTL" status
node "$CTL" test complete --toast
node "$CTL" recent
node "$CTL" mute 1
node "$CTL" set threshold 5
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
| `events` | `object` | all `true` | Toggle `complete`, `error`, and `question` individually |
| `bypassDurationForEvents` | `string[]` | `[]` | Events that skip `minDurationSeconds`, e.g. `["error", "question"]` |
| `sounds` | `object` | all `"default"` | `"default"` (bundled), `"off"`/`"none"` (silent), plugin-relative path, `~/...`, or absolute path |
| `mutedConversations` | `string[]` | `[]` | Conversation IDs muted from notifications |

### Common Recipes

Alert immediately on errors and questions regardless of how fast the turn was:

```json
{
  "bypassDurationForEvents": ["error", "question"]
}
```

## How It Works & Architecture

```mermaid
flowchart LR
    A["PreInvocation (invocationNum = 0)"] -->|Record startedAt| S["state.json"]
    B["PreToolUse (ask_question)"] -->|elapsed >= threshold| Q["Play question.wav"]
    C["PostToolUse (ask_question)"] -->|Reset startedAt| S
    D["Stop"] -->|Classify reason + check fullyIdle / threshold / mute| E{"Should notify?"}
    E -->|Yes| P["Play complete / error + optional toast"]
    E -->|No / USER_CANCELED| X["Exit silently"]
```

### Design Notes

- **Zero-I/O Hot Path**: `PreInvocation` records the start timestamp on `invocationNum === 0`; for subsequent calls (`invocationNum > 0`), it outputs `{}` immediately without reading config or state files.
- **Reliable Playback Before Hook Exit**: Notifying `Stop` and `ask_question` hooks complete short playback synchronously (`playSoundWithResult(..., { sync: true })`, 12s playback timeout; 15s hook timeout in `hooks.json`) before returning `{"decision":"allow"}`, preventing hook runners on Windows from terminating child audio processes mid-chime.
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
├── README.md                        # Chinese README
├── README_EN.md                     # English README
├── plugin.json                      # Antigravity plugin manifest
├── hooks.json                       # Lifecycle hook definitions
├── assets/
│   ├── logo.svg                     # Plugin icon
│   └── sounds/                      # Bundled WAV chimes
│       ├── complete.wav
│       ├── error.wav
│       └── question.wav
├── scripts/                         # Runtime plugin scripts
│   ├── hook.mjs                     # Hook entrypoint (reads stdin, emits strict protojson)
│   ├── ctl.mjs                      # CLI for config, mute, and testing
│   └── lib/
│       ├── audio.mjs                # Cross-platform audio playback & diagnostics
│       ├── config.mjs               # Config load/save, defaults merge, sound resolution
│       ├── logic.mjs                # Pure hook event classification & filtering
│       ├── notify.mjs               # Cross-platform desktop toast notifications
│       ├── paths.mjs                # PLUGIN_ROOT / PLUGIN_DATA path resolution
│       └── state.mjs                # Turn timing, recent 20 history, 7-day pruning
├── tests/
│   └── hook.test.mjs                # Unit & subprocess e2e test suite
└── tools/
    ├── install.mjs                  # Global install / link / uninstall helper
    └── generate-sounds.mjs          # Pure Node.js WAV chime synthesizer
```

Run tests and regenerate bundled chimes:

```bash
# Run unit & subprocess integration tests
node --test tests/hook.test.mjs

# Re-synthesize the 3 bundled WAV chimes
node tools/generate-sounds.mjs
```

## FAQ & Troubleshooting

**1. Why didn't a short reply chime?**
`minDurationSeconds` defaults to `10` seconds to avoid noise on quick Q&A turns. Also, if background tasks or subagents are still running (`fullyIdle === false`), normal completion will wait until everything finishes. Adjust with `ctl.mjs set threshold 0` or `ctl.mjs set fully-idle off`.

**2. No sound played even when conditions were met — how do I debug?**
First run `node <plugin_dir>/scripts/ctl.mjs test complete` to verify your OS audio backend works. Then run `node <plugin_dir>/scripts/ctl.mjs status` to inspect the resolved sound paths under `Events & Sounds` and any error recorded under `Last playback`.

**3. How can errors and questions chime immediately regardless of duration?**
Set `"bypassDurationForEvents": ["error", "question"]` in `config.json`.

**4. Why doesn't `task-chime` appear in Antigravity on Windows when using `--link`?**
Antigravity's Windows plugin scanner skips directory junctions. Install with `node tools/install.mjs --copy` or extract the Release zip instead.

## License

Licensed under the [MIT License](./LICENSE).
