# MoonGlass v1.5.0 发布说明

MoonGlass v1.5.0 是基于 MoonGlass 2.0 架构全面演进的重要里程碑版本，完成工作台主壳与开放插件平台（Stages 1–6）全量落地，并集成多顶层验证 DUT、IP 融合快速设计工作流、通用子 Agent 体系、3D 桌宠、变更事务、License 授权与全链路中英文双语国际化能力。

## 主要更新

### 1. MoonGlass 2.0 工作台主壳与交互体验重构

- **全新工作台主壳（`WorkbenchShell`）**：采用对话优先的现代工作台布局，整合左侧项目/会话导航栏（支持项目悬停删除入口）、对话主舞台（`ConversationStage`）、顶部状态与阶段切换弹窗（`PhaseSwitcherPopover`）、右上角三点菜单插件收纳，以及底部输入区常显会话上下文占用指示。
- **Agent-Driven UI 与双向实体联动**：新增 `mg://` 实体 URI 协议与 `ui.present` 展示机制，支持命令面板（`CommandPalette`）、注意力中心与跨面板双向实体跳转，同时防止禁用插件误弹窗与跨项目抢焦。
- **变更事务、License 与 3D 桌宠**：内置变更事务栏（`ChangeTransactionBar`）、产物漂移确认弹窗（`ArtifactDriftModal`）、License 授权校验核心、Mermaid 图表渲染增强及全新 3D 桌宠状态联动（`PetWindowService` / `petStore`）。

### 2. 开放插件平台与 WorkflowPack 工作流插件化（Stages 1–6）

- **核心能力全面插件化**：完成插件契约、布局状态机与插件配置服务，将 6 大项目能力（流程看板、验证运行、验证态势、Design Browser 等）与 4 大全局资产全面内置插件化。
- **外部开放插件平台**：支持外部插件通过 MCP + Skills + Sandboxed UI 扩展 MoonGlass 工作台能力，并配套提供[《MoonGlass 插件开发手册》](./docs/MOONGLASS-PLUGIN-DEVELOPER-GUIDE-ZH-CN.md)与 2.0 E2E 回归套件（`scripts/v2-workbench-e2e.mjs`）。
- **WorkflowPack 工作流插件化与快速设计模式**：支持按工作流包编排阶段流转（含标准六阶段与 IP 融合快速设计跳步流转），并支持一键升格为正式签核交付模式（保留已有产物并生成签核差距审计报告）。

### 3. 通用子 Agent 体系、多顶层验证 DUT 与 EDA 能力增强

- **通用子 Agent 运行时**：新增主进程 `SubagentService`、Pi 桥接子 Agent 调度升级（`moonglass-subagent.ts`）以及 `scout` / `worker` / `reviewer` 角色定义模板，强化并行探索、实现与审查分工。
- **多顶层验证 DUT 与 EDA 管线增强**：完善多顶层 DUT 在验证计划、覆盖率配置（`config_coverage.py`）、验证态势与 EDA 工具链（`slang`、`lint`、`dead-logic`、`synthesis`、验证情报引擎）中的全链路支持。

### 4. 全链路中英文双语国际化与 DSH 插件同步

- **全端 i18n 体系**：新增主进程纯 TypeScript 国际化工具（`src/main/i18n.ts` 的 `mt()` / `mtTemplate()`）与共享门禁标签（`src/shared/gate-labels.ts`），完善渲染进程多命名空间中英文文案与跨窗口语言广播，遵循半导体行业标准缩写与术语惯例。
- **DeepSeek Harness 插件同步**：`packages/dsh-moonglass-plugin` 同步对接新版工作台能力与 `ctx.locale` 双向语言同步。

## 验证情况

本版本发布前在工作区实测通过：

- `node scripts/version-consistency-check.mjs`：通过（`1.5.0`）。
- `pnpm typecheck` 与 `pnpm typecheck:root`：全部 7 个 workspace 子包及根工程 TypeScript 类型检查通过。
- `pnpm build`：7 份阶段提示词同步、6 个自包含 `pi-bridge` bundle 及 `main` / `preload` / `renderer` 生产构建通过。
- 静态架构与规则检查：`check-architecture-rules.mjs`、`check-skills.mjs`（4 个内置 Skill）与 `check-prompt-budget.mjs`（全部 6 阶段提示词与工具 Schema 预算）全部通过。
- `pnpm test:unit`：27 个纯 Node 单元测试文件（158 项测试）全部通过（另 2 个依赖 `better-sqlite3` 的文件当前环境为 Electron ABI 145，未切换为 Node ABI 137 运行）。

## 授权说明

MoonGlass 为 Source Available 软件，授权条款以仓库根目录许可证文件为准。作者、商务合作、技术支持与产品建议：`haofeng.iee@gmail.com`。
