<div align="center">
  <img src="assets/logo.svg" alt="AGYTaskChime Logo" width="88" height="88" />
  <h1>AGYTaskChime</h1>
  <p>Zero-context-overhead, cross-platform notification chime plugin for Google Antigravity (<code>task-chime</code>)</p>
  <p><a href="./README.md">简体中文</a> | <strong>English</strong> · <a href="./LICENSE">MIT License</a></p>
</div>

---

When running long tasks or switching to another window, it is easy to miss when an Antigravity conversation finishes, stops on an error, or pauses to ask you a question.

**`task-chime`** uses Antigravity's native lifecycle hooks (`hooks.json`) to play notification chimes — without injecting any Skill, Rule, or MCP server, so it uses **zero conversation context tokens**.

## Features

- **Zero Context Overhead**: Ships only `plugin.json` + `hooks.json` — no system prompts, rules, or tool schemas are loaded into your conversations.
- **Three Distinct Chimes** (bundled 44.1kHz 16-bit PCM WAV chimes, or bring your own audio):
  - `complete`: Task finished normally — warm ascending triad (`C5 -> E5 -> G5`, `complete.wav`)
  - `question`: Agent paused for input — gentle two-note prompt (`D5 -> A5`, `question.wav`)
  - `error`: Stopped due to error or invocation/token limit — soft descending alert (`E4 -> C4`, `error.wav`)
- **Smart Anti-Spam**:
  - **Minimum Duration Threshold** (default `10` seconds): filters out quick Q&A turns.
  - **Background Task Awareness** (default `requireFullyIdle: true`): suppresses `complete` chimes when background tasks/subagents are still running (`fullyIdle = false`), while still alerting on `error` / limits.
  - **Post-Answer Timer Reset**: resets turn start time on `PostToolUse` (`ask_question`) so user think time does not inflate the follow-up duration.
  - **Per-Conversation Mute & Cooldown**: mute individual conversations and guard against duplicate chimes with a `1500 ms` cooldown window.
- **Fast Hot Path & Reliable Playback**: `PreInvocation` skips all disk I/O after `invocationNum === 0`; notifying `Stop` / `ask_question` hooks complete short audio playback before exiting (preventing hook runner process-tree cleanup from cutting off audio on Windows) and record diagnostics in `state.json`.
- **Cross-Platform & Zero Dependencies**: Pure Node.js (ESM) supporting Windows, macOS, and Linux with no `npm install`.
- **Optional Desktop Notifications**: Sound-only by default; optionally enable OS toast notifications showing workspace name, elapsed time, and task summary.

## Trigger Matrix

| State | Hook & Condition | `fullyIdle` Check | Duration Threshold | Default Sound |
| :--- | :--- | :--- | :--- | :--- |
| **Normal Completion** (`complete`) | `Stop` with `terminationReason` in `NO_TOOL_CALL` / `TERMINAL_STEP_TYPE` / `INJECTED_RESPONSE` (or empty with no `error`) | Requires `fullyIdle !== false` (configurable) | Default `>= 10s` | `complete.wav` |
| **Error / Limit** (`error`) | `Stop` with `ERROR` / `MAX_INVOCATIONS` / `MAX_FORCED_INVOCATIONS` / `MAX_TOKEN_BUDGET_EXCEEDED` / `TERMINAL_CUSTOM_HOOK` or non-empty `error` | **Ignored** (alerts even with background tasks) | Default `>= 10s` (skippable via `bypassDurationForEvents`) | `error.wav` |
| **Input Prompt** (`question`) | `PreToolUse` matching `ask_question` | — | Default `>= 10s` (`PostToolUse` resets timer) | `question.wav` |
| **User Canceled** | `Stop` with `terminationReason === "USER_CANCELED"` | — | — | **Never triggers** |

## Quick Start

### Prerequisites

