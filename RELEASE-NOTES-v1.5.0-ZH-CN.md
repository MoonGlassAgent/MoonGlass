# MoonGlass v1.5.0 发布说明

MoonGlass v1.5.0 是基于 **MoonGlass 2.0 架构**全面演进的重要里程碑版本：完成对话优先工作台主壳与开放插件平台（Stages 1–6）落地，引入 WorkflowPack 工作流插件化（含 IP 融合快速设计模式与一键升格正式签核）、通用子 Agent 体系、多顶层验证 DUT 支持、全链路中英文双语国际化与 3D 桌宠状态联动。

## 相比 v1.3.5 的更新概览

- **全新工作台主壳与交互体验**：`WorkbenchShell` 对话优先布局、左侧项目/会话导航与悬停删除、阶段切换弹窗、右上角三点菜单插件收纳、输入区常显上下文占用；支持 `mg://` 实体 URI、Agent-Driven UI（`ui.present`）与命令面板。
- **开放插件平台与 WorkflowPack**：6 大项目能力与 4 大全局资产内置插件化；外部开放插件支持 MCP + Skills + Sandboxed UI；WorkflowPack 支持按工作流包编排阶段流转（标准六阶段 / IP 融合快速设计跳步流转）及一键升格正式签核交付。
- **通用子 Agent 与多顶层验证**：新增主进程 `SubagentService` 与 `scout` / `worker` / `reviewer` 角色模板，子 Agent 默认并发 4、任务上限 6；强化多顶层验证 DUT 在验证计划、覆盖率、验证态势与 EDA 管线中的全链路支持。
- **全链路中英文国际化与 3D 桌宠**：界面、门禁检查名、主进程通知/门禁消息与 DSH 插件支持中英文切换（保留 RTL、Lint、DUT、EDA、Formal、Coverage、CDC、PPA、UT、Signoff 等标准术语）；3D 桌宠支持开关持久化与主窗口状态联动。
- **使用手册**：`MoonGlass-Win64-使用手册.html` 继续随 Release 单独提供（ASCII 资产名 `MoonGlass-Win64-UserGuide.html`）。

## 下载与安装

- **安装包（推荐）**：`MoonGlass-1.5.0-Windows-x64-Setup-v1.5.0-20261229.exe`，双击安装，可自定义安装目录，含卸载程序。
- **绿色版**：`MoonGlass-1.5.0-Windows-x64-Green-v1.5.0-20261229.zip`，完整解压后运行 `MoonGlass.exe` 或 `Start-MoonGlass.bat`，数据保存在程序旁的 `userdata` 目录。
- **使用手册**：`MoonGlass-Win64-UserGuide.html`，浏览器打开即可阅读。

文件完整性可通过仓库根目录 [SHA256SUMS.txt](./SHA256SUMS.txt) 校验。

## 公开源码范围

公开源码范围不变：仍仅包含 `src/renderer`、`src/shared` 与公开文档，不含 Agent、EDA、解析与验证执行实现。Release 二进制包含未公开模块，公开源码与二进制并非一一对应的可复现构建关系。
