<div align="center">
  <img src="assets/logo.svg" alt="AGYTaskChime Logo" width="88" height="88" />
  <h1>AGYTaskChime</h1>
  <p>面向 Google Antigravity 的零上下文占用、跨平台任务提示音插件（<code>task-chime</code>）</p>
  <p><strong>简体中文</strong> | <a href="./README_EN.md">English</a> · <a href="./LICENSE">MIT License</a></p>
</div>

---

在跑长任务或切到别的窗口忙别的事时，Antigravity 对话何时完成、何时出错中断、或者何时停下来向你提问，往往需要时不时切回去看一眼。

**`task-chime`** 基于 Antigravity 原生生命周期 Hook（`hooks.json`）工作，在后台异步播放提示音——不注入任何 Skill、Rule 或 MCP Server，**不消耗任何对话上下文 Token**。

## 核心特性

- **零上下文开销**：仅使用 `plugin.json` + `hooks.json`，不在会话中注入系统提示词、规则或工具定义。
- **三态声音区分**（内置 44.1kHz 16-bit PCM WAV 提示音，也支持自定义本地音频）：
  - `complete`：任务正常结束 — 暖色上升三音（`C5 -> E5 -> G5`，`complete.wav`）
  - `question`：Agent 提问等待输入 — 轻柔双音提示（`D5 -> A5`，`question.wav`）
  - `error`：报错或达到步数/Token 上限 — 柔和下降提示（`E4 -> C4`，`error.wav`）
- **智能防打扰**：
  - **最短耗时阈值**（默认 `10` 秒）：过滤几秒内就回复完的简短问答。
  - **后台任务感知**（默认 `requireFullyIdle: true`）：当对话只是启动了后台进程或子 Agent 等待回调（`fullyIdle = false`）时不误报；但异常/超限停止不受此限制。
  - **提问后重置计时**：用户回答 `ask_question` 后自动重置本轮起始时间，避免人工思考时间拉高后续阶段耗时。
  - **单对话静音 & 冷却防抖**：支持按对话屏蔽提醒，并内置 `1500 ms` 冷却窗口防重复连响。
- **低延迟与稳定播音**：`PreInvocation` 仅在 `invocationNum === 0` 记录时间戳（后续轮次零磁盘 I/O 直接放行）；触发提醒的 `Stop` / `ask_question` Hook 会在返回前完成短提示音播放（避免 Windows Hook 执行器退出时提前清理子进程树导致无声），并将最近一次播音诊断结果记录在 `state.json` 中。
- **跨平台零第三方依赖**：纯 Node.js（ESM）编写，支持 Windows、macOS、Linux，无需 `npm install`。
- **可选桌面弹窗**：默认仅播声音；可随时开启系统桌面通知，展示当前工作区名称、耗时与任务摘要。

## 触发规则一览

| 状态 | 触发 Hook 与条件 | `fullyIdle` 要求 | 耗时阈值限制 | 默认提示音 |
| :--- | :--- | :--- | :--- | :--- |
| **正常完成** (`complete`) | `Stop` 且 `terminationReason` 为 `NO_TOOL_CALL` / `TERMINAL_STEP_TYPE` / `INJECTED_RESPONSE`（或空且无错误） | 要求 `fullyIdle !== false`（可配置关闭） | 默认 `>= 10s` | `complete.wav` |
| **异常 / 超限** (`error`) | `Stop` 且为 `ERROR` / `MAX_INVOCATIONS` / `MAX_FORCED_INVOCATIONS` / `MAX_TOKEN_BUDGET_EXCEEDED` / `TERMINAL_CUSTOM_HOOK` 或含 `error` 信息 | **不限制**（即使有后台任务也提示） | 默认 `>= 10s`（可通过 `bypassDurationForEvents` 跳过） | `error.wav` |
| **等待输入** (`question`) | `PreToolUse` 匹配工具 `ask_question` | — | 默认 `>= 10s`（提问后 `PostToolUse` 重置计时） | `question.wav` |
| **手动取消** | `Stop` 且 `terminationReason` 为 `USER_CANCELED` | — | — | **永不触发** |

## 快速安装

### 前置条件

