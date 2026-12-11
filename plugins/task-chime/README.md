# Task Chime (`task-chime`)

**简体中文** | [English](./README_EN.md)

零上下文占用、跨平台、零第三方依赖的 Antigravity 任务提示音插件。

源码仓库：[UnC1ear/AGYTaskChime](https://github.com/UnC1ear/AGYTaskChime)

## 触发规则

| 状态 | 触发 Hook 与条件 | `fullyIdle` 要求 | 耗时阈值限制 | 默认提示音 |
| :--- | :--- | :--- | :--- | :--- |
| **正常完成** (`complete`) | `Stop` 且 `terminationReason` 为 `NO_TOOL_CALL` / `TERMINAL_STEP_TYPE` / `INJECTED_RESPONSE`（或空且无错误） | 要求 `fullyIdle !== false`（可配置关闭） | 默认 `>= 10s` | `assets/sounds/complete.wav` |
| **异常 / 超限** (`error`) | `Stop` 且为 `ERROR` / `MAX_INVOCATIONS` / `MAX_FORCED_INVOCATIONS` / `MAX_TOKEN_BUDGET_EXCEEDED` / `TERMINAL_CUSTOM_HOOK` 或含 `error` 信息 | 不限制 | 默认 `>= 10s`（可在 `bypassDurationForEvents` 中跳过） | `assets/sounds/error.wav` |
| **等待输入** (`question`) | `PreToolUse` 匹配 `ask_question` | — | 默认 `>= 10s`（回答后 `PostToolUse` 重置计时） | `assets/sounds/question.wav` |
| **手动取消** | `Stop` 且 `terminationReason` 为 `USER_CANCELED` | — | — | 不提示 |

- 触发提醒的 `Stop` / `ask_question` Hook 会在返回前完成短提示音播放（确保不被 Hook 子进程树清理机制截断），Hook 自身始终返回严格 JSON 不影响主流程。
- `PreInvocation` 在 `invocationNum > 0` 时直接跳过文件读写，尽量降低每轮调用开销。

## CLI 管理命令

在插件目录（全局安装路径通常为 `~/.gemini/config/plugins/task-chime`）下执行：

```bash
# 查看状态、配置路径和音频解析结果
node scripts/ctl.mjs status

# 试听提示音（complete / error / question），加 --toast 可同时测试系统弹窗
node scripts/ctl.mjs test complete
node scripts/ctl.mjs test error
node scripts/ctl.mjs test question --toast

# 查看最近对话（带序号），按序号或 conversationId 静音/取消静音
node scripts/ctl.mjs recent
node scripts/ctl.mjs mute 1
node scripts/ctl.mjs unmute 1
node scripts/ctl.mjs unmute --all
node scripts/ctl.mjs muted

# 修改参数
node scripts/ctl.mjs set enabled on               # 总开关（on / off）
node scripts/ctl.mjs set threshold 5              # 最短耗时阈值（秒）
node scripts/ctl.mjs set toast on                 # 开启/关闭桌面通知（默认 off）
node scripts/ctl.mjs set fully-idle on            # 正常完成是否要求 fullyIdle=true
node scripts/ctl.mjs set event question off       # 开关单个事件（complete / error / question）

# 替换自定义音频（支持 wav/mp3 等，或设为 default / off）
node scripts/ctl.mjs set sound complete "C:/Windows/Media/notify.wav"
node scripts/ctl.mjs set sound complete default
node scripts/ctl.mjs set sound question off

# 恢复默认配置
node scripts/ctl.mjs reset
```

## 配置文件说明

配置文件位于 `PLUGIN_DATA/config.json`（未设置 `PLUGIN_DATA` 时默认位于 `~/.gemini/antigravity/plugin_data/task-chime/config.json`），运行状态保存在同目录 `state.json`：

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

- `bypassDurationForEvents`：填入 `["error", "question"]` 可让异常或提问无视 `minDurationSeconds` 立即提示。
- `sounds.*`：支持 `"default"`、`"off"`/`"none"`、相对插件根目录路径、`~/` 开头路径或本地音频绝对路径。

## 平台后端

- **Windows**：`.wav` 使用 `System.Media.SoundPlayer`，其他格式使用 WPF `MediaPlayer`；桌面通知使用 WinRT `ToastNotificationManager`。
- **macOS**：音频使用 `afplay`，桌面通知使用 `osascript`。
- **Linux**：音频依次探测 `paplay`、`pw-play`、`aplay`、`ffplay`；桌面通知使用 `notify-send`。

## 开发与测试

```bash
# 运行单元测试与 Hook 端到端测试
node --test scripts/hook.test.mjs

# 重新生成内置 WAV 提示音
node scripts/generate-sounds.mjs
```

## 开源协议

基于 [MIT License](../../LICENSE) 开源。
