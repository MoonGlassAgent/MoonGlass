# MoonGlass v1.3.4 发布说明

MoonGlass v1.3.4 补齐子系统 PPA、复用 Lint 与写守卫能力，并随包提供全新的 **Win64 使用手册（HTML）**，覆盖项目、工作区、子模块、验证运行、验证态势、设计浏览、看板、IP 库、设置等真实界面截图与操作指引。

## 相比 v1.3.3 的更新概览

- **子系统能力**：新增 `subsystem-ppa`、`subsystem-reuse-lint`、`subsystem-write-guard` 三个桥接模块，doc-repository 技能补充模块 UT 模板。
- **使用手册**：新增 `docs/MoonGlass-Win64-使用手册.html`（含 v133 系列真实界面截图），同时作为 Release 独立附件提供，便于下载查阅。
- **配套更新**：RTL 文件收集、提示词模板、验证智能引擎与 PhaseEngine 配套修正。
- **既有特性**：v1.3.x 的会话预热、事件驱动刷新、主进程异步 I/O、流式渲染合批、pi-bridge 预编译、`PiSessionManager` 与高危 IPC 校验全部保留。

## 下载与安装

- **安装包（推荐）**：`MoonGlass-1.3.4-Windows-x64-Setup-v1.3.4-20261223.exe`，双击安装，可自定义安装目录，含卸载程序。
- **绿色版**：`MoonGlass-1.3.4-Windows-x64-Green-v1.3.4-20261223.zip`，完整解压后运行 `MoonGlass.exe`，数据保存在程序旁的 `userdata` 目录。
- **使用手册**：`MoonGlass-Win64-使用手册.html`，随 Release 单独提供，浏览器打开即可阅读。

文件完整性可通过仓库根目录 [SHA256SUMS.txt](./SHA256SUMS.txt) 校验。

## 公开源码范围

公开源码范围不变：仍仅包含 `src/renderer`、`src/shared` 与公开文档，不含 Agent、EDA、解析与验证执行实现。Release 二进制包含未公开模块，公开源码与二进制并非一一对应的可复现构建关系。