- 已安装 [Antigravity](https://antigravity.google/)
- 已安装 **Node.js**（建议 v18+，Windows/macOS/Linux 命令行可直接调用 `node`）

### 安装步骤

#### 方式一：脚本安装（推荐，仅复制运行时文件）

```bash
git clone https://github.com/UnC1ear/AGYTaskChime.git
cd AGYTaskChime

# 仅复制运行时文件到全局插件目录 ~/.gemini/config/plugins/task-chime（推荐）
node tools/install.mjs --copy
```

> **Windows 注意事项**：实测 Antigravity 在 Windows 下扫描 `~/.gemini/config/plugins/` 时会跳过目录 Junction（软链接），因此 Windows 请使用 `--copy`（默认模式）；macOS / Linux 开发者如需修改代码即时生效，可使用 `node tools/install.mjs --link`。

#### 方式二：直接克隆到插件目录（可随时 `git pull` 更新）

因为仓库根目录本身就是完整的 Antigravity 插件包，你也可以直接将其克隆到全局插件目录：

```bash
# macOS / Linux
git clone https://github.com/UnC1ear/AGYTaskChime.git ~/.gemini/config/plugins/task-chime
```

```powershell
# Windows PowerShell
git clone https://github.com/UnC1ear/AGYTaskChime.git "$env:USERPROFILE\.gemini\config\plugins\task-chime"
```

### 验证与卸载

```bash
# 查看插件状态、配置文件路径与音频解析结果
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs status

# 试听提示音
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs test complete

# 卸载插件（会保留 ~/.gemini/antigravity/plugin_data/task-chime 下的个人配置）
node tools/install.mjs --uninstall
```

> 也可以直接在 Antigravity 的 **Customizations / Plugins** 页面开关或管理 `task-chime`。

## 日常管理 CLI（`ctl.mjs`）

插件通过内置 CLI 脚本 `scripts/ctl.mjs` 管理，支持查看最近对话、按编号静音、修改阈值、开关通知和替换音频。

**Windows PowerShell：**

```powershell
$ctl = "$env:USERPROFILE\.gemini\config\plugins\task-chime\scripts\ctl.mjs"

node $ctl status                        # 查看当前配置与音频文件状态
node $ctl test complete                 # 试听完成提示音（可选 error / question）
node $ctl test question --toast         # 试听提示音并测试系统桌面通知
node $ctl recent                        # 查看最近 20 个触发过 Hook 的对话（含序号）
node $ctl mute 1                        # 按 recent 序号静音指定对话（也可传完整 UUID）
node $ctl unmute 1                      # 取消静音（或用 --all 清空全部静音）
node $ctl muted                         # 列出已静音的对话 ID
node $ctl set enabled on                # 总开关（on / off）
node $ctl set threshold 5               # 将最短耗时阈值改为 5 秒（设 0 则每次都响）
node $ctl set toast on                  # 开启系统桌面通知（off 关闭）
node $ctl set fully-idle on             # 正常完成是否要求后台任务全部结束（on / off）
node $ctl set event question off        # 单独关闭或开启某类事件（complete / error / question）
node $ctl set sound complete "C:\Windows\Media\notify.wav"  # 替换为自定义音频
node $ctl set sound complete default    # 恢复内置默认音频（设为 off 可静音该事件）
node $ctl reset                         # 重置为默认配置
```

**macOS / Linux：**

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

## 配置文件说明

持久化数据存储在 `PLUGIN_DATA` 环境变量指定目录；未设置时默认位于：

- Windows：`%USERPROFILE%\.gemini\antigravity\plugin_data\task-chime\config.json`
- macOS / Linux：`~/.gemini/antigravity/plugin_data/task-chime/config.json`

运行状态（活跃轮次开始时间、冷却记录、最近 20 个对话摘要）保存在同目录下的 `state.json`。

默认 `config.json` 结构与字段说明：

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

| 字段 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | 全局总开关 |
| `minDurationSeconds` | `number` | `10` | 触发提醒的最短本轮耗时（秒），`0` 表示不限制 |
| `requireFullyIdle` | `boolean` | `true` | 正常完成时是否要求 `fullyIdle !== false` |
| `desktopNotification` | `boolean` | `false` | 是否同时弹出系统桌面通知 |
| `cooldownMs` | `number` | `1500` | 同一对话两次提醒之间的最小冷却间隔（毫秒） |
| `events` | `object` | 全 `true` | 分别开关 `complete`、`error`、`question` |
| `bypassDurationForEvents` | `string[]` | `[]` | 跳过耗时阈值的事件列表，例如 `["error", "question"]` |
| `sounds` | `object` | 全 `"default"` | 各事件音频：`"default"`（内置）、`"off"`/`"none"`（静音）、相对插件路径、`~/` 路径或绝对路径 |
| `mutedConversations` | `string[]` | `[]` | 已静音的 `conversationId` 列表 |

## 工作原理

```mermaid
flowchart LR
    A["PreInvocation (invocationNum = 0)"] -->|记录 startedAt| S["state.json"]
    B["PreToolUse (ask_question)"] -->|耗时 >= 阈值| Q["播放 question.wav"]
    C["PostToolUse (ask_question)"] -->|重置 startedAt| S
    D["Stop"] -->|分类 reason + 检查 fullyIdle/阈值/静音| E{"满足条件?"}
    E -->|是| P["播放 complete / error + 可选弹窗"]
    E -->|否 / USER_CANCELED| X["静默放行"]
```

### 跨平台播放与通知实现

| 平台 | `.wav` 播放 | 其他音频格式（`.mp3` / `.m4a` 等） | 系统桌面通知 |
| :--- | :--- | :--- | :--- |
| **Windows** | `powershell.exe` + `System.Media.SoundPlayer` | `powershell.exe` + WPF `MediaPlayer` | WinRT `ToastNotificationManager` |
| **macOS** | `afplay` | `afplay` | `osascript` (`display notification`) |
| **Linux** | 依次探测 `paplay` / `pw-play` / `aplay` / `ffplay` | 依次探测 `paplay` / `pw-play` / `ffplay` | `notify-send` |

## 仓库结构与开发

```text
AGYTaskChime/
├── LICENSE
├── README.md                        # 中文说明文档
├── README_EN.md                     # 英文说明文档
├── plugin.json                      # Antigravity 插件清单
├── hooks.json                       # 生命周期 Hook 定义
├── assets/
│   ├── logo.svg                     # 插件图标
│   └── sounds/                      # 内置 WAV 提示音
│       ├── complete.wav
│       ├── error.wav
│       └── question.wav
├── scripts/                         # 运行时插件脚本
│   ├── hook.mjs                     # Hook 统一入口（读取 stdin，输出严格 protojson）
│   ├── ctl.mjs                      # 用户配置与静音管理 CLI
│   └── lib/
│       ├── audio.mjs                # 跨平台音频播放与结果诊断
│       ├── config.mjs               # 配置读写、默认值合并与音频路径解析
│       ├── logic.mjs                # 纯函数事件分类与过滤逻辑
│       ├── notify.mjs               # 跨平台桌面通知
│       ├── paths.mjs                # PLUGIN_ROOT / PLUGIN_DATA 路径解析
│       └── state.mjs                # 计时状态、最近对话历史与 7 天自动清理
├── tests/
│   └── hook.test.mjs                # 单元测试与子进程端到端测试
└── tools/
    ├── install.mjs                  # 全局安装 / 链接 / 卸载脚本
    └── generate-sounds.mjs          # 纯 Node.js 合成内置 WAV 音频
```

运行测试与重新生成内置音频：

```bash
# 运行全部单元测试与 Hook 子进程集成测试
node --test tests/hook.test.mjs

# 重新合成内置三套 WAV 提示音
node tools/generate-sounds.mjs
```

## 常见问题

**1. 为什么有些回复结束没有响？**
默认 `minDurationSeconds` 为 `10` 秒，快问快答会被过滤；另外若你在多轮对话中设置了后台守护任务且 `fullyIdle` 为 `false`，正常完成不会提前响铃。可以通过 `ctl.mjs set threshold 0` 或 `ctl.mjs set fully-idle off` 调整。

**2. 如何让报错和提问无论耗时多短都立刻提醒？**
编辑 `config.json`，将 `bypassDurationForEvents` 设为 `["error", "question"]` 即可。

**3. 为什么 Windows 上 `--link` 后 Antigravity 插件列表里看不到？**
Antigravity 在 Windows 下的插件扫描器不会遍历目录 Junction，请使用 `node tools/install.mjs --copy` 安装。

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
