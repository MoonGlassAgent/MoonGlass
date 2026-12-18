# MoonGlass v1.3.2 发布说明

MoonGlass v1.3.2 聚焦**运行与响应速度、长时间任务稳定性和子系统分层开发模型**。会话阶段推进的就绪等待从秒级降到毫秒级，工作区全面改为事件驱动刷新，主进程热路径 I/O 完成异步化；同时引入子系统分层开发与会话级提示词隔离，进一步提升长时无人值守任务的可靠性。

## 相比 v1.3.0 的更新概览

- **性能**：会话预热（实测阶段推进就绪 2396ms→18ms）、事件推送替代轮询、主进程热路径异步 I/O、流式渲染 rAF 合批与原子 Selector、验证态势并发加载、slang AST 缓存命中免探测、编辑器高亮缓存与屏外行免绘制。
- **稳定**：SQLite `busy_timeout`、便携版 GPU 开关生效、退出阻塞落盘、批次 watcher 取消（不再悬挂 60 分钟）、综合超时放宽至 10 分钟、EPIPE 防护、`file://` 路由修复、Monaco model 泄漏修复。
- **架构**：pi-bridge 预编译 ESM Bundle（不再运行时拷贝 TS 源码）、`PiSessionManager` 进程池边界、`Python.Run` Zod 入参校验与 `writeText` realpath 防 symlink 逃逸。
- **功能**：子系统分层开发模型（垂直切片/集成签核）、会话独立 agent 目录提示词隔离、LLM 弹性、pi-coding-agent 1.9.0。

## 下载与安装

- **安装包（推荐）**：`MoonGlass-1.3.2-Windows-x64-Setup-v1.3.2-20261218.exe`，双击安装，可自定义安装目录，含卸载程序。
- **绿色版**：`MoonGlass-1.3.2-Windows-x64-Green-v1.3.2-20261218.zip`，完整解压后运行 `MoonGlass.exe`，数据保存在程序旁的 `userdata` 目录，适合免安装与移动使用。

两者功能一致；文件完整性可通过仓库根目录 [SHA256SUMS.txt](./SHA256SUMS.txt) 校验。

## 公开源码范围

公开源码范围不变：仍仅包含 `src/renderer`、`src/shared` 与公开文档，不含 Agent、EDA、解析与验证执行实现。Release 二进制包含未公开模块，公开源码与二进制并非一一对应的可复现构建关系。
