<div align="center">
  <img src="assets/logo.svg" alt="AGYTaskChime Logo" width="88" height="88" />
  <h1>AGYTaskChime</h1>
  <p>面向 Google Antigravity 的零上下文占用、跨平台任务提示音与桌面通知插件（<code>task-chime</code>）</p>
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
    <a href="./README.md">English</a> | <strong>简体中文</strong> ·
    <a href="https://unc1ear.github.io/AGYTaskChime/">🔊 在线试听音效</a>
  </p>
</div>

---

> [!WARNING]
> **已弃用（Deprecated）：** Google Antigravity 官方现已内置任务提示音，因此 **`AGYTaskChime`（`task-chime`）已停止维护并标记为弃用**。
>
> 建议直接使用 Antigravity 官方内置提示音，并停用或卸载 `task-chime` 以避免重复响铃。
>
> 本仓库仍保留作为零上下文 `hooks.json` 插件实现参考——如果你明确需要自定义本地音频、内置合成主题、`minDurationSeconds` / `fullyIdle` 过滤或单对话静音，仍可按需使用。
>
> **停用 / 卸载方式：**
> - **界面操作**：在 Antigravity 的 **Customizations / Plugins** 页面中停用或卸载 `task-chime`。
> - **命令行卸载**：运行 `node tools/install.mjs --uninstall`（或直接删除 `~/.gemini/config/plugins/task-chime`；Windows 为 `%USERPROFILE%\.gemini\config\plugins\task-chime`）。
> - **可选清理配置**：删除 `~/.gemini/antigravity/plugin_data/task-chime`（Windows 为 `%USERPROFILE%\.gemini\antigravity\plugin_data\task-chime`）。

跑长任务或切到其他窗口处理事情时，很容易错过 Antigravity 对话何时完成、何时因报错中断，或者何时停下来向你提问。

**`AGYTaskChime`** 是 Antigravity 插件 **`task-chime`**（安装目录为 `~/.gemini/config/plugins/task-chime`）的源码仓库。它通过 Antigravity 原生生命周期 Hook（`hooks.json`）触发提示音，不加载任何 Skill、Rule 或 MCP Server，**不占用对话上下文 Token**。

