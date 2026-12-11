# Contributing to AGYTaskChime

Thank you for helping improve `AGYTaskChime` (`task-chime`)!

## Core Principles

1. **Zero Context Overhead**: Never add `SKILL.md`, `AGENTS.md`, `agents/`, or `mcp_config.json` to the runtime plugin bundle unless explicitly intended for a separate project.
2. **Zero External Dependencies**: Keep runtime scripts (`scripts/`) and tools (`tools/`) pure Node.js (ESM, Node >= 18) with no `npm install` required.
3. **Fail-Open Hook Contract**: `scripts/hook.mjs` must always emit valid JSON on `stdout` and never block Antigravity conversations or tool calls on audio/filesystem errors.

## Local Development

```bash
# Run the full test suite
npm test

# Run environment diagnostics
npm run doctor

# Re-generate all bundled WAV chimes after editing tools/generate-sounds.mjs
npm run generate-sounds
```

## Pull Request Checklist

- All tests in `tests/*.test.mjs` pass (`npm test`).
- Changes that alter runtime files are covered by unit or subprocess integration tests.
- If user-facing behavior or CLI flags change, update both `README.md` and `README_ZH.md`.
- Keep `tools/install.mjs` `RUNTIME_ENTRIES` free of test, docs, or CI-only files.