- [Antigravity](https://antigravity.google/)
- **Node.js** (v18+ recommended, available as `node` in PATH)

### Installation

#### Option 1: Install via script (recommended, copies runtime files only)

```bash
git clone https://github.com/UnC1ear/AGYTaskChime.git
cd AGYTaskChime

# Copy runtime files into ~/.gemini/config/plugins/task-chime (recommended)
node tools/install.mjs --copy
```

> **Windows Note**: Antigravity's Windows plugin scanner skips directory junctions (`--link`), so use `--copy` (the default) on Windows. On macOS / Linux, you can also use `node tools/install.mjs --link` if you want repo edits to apply live.

#### Option 2: Direct clone into plugins directory (update with `git pull`)

Because the repository root is itself a complete Antigravity plugin bundle, you can also clone it directly into your global plugins directory:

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
# Inspect plugin status, config paths, and resolved sounds
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs status

# Audition a chime
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs test complete

# Uninstall (preserves user config under ~/.gemini/antigravity/plugin_data/task-chime)
node tools/install.mjs --uninstall
```

> You can also toggle or inspect `task-chime` directly in Antigravity's **Customizations / Plugins** UI.

## CLI Management (`ctl.mjs`)

Manage conversations, thresholds, sounds, and notifications using the bundled CLI `scripts/ctl.mjs`.

**Windows PowerShell:**

```powershell
$ctl = "$env:USERPROFILE\.gemini\config\plugins\task-chime\scripts\ctl.mjs"

node $ctl status                        # Show effective settings, sound paths, and last playback
node $ctl test complete                 # Play a chime (complete / error / question)
node $ctl test question --toast         # Test chime + OS desktop notification
node $ctl recent                        # List last 20 conversations with numeric indices
node $ctl mute 1                        # Mute conversation by recent index (or full UUID)
node $ctl unmute 1                      # Unmute conversation (or --all to clear all)
node $ctl muted                         # List muted conversation IDs
node $ctl set enabled on                # Master switch (on / off)
node $ctl set threshold 5               # Set minimum duration in seconds (0 = always notify)
node $ctl set toast on                  # Enable/disable desktop notifications (on / off)
node $ctl set fully-idle on             # Require fullyIdle=true for normal completion (on / off)
node $ctl set event question off        # Toggle individual events (complete / error / question)
node $ctl set sound complete "C:\Windows\Media\notify.wav"  # Use a custom audio file
node $ctl set sound complete default    # Restore bundled default (or "off" to silence event)
node $ctl reset                         # Reset config.json to defaults
```

**macOS / Linux:**

```bash
CTL="$HOME/.gemini/config/plugins/task-chime/scripts/ctl.mjs"

node "$CTL" status
node "$CTL" test complete
node "$CTL" recent
node "$CTL" mute 1
node "$CTL" set enabled on
node "$CTL" set threshold 5
node "$CTL" set toast on
```

## Configuration (`config.json`)

Persistent data is stored under `PLUGIN_DATA`; when unset, it defaults to:

- Windows: `%USERPROFILE%\.gemini\antigravity\plugin_data\task-chime\config.json`
- macOS / Linux: `~/.gemini/antigravity/plugin_data/task-chime/config.json`

Runtime state (active turn start timestamps, cooldowns, recent 20 conversations, and `lastPlayback` diagnostics) is stored in `state.json` in the same directory.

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

## How It Works

```mermaid
flowchart LR
    A["PreInvocation (invocationNum = 0)"] -->|Record startedAt| S["state.json"]
    B["PreToolUse (ask_question)"] -->|elapsed >= threshold| Q["Play question.wav"]
    C["PostToolUse (ask_question)"] -->|Reset startedAt| S
    D["Stop"] -->|Classify reason + check fullyIdle / threshold / mute| E{"Should notify?"}
    E -->|Yes| P["Play complete / error + optional toast"]
    E -->|No / USER_CANCELED| X["Exit silently"]
```

### Cross-Platform Backends

| Platform | `.wav` Playback | Other Formats (`.mp3`, `.m4a`, etc.) | Desktop Notification |
| :--- | :--- | :--- | :--- |
| **Windows** | `powershell.exe` + `System.Media.SoundPlayer` | `powershell.exe` + WPF `MediaPlayer` | WinRT `ToastNotificationManager` |
| **macOS** | `afplay` | `afplay` | `osascript` (`display notification`) |
| **Linux** | Probes `paplay` / `pw-play` / `aplay` / `ffplay` | Probes `paplay` / `pw-play` / `ffplay` | `notify-send` |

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
│       └── state.mjs                # Turn timing, recent history, 7-day pruning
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

## FAQ

**1. Why didn't a short reply chime?**
`minDurationSeconds` defaults to `10` seconds to avoid noise on quick Q&A turns. Also, if background tasks/subagents are still running (`fullyIdle === false`), normal completion waits until everything finishes. Adjust with `ctl.mjs set threshold 0` or `ctl.mjs set fully-idle off`.

**2. How can errors and questions chime immediately regardless of duration?**
Set `"bypassDurationForEvents": ["error", "question"]` in `config.json`.

**3. Why doesn't `task-chime` appear in Antigravity on Windows when using `--link`?**
Antigravity's Windows plugin discovery skips directory junctions. Install with `node tools/install.mjs --copy`.

## License

Licensed under the [MIT License](./LICENSE).
