# MoonGlass v1.3.5 发布说明

MoonGlass v1.3.5 以 **bugfix 与交互修正**为主：修复聊天面板、工作区、验证态势页、托管流程与样式层的若干问题，并补充 federation-step2 冒烟用例。v1.3.x 的性能与架构改进全部保留。

## 相比 v1.3.4 的更新概览

- **Bugfix**：ChatPanel 会话交互、WorkspacePage 布局与页签、VerificationPosturePage 展示与加载、chatStore/managedStore 状态处理、AppLayout 与 styles.css 样式修正。
- **测试**：新增 `federation-step2-smoke.mjs`，核心套件 79 个脚本全部通过。
- **使用手册**：`MoonGlass-Win64-使用手册.html` 继续随 Release 单独提供（ASCII 资产名 `MoonGlass-Win64-UserGuide.html`）。

## 下载与安装

- **安装包（推荐）**：`MoonGlass-1.3.5-Windows-x64-Setup-v1.3.5-20261224.exe`，双击安装，可自定义安装目录，含卸载程序。
- **绿色版**：`MoonGlass-1.3.5-Windows-x64-Green-v1.3.5-20261224.zip`，完整解压后运行 `MoonGlass.exe`，数据保存在程序旁的 `userdata` 目录。
- **使用手册**：`MoonGlass-Win64-UserGuide.html`，浏览器打开即可阅读。

文件完整性可通过仓库根目录 [SHA256SUMS.txt](./SHA256SUMS.txt) 校验。

## 公开源码范围

公开源码范围不变：仍仅包含 `src/renderer`、`src/shared` 与公开文档，不含 Agent、EDA、解析与验证执行实现。Release 二进制包含未公开模块，公开源码与二进制并非一一对应的可复现构建关系。
