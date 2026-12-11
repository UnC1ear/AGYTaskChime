# Task Chime (`task-chime`)

零上下文占用、跨平台、零第三方依赖的 Antigravity 任务提示音插件。

当对话完成长任务、因异常或超限停止、或暂停向你提问等待输入时，自动播放对应提示音。

## 特性

- **零上下文开销**：不包含 Skill、Rule 或 MCP Server，仅使用 Antigravity 原生生命周期 Hook，不会占用对话 Token。
- **三种状态区分**：
  - `complete`：任务正常结束（`Stop` 且 `fullyIdle = true`），暖色上升三音提示（`assets/sounds/complete.wav`）。
  - `error`：报错或达到步数/Token 上限（`ERROR` / `MAX_INVOCATIONS` 等，不受 `fullyIdle` 限制），柔和下降提示音（`assets/sounds/error.wav`）。
  - `question`：Agent 调用 `ask_question` 等待你确认或选择，双音询问提示（`assets/sounds/question.wav`）。
  - **自动排除**：用户手动取消（`USER_CANCELED`）和短问答（默认耗时 `< 10s`）不会响铃。
- **后台非阻塞播放**：Hook 进程分离启动播放器并立即返回合法 JSON，不卡住对话循环。
- **按对话静音 & 可选桌面通知**：支持静音特定对话，也可按需开启系统桌面弹窗（默认关闭）。
- **跨平台**：支持 Windows、macOS、Linux（仅依赖 Node.js）。

## 目录结构

```text
plugins/task-chime/
├── plugin.json
├── hooks.json
├── README.md
├── assets/
│   ├── logo.svg
│   └── sounds/
│       ├── complete.wav
│       ├── error.wav
│       └── question.wav
└── scripts/
    ├── hook.mjs
    ├── ctl.mjs
    ├── generate-sounds.mjs
    ├── hook.test.mjs
    └── lib/
        ├── audio.mjs
        ├── config.mjs
        ├── logic.mjs
        ├── notify.mjs
        ├── paths.mjs
        └── state.mjs
```

## 常用 CLI 命令

在插件根目录（例如 `~/.gemini/config/plugins/task-chime`）下运行：

```bash
# 查看当前配置、数据路径和音频解析结果
node scripts/ctl.mjs status

# 试听提示音（complete / error / question），加 --toast 可同时测试系统通知
node scripts/ctl.mjs test complete
node scripts/ctl.mjs test error
node scripts/ctl.mjs test question --toast

# 查看最近触发过的对话列表（带序号）
node scripts/ctl.mjs recent

# 按序号或 conversationId 静音 / 取消静音
node scripts/ctl.mjs mute 1
node scripts/ctl.mjs unmute 1
node scripts/ctl.mjs unmute --all

# 调整最短耗时阈值（秒）
node scripts/ctl.mjs set threshold 5

# 开启或关闭系统桌面通知
node scripts/ctl.mjs set toast on

# 替换自定义提示音（支持 wav/mp3 等，或设为 default / off）
node scripts/ctl.mjs set sound complete "C:/Windows/Media/notify.wav"
node scripts/ctl.mjs set sound complete default
node scripts/ctl.mjs set sound question off

# 恢复默认配置
node scripts/ctl.mjs reset
```

## 配置文件说明

配置文件位于 `PLUGIN_DATA/config.json`（未设置 `PLUGIN_DATA` 时默认位于 `~/.gemini/config/plugin-data/task-chime/config.json`）：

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