> 🎧 **先听后装：** 前往 [在线试听页面](https://unc1ear.github.io/AGYTaskChime/) 现场试听全部 4 套内置音效主题。

## 核心特性

- **零上下文占用**：仅包含 `plugin.json` 与 `hooks.json`，不向会话注入系统提示词、规则或工具定义。
- **4 套合成音效主题（共 12 个内置 WAV）**：内置 `default`、`minimal`、`zen`、`retro` 四套 44.1 kHz 16-bit PCM WAV 提示音，也支持替换为自定义本地音频：
  - `complete`：任务正常完成（`complete.wav`）
  - `question`：等待用户输入（`question.wav`）
  - `error`：异常或达到上限（`error.wav`）
- **智能防打扰**：默认 `10` 秒最短耗时阈值过滤简短问答；默认 `requireFullyIdle: true` 在后台任务或子 Agent 仍在运行时暂不误报；用户回答 `ask_question` 后重置计时；支持单对话静音与 `1500 ms` 冷却窗口。
- **声音与桌面弹窗并发触发**：默认仅播放声音；开启 `desktopNotification` 后，音频播放与系统原生桌面弹窗并发拉起，无串行等待延迟，显示工作区名称、本轮耗时与任务摘要。
- **跨平台零依赖**：纯 Node.js（ESM）编写，支持 Windows、macOS、Linux，无需 `npm install`。

<p align="center"><img src="docs/toast-preview.png" alt="Antigravity Task Chime Windows Toast Notification" width="380" /></p>

## 快速安装

### 前置条件

- 已安装 [Antigravity](https://antigravity.google/)
- 已安装 **Node.js**（建议 v18+，确保命令行可直接运行 `node`）

### 安装方式

#### 方式一：一行命令自动安装（推荐）

```powershell
# Windows PowerShell
irm https://raw.githubusercontent.com/UnC1ear/AGYTaskChime/main/tools/install.ps1 | iex
```

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/UnC1ear/AGYTaskChime/main/tools/install.sh | sh
```

#### 方式二：下载 Release 压缩包（无需 Git）

1. 前往 [GitHub Releases](https://github.com/UnC1ear/AGYTaskChime/releases/latest) 下载最新的 `task-chime-v*.zip`。
2. 将压缩包内的 `task-chime/` 目录直接解压到全局插件目录：
   - **Windows**：`%USERPROFILE%\.gemini\config\plugins\task-chime`
   - **macOS / Linux**：`~/.gemini/config/plugins/task-chime`

#### 方式三：克隆后通过安装脚本安装（仅复制运行时文件）

```bash
git clone https://github.com/UnC1ear/AGYTaskChime.git
cd AGYTaskChime
node tools/install.mjs --copy
```

> **Windows 注意事项**：Antigravity 在 Windows 下的插件扫描器会跳过目录 Junction（软链接），请使用 `--copy`（默认模式）。macOS / Linux 开发者若希望修改仓库代码后即时生效，可使用 `node tools/install.mjs --link`。

#### 方式四：直接克隆到插件目录（便于 `git pull` 更新）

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
# 一键体检：检查 Node 版本、配置清单、音频文件与本机音频/弹窗后端
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs doctor

# 连续试听当前主题的全部 3 种提示音
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs test all

# 查看插件状态、配置路径、音频解析结果与最近播音诊断
node ~/.gemini/config/plugins/task-chime/scripts/ctl.mjs status

# 卸载插件（会保留 ~/.gemini/antigravity/plugin_data/task-chime 下的个人配置）
node tools/install.mjs --uninstall
```

> 安装后也可以直接在 Antigravity 的 **Customizations / Plugins** 页面启停或管理 `task-chime`。

## 触发规则

| 状态 | 触发 Hook 与条件 | `fullyIdle` 要求 | 耗时阈值 | 默认提示音 |
| :--- | :--- | :--- | :--- | :--- |
| **正常完成** (`complete`) | `Stop` 且 `terminationReason` 为 `NO_TOOL_CALL` / `TERMINAL_STEP_TYPE` / `INJECTED_RESPONSE`（或为空且无 `error`） | 要求 `fullyIdle !== false`（可关闭） | `>= minDurationSeconds`（默认 `10s`） | `complete.wav` |
| **异常 / 超限** (`error`) | `Stop` 且为 `ERROR` / `MAX_INVOCATIONS` / `MAX_FORCED_INVOCATIONS` / `MAX_TOKEN_BUDGET_EXCEEDED` / `TERMINAL_CUSTOM_HOOK`，或含非空 `error` | **不限制**（有后台任务也提醒） | `>= minDurationSeconds`（可通过 `bypassDurationForEvents` 跳过） | `error.wav` |
| **等待输入** (`question`) | `PreToolUse` 匹配 `ask_question` | — | `>= minDurationSeconds`（`PostToolUse` 会重置本轮计时） | `question.wav` |
| **手动取消** | `Stop` 且 `terminationReason` 为 `USER_CANCELED` | — | — | **永不触发** |

## CLI 管理（`scripts/ctl.mjs`）

可先将 CLI 路径设为变量以便日常调用（在克隆仓库内也可运行 `npm link` 直接使用 `task-chime` 命令）：

```powershell
# Windows PowerShell
$ctl = "$env:USERPROFILE\.gemini\config\plugins\task-chime\scripts\ctl.mjs"
```

```bash
# macOS / Linux
CTL="$HOME/.gemini/config/plugins/task-chime/scripts/ctl.mjs"
```

### 命令一览

| 命令 | 说明 |
| :--- | :--- |
| `status` | 查看当前配置、数据目录、音频解析路径与最近一次播音诊断 |
| `doctor` | 检查 Node 版本、清单合法性、Windows Junction 警告、音频解析与系统后端 |
| `test [complete\|error\|question\|all] [--toast]` | 同步试听指定或全部提示音（默认 `complete`），加 `--toast` 可同时测试桌面通知 |
| `recent` | 列出最近 20 个触发过 Hook 的对话（含序号、工作区与摘要） |
| `mute <index\|conversationId>` | 按 `recent` 序号或完整对话 ID 静音 |
| `unmute <index\|conversationId\|--all>` | 取消指定对话静音，或用 `--all` 清空全部静音 |
| `muted` | 列出所有已静音的对话 ID |
| `set enabled <on\|off>` | 全局总开关 |
| `set threshold <seconds>` | 设置最短耗时阈值（秒，设为 `0` 表示不限制） |
| `set cooldown <ms>` | 设置同一对话两次提醒的最小冷却时间（毫秒） |
| `set theme <default\|minimal\|zen\|retro>` | 切换 4 套内置合成音效主题 |
| `set toast <on\|off>` | 开关系统桌面弹窗通知 |
| `set fully-idle <on\|off>` | 设置正常完成时是否要求 `fullyIdle !== false` |
| `set bypass <complete\|error\|question> <on\|off>` | 开关某一类事件是否跳过耗时阈值（`set bypass none` 清空全部） |
| `set event <complete\|error\|question> <on\|off>` | 单独开关某一类事件提醒 |
| `set sound <complete\|error\|question> <path\|default\|off>` | 替换为自定义音频文件，或设为 `default` / `off` |
| `reset` | 将 `config.json` 重置为默认配置 |
| `help` | 显示命令行帮助信息 |

### 常用示例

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

## 配置文件（`config.json`）

持久化数据目录优先读取 `PLUGIN_DATA` 环境变量；未设置时默认位于：

- **Windows**：`%USERPROFILE%\.gemini\antigravity\plugin_data\task-chime\config.json`
- **macOS / Linux**：`~/.gemini/antigravity/plugin_data/task-chime/config.json`

运行状态保存在同目录下的 `state.json` 中，包含活跃轮次起始时间、冷却时间戳、最近 20 个对话摘要以及最近一次播音诊断（`lastPlayback`），并会自动清理超过 7 天的过期轮次和冷却记录。

默认 `config.json` 内容：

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

| 字段 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | 全局总开关 |
| `minDurationSeconds` | `number` | `10` | 触发提醒的最短本轮耗时（秒），`0` 表示不限制 |
| `requireFullyIdle` | `boolean` | `true` | 正常完成时是否要求 `fullyIdle !== false` |
| `desktopNotification` | `boolean` | `false` | 是否在播放声音的同时弹出系统桌面通知 |
| `cooldownMs` | `number` | `1500` | 同一对话两次提醒之间的最小冷却间隔（毫秒） |
| `theme` | `string` | `"default"` | 内置音效主题：`"default"`、`"minimal"`、`"zen"` 或 `"retro"` |
| `events` | `object` | 全 `true` | 分别开关 `complete`、`error`、`question` |
| `bypassDurationForEvents` | `string[]` | `[]` | 跳过耗时阈值的事件列表，例如 `["error", "question"]` |
| `sounds` | `object` | 全 `"default"` | `"default"`（跟随当前 `theme`）、`"off"`/`"none"`（静音）、相对插件路径、`~/` 路径或绝对路径 |
| `mutedConversations` | `string[]` | `[]` | 已静音的 `conversationId` 列表 |

## 工作原理与架构

```mermaid
flowchart LR
    A["PreInvocation (invocationNum = 0)"] -->|记录 startedAt| S["state.json"]
    B["PreToolUse (ask_question)"] -->|elapsed >= 阈值| Q["播放 question.wav"]
    C["PostToolUse (ask_question)"] -->|重置 startedAt| S
    D["Stop"] -->|分类 reason + 检查 fullyIdle/阈值/静音| E{"满足条件?"}
    E -->|是| P["并发播放提示音 + 可选桌面弹窗"]
    E -->|否 / USER_CANCELED| X["静默放行"]
```

### 关键设计

- **热路径零磁盘 I/O**：`PreInvocation` 在每轮首次模型调用（`invocationNum === 0`）记录时间；当 `invocationNum > 0` 时直接输出 `{}` 返回，不读写配置或状态文件。
- **Hook 退出前完成播音与弹窗**：触发提醒的 `Stop` / `ask_question` Hook 会在返回 `{"decision":"allow"}` 前完成短提示音播放（播音超时 12 秒，Hook 超时 15 秒），避免 Windows Hook 执行器退出时清理子进程树导致音频被截断。开启 `desktopNotification` 时，音频与桌面弹窗并发拉起，避免两次进程冷启动叠加延迟。
- **Fail-open 协议契约**：`scripts/hook.mjs` 始终向 `stdout` 输出合法 JSON，任何音频或状态读写异常都不会阻塞对话结束或工具调用。
- **播音诊断记录**：每次触发提醒都会将结果（时间、事件类型、音频路径、`ok`、`error`、耗时）写入 `state.json` 的 `lastPlayback`，便于通过 `ctl.mjs status` 排查问题。

### 跨平台播放与通知后端

| 平台 | `.wav` 播放 | 其他音频格式（`.mp3` / `.m4a` / `.wma` 等） | 系统桌面通知 |
| :--- | :--- | :--- | :--- |
| **Windows** | `powershell.exe` + `System.Media.SoundPlayer` | `powershell.exe` + WPF `MediaPlayer` | WinRT `ToastNotificationManager` |
| **macOS** | `afplay` | `afplay` | `osascript`（`display notification`） |
| **Linux** | 按顺序探测 `paplay` -> `pw-play` -> `aplay` -> `ffplay` | 按顺序探测 `paplay` -> `pw-play` -> `aplay`（仅 WAV/PCM）-> `ffplay` | `notify-send` |

## 仓库结构与开发

```text
AGYTaskChime/
├── LICENSE
├── package.json                     # 包元信息、npm scripts 与 CLI bin 入口
├── README.md                        # 英文主文档
├── README_ZH.md                     # 中文文档
├── CHANGELOG.md                     # 版本变更记录
├── CONTRIBUTING.md                  # 贡献指南
├── plugin.json                      # Antigravity 插件清单
├── hooks.json                       # 生命周期 Hook 定义
├── assets/
│   ├── logo.svg                     # 插件图标
│   └── sounds/                      # 内置 WAV 提示音（含 themes/ 主题目录）
├── docs/
│   ├── index.html                   # 在线试听与一键安装展示页
│   └── social-preview.svg           # GitHub 社交分享预览图
├── scripts/                         # 运行时插件脚本
│   ├── hook.mjs                     # Hook 统一入口（读取 stdin，输出严格 protojson）
│   ├── ctl.mjs                      # 用户配置、主题、自检、静音与测试 CLI
│   └── lib/
│       ├── audio.mjs                # 同步/异步跨平台音频播放与后端诊断
│       ├── config.mjs               # 配置读写、默认值合并与主题音频解析
│       ├── logic.mjs                # 纯函数事件分类与过滤逻辑
│       ├── notify.mjs               # 同步/异步跨平台桌面通知与后端诊断
│       ├── paths.mjs                # PLUGIN_ROOT / PLUGIN_DATA / 主题路径解析
│       └── state.mjs                # 计时状态、最近 20 条对话与 7 天自动清理
├── tests/                           # 单元测试与子进程端到端测试
│   ├── hook.test.mjs
│   ├── ctl.test.mjs
│   └── install.test.mjs
└── tools/
    ├── install.mjs                  # 全局安装 / 链接 / 卸载 / 发版打包脚本
    ├── install.ps1                  # Windows 一键安装脚本
    ├── install.sh                   # macOS / Linux 一键安装脚本
    └── generate-sounds.mjs          # 纯 Node.js 合成 4 套内置 WAV 主题
```

运行测试与重新生成内置音频：

```bash
# 运行完整测试套件（逻辑单测 + CLI + 安装器 + Hook 子进程集成测试）
npm test

# 重新合成全部 4 套内置 WAV 提示音
npm run generate-sounds

# 生成干净的发版目录 dist/task-chime
npm run stage-release
```

## 常见问题与排查

**1. 为什么有些回复结束后没有响？**
默认 `minDurationSeconds` 为 `10` 秒，几秒内完成的快问快答会被过滤；另外若存在仍在运行的后台任务或子 Agent（`fullyIdle === false`），正常完成也不会提前触发。可通过 `ctl.mjs set threshold 0` 或 `ctl.mjs set fully-idle off` 调整。

**2. 满足条件却听不到声音，怎么排查？**
先运行 `node <plugin_dir>/scripts/ctl.mjs doctor` 检查本机音频后端与路径解析，再运行 `node <plugin_dir>/scripts/ctl.mjs test all` 和 `ctl.mjs status` 查看 `Last playback` 诊断错误信息。

**3. 如何让报错和提问无论耗时多短都立刻提醒？**
运行 `ctl.mjs set bypass error on` 与 `ctl.mjs set bypass question on`（或在 `config.json` 中设置 `"bypassDurationForEvents": ["error", "question"]`）。

**4. 为什么 Windows 上执行 `--link` 后在插件列表里看不到？**
Antigravity 在 Windows 下的插件发现机制会跳过目录 Junction，请使用一键安装脚本 `install.ps1`、`node tools/install.mjs --copy` 或解压 Release 压缩包安装。

**5. Windows 下声音正常，为什么没有看到桌面弹窗？**
请打开 **Windows 设置 → 系统 → 通知**，确认系统通知总开关以及 **Antigravity** / **Windows PowerShell** 通知已开启，并关闭 **勿扰模式（Do Not Disturb）**。可运行 `node <plugin_dir>/scripts/ctl.mjs test complete --toast` 查看实际触发的后端（`winrt` 或 `balloon` 回退）及具体错误原因。

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
