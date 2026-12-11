# AntigravityPlugin

Personal collection of Antigravity plugins.

## Plugins

| Plugin | Path | Description |
| --- | --- | --- |
| `task-chime` | [`plugins/task-chime`](./plugins/task-chime/README.md) | Zero-context-overhead notification chimes when a conversation completes a task, hits an error/limit, or asks a question. |

## Install / Link Globally

```bash
# Link into ~/.gemini/config/plugins/task-chime (changes in this repo take effect immediately)
node scripts/install.mjs task-chime --link

# Or copy files cleanly into ~/.gemini/config/plugins/task-chime
node scripts/install.mjs task-chime --copy

# Uninstall
node scripts/install.mjs task-chime --uninstall
```
