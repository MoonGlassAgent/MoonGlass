# MoonGlass v1.5.1 发布说明

MoonGlass v1.5.1 是面向**全链路响应速度、冷启动加速与验证阶段自主决策体验**的深度优化版本。在不降任何功能的前提下，对渲染热路径、首屏打包体积、主进程同步 I/O、启动阻塞链路与文件监听配额完成系统性改造，并落地验证阶段时序/面积/工艺移交 SYNTH 隔离机制与默认开启的 `smart-default` 智能自主决策策略。

## 相比 v1.5.0 的更新概览

- **全链路响应提速**：流式 Markdown 块级增量渲染、`useThrottledValue` 节流与 `MermaidDiagram` SVG 缓存；跨 IPC 流式事件 `EventBatch` 合批推送（`wc.send` 次数降低 10×）；会话 JSONL 增量索引缓存与看板/大列表/层次树窗口化渲染；非当前激活的保活面板暂停后台轮询，态势面板 10 路 IPC 聚合为单次缓存请求。
- **冷启动与首屏瘦身**：生产构建开启 `minify`，重型内置插件面板（Monaco、Design Browser、看板、验证态势等）改为 `React.lazy` 动态加载，首屏静态 JS 闭包大幅缩减；主进程开窗前链路改为轻量并行，`LifecycleManager` 服务级细粒度就绪，慢 MCP 插件非阻塞后台对账；工作区文件监听改为跳过构建目录的受控池。
- **PPA 条款归属 SYNTH**：工艺/PDK、面积/门数、STA/setup/hold/时序/SDC/频率目标与功耗预算确定性归入 `SYNTH` 闭环，不再混入 `VERIF` 分母与阻断门禁（明文要求门级/SDF 后仿的条款除外），同时修通 `SYNTH` 场景幂等闭环与防重复批次。
- **VERIF `smart-default` 智能自主决策**：默认开启常规安全决策按 LLM 推荐自动采纳并写入可撤销审计日志（可一键切回 `advisor` 顾问模式）；最终具名签发、强制跳门禁、追加预算、外部规格冻结、高危豁免与破坏性操作严格保留人工拍板红线。
- **使用手册**：`MoonGlass-Win64-使用手册.html` 继续随 Release 单独提供（ASCII 资产名 `MoonGlass-Win64-UserGuide.html`）。

## 下载与安装

- **安装包（推荐）**：`MoonGlass-1.5.1-Windows-x64-Setup-v1.5.1-20261231.exe`，双击安装，可自定义安装目录，含卸载程序。
- **绿色版**：`MoonGlass-1.5.1-Windows-x64-Green-v1.5.1-20261231.zip`，完整解压后运行 `MoonGlass.exe` 或 `Start-MoonGlass.bat`，数据保存在程序旁的 `userdata` 目录。
- **使用手册**：`MoonGlass-Win64-UserGuide.html`，浏览器打开即可阅读。

文件完整性可通过仓库根目录 [SHA256SUMS.txt](./SHA256SUMS.txt) 校验。

## 公开源码范围

公开源码范围不变：仍仅包含 `src/renderer`、`src/shared` 与公开文档，不含 Agent、EDA、解析与验证执行实现。Release 二进制包含未公开模块，公开源码与二进制并非一一对应的可复现构建关系。
