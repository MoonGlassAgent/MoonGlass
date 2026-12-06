# MoonGlass v1.3.0 发布说明

MoonGlass v1.3.0 新增本地 MCP 状态与问答网关，并修复 Review → Update 闭环在实际项目中的漏触发与假收敛问题。

## 下载与安装

- **安装包（推荐）**：`MoonGlass-1.3.0-Windows-x64-Setup-v1.3.0-20261206.exe`，双击安装，可自定义安装目录，含卸载程序。
- **绿色版**：`MoonGlass-1.3.0-Windows-x64-Green-v1.3.0-20261129.zip`，完整解压后运行 `MoonGlass.exe`，数据保存在程序旁的 `userdata` 目录，适合免安装与移动使用。

两者功能一致；文件完整性可通过仓库根目录 [SHA256SUMS.txt](./SHA256SUMS.txt) 校验。

## 相比 v1.2.4 的更新概览

- **新增：本地 MCP 状态与问答网关**。外部工具（如 Claude Code、Codex 等支持 MCP 的 Agent）可通过 `MoonGlass.exe --mcp-stdio` 只读查询项目状态、流程看板、待人处理事项与增量事件，并进行多轮只读问答。
- **修复：Review → Update 闭环漏触发与假收敛**。ARCH/RTL 主会话 settle 后增加确定性 Review 触发兜底；手动 Review 请求补记产物指纹；发现清单不可读时不再按 0 条发现假收敛。
- **公开源码范围不变**：仍仅包含 `src/renderer`、`src/shared` 与公开文档，不含 Agent、EDA、解析与验证执行实现。

## 相关设计文档与研究论文（本轮重点公开）

- [设计评审左移：ARCH/RTL 出口 Review 与微架构分级门禁](./docs/DESIGN-REVIEW-LEFT-SHIFT-ZH-CN.md)
- [流程看板与 Review-Update 闭环](./docs/BOARD-AND-REVIEW-CLOSED-LOOP-ZH-CN.md)
- [决策语言人性化：决策卡 UI 改版指导](./docs/DECISION-LANGUAGE-UI-GUIDANCE-ZH-CN.md)
- [AI 芯片验证膨胀与不收敛调研报告](./docs/AI芯片验证膨胀与不收敛调研报告.md)
- [MoonGlass 实际项目验证膨胀证据审查（2026-10-05）](./docs/MoonGlass实际项目验证膨胀证据审查-2026-10-05.md)
- [Agent 是 Agent，不是 Engineer：能力边界与人机分工分析](./docs/Agent是Agent不是Engineer-能力边界与人机分工分析-ZH-CN.html)

## MCP 第一阶段

### 启动方式

MCP 以独立无窗口进程运行，不占用桌面模式的 stdin/stdout：

```text
MoonGlass.exe --mcp-stdio
```

桌面应用日志全部写入 stderr，stdout 只承载 MCP JSON-RPC 消息。

### 状态查询

提供以下 MCP 工具：

- `list_projects`
- `get_project_status`
- `get_board_model`
- `list_pending_actions`
- `get_changes_since`
- `ask_moonglass`
- `close_moonglass_conversation`

状态数据全部来自现有项目账本，包括项目阶段、流程看板、会话活动、待人处理事项和验证工作台。

### 资源

```text
moonglass://projects
moonglass://events
moonglass://projects/{projectId}/status
moonglass://projects/{projectId}/board
moonglass://projects/{projectId}/pending-actions
```

### 增量事件

新增持久化事件账本 `userData/moonglass/mcp-events.jsonl`：

- 单调递增 `sequence`；
- 断线后可通过 `get_changes_since` 续传；
- 8KB 单行上限与安全截断；
- 当前轮询记录项目阶段和待人处理变化。

### 只读多轮问答

`ask_moonglass` 支持：

- 全局项目问答；
- 指定项目问答；
- `conversationId` 多轮续接；
- 每轮重新附最新结构化状态。

问答使用独立 `mcp-qa-<uuid>` 会话，不注入 UI 主会话；Pi 以 `--no-tools` 技术禁用所有工具，只读回答，不执行仿真、综合、文件修改或审批。

## Review → Update 修复

- ARCH/RTL 主会话 settle 后增加确定性 Review 触发兜底，不再只依赖模型主动调用工具。
- 自动恢复未消费的 Review 请求。
- 手动 Review 请求补记产物指纹；产物变化后自动追加复审。
- Review → Update 改为由全部 pending（major + minor）驱动。
- 发现清单兼容中英文四字段。
- 清单缺失或不可读时返回 `findings-unreadable`，不再按 0 假收敛。

## 验证

- `pnpm test`：61 个核心脚本全部通过。
- `pnpm typecheck`：通过。
- `pnpm build`：通过。
- 真实 Electron `--mcp-stdio` 进程验证：initialize、项目/态势/看板/待办/事件/资源读取、无模型时问答错误语义全部通过。
- 问答使用假 Pi 桩验证 `--no-tools`、多轮复用和会话清理。

## 当前边界

- 暂未提供 Streamable HTTP 传输。
- 暂未实现 MCP 资源订阅通知和 Webhook 广播。
- MCP 问答默认只读，不提供批准、重跑、停止和文件修改操作。
