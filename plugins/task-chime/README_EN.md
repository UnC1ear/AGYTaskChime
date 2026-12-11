# Task Chime (`task-chime`)

[简体中文](./README.md) | **English**

Zero-context-overhead, cross-platform, zero-dependency notification chime plugin for Google Antigravity.

Source repository: [UnC1ear/AGYTaskChime](https://github.com/UnC1ear/AGYTaskChime)

## Trigger Rules

| State | Hook & Condition | `fullyIdle` Check | Duration Threshold | Default Sound |
| :--- | :--- | :--- | :--- | :--- |
| **Normal Completion** (`complete`) | `Stop` with `terminationReason` in `NO_TOOL_CALL` / `TERMINAL_STEP_TYPE` / `INJECTED_RESPONSE` (or empty with no `error`) | Requires `fullyIdle !== false` (configurable) | Default `>= 10s` | `assets/sounds/complete.wav` |
| **Error / Limit** (`error`) | `Stop` with `ERROR` / `MAX_INVOCATIONS` / `MAX_FORCED_INVOCATIONS` / `MAX_TOKEN_BUDGET_EXCEEDED` / `TERMINAL_CUSTOM_HOOK` or non-empty `error` | Ignored | Default `>= 10s` (skippable via `bypassDurationForEvents`) | `assets/sounds/error.wav` |
| **Input Prompt** (`question`) | `PreToolUse` matching `ask_question` | — | Default `>= 10s` (`PostToolUse` resets timer) | `assets/sounds/question.wav` |
| **User Canceled** | `Stop` with `terminationReason === "USER_CANCELED"` | — | — | Never triggers |

- Notifying `Stop` / `ask_question` hooks complete short audio playback before exiting (ensuring hook process-tree cleanup does not cut off audio) and always return strict valid JSON.
- `PreInvocation` skips disk I/O whenever `invocationNum > 0` to keep every model turn fast.

## CLI Management

Run inside the plugin directory (typically `~/.gemini/config/plugins/task-chime`):

```bash
# Show status, config paths, resolved sounds, and last playback
node scripts/ctl.mjs status

# Audition chimes (complete / error / question); add --toast to test desktop notification
node scripts/ctl.mjs test complete
node scripts/ctl.mjs test error
node scripts/ctl.mjs test question --toast

# List recent conversations and mute/unmute by index or conversationId
node scripts/ctl.mjs recent
node scripts/ctl.mjs mute 1
node scripts/ctl.mjs unmute 1
node scripts/ctl.mjs unmute --all
node scripts/ctl.mjs muted

# Update settings
node scripts/ctl.mjs set enabled on               # Master switch (on / off)
node scripts/ctl.mjs set threshold 5              # Minimum turn duration in seconds
node scripts/ctl.mjs set toast on                 # Toggle desktop notifications (default off)
node scripts/ctl.mjs set fully-idle on            # Require fullyIdle=true for normal completion
node scripts/ctl.mjs set event question off       # Toggle single event (complete / error / question)

# Set custom audio (wav/mp3/etc., or "default" / "off")
node scripts/ctl.mjs set sound complete "C:/Windows/Media/notify.wav"
node scripts/ctl.mjs set sound complete default
node scripts/ctl.mjs set sound question off

# Reset to defaults
node scripts/ctl.mjs reset
```

## Configuration

Stored in `PLUGIN_DATA/config.json` (defaults to `~/.gemini/antigravity/plugin_data/task-chime/config.json` when `PLUGIN_DATA` is unset), with runtime state in `state.json` in the same folder:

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

- `bypassDurationForEvents`: set `["error", "question"]` to alert on errors or questions regardless of `minDurationSeconds`.
- `sounds.*`: accepts `"default"`, `"off"` / `"none"`, a path relative to the plugin root, a `~/...` path, or an absolute file path.

## Platform Backends

- **Windows**: `System.Media.SoundPlayer` for `.wav`, WPF `MediaPlayer` for other formats; WinRT `ToastNotificationManager` for desktop notifications.
- **macOS**: `afplay` for audio; `osascript` for desktop notifications.
- **Linux**: probes `paplay`, `pw-play`, `aplay`, `ffplay` for audio; `notify-send` for desktop notifications.

## Development & Tests

```bash
# Run unit & subprocess integration tests
node --test scripts/hook.test.mjs

# Re-generate bundled WAV chimes
node scripts/generate-sounds.mjs
```

## License

Licensed under the [MIT License](../../LICENSE).
