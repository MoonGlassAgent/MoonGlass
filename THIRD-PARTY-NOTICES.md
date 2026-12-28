# 第三方组件说明

MoonGlass 使用 Electron、React、TanStack Router、Tailwind CSS、Pi Coding Agent、better-sqlite3、Drizzle ORM、PrismJS、Lucide 等第三方组件，并可调用用户安装或配置的 LLM 服务、EDA 工具、IP 与 PDK。

这些组件、模型服务和工具不因 MoonGlass 的许可证而改变其各自授权条件。发布二进制包时，应同时保留打包依赖自带的许可证与 notice 文件；用户在商业项目中使用外部模型、IP、PDK 或 EDA 工具前，应单独确认其许可范围。

MoonGlass 第一方代码为独立实现。对第三方名称的引用仅用于说明依赖、兼容性或许可证边界，不表示背书、合作或商标授权。

## 内置 AIGV 开源工具链

发行包内置由 MoonGlass 裁剪和封装的 AIGV 离线运行时（`moonglass-aigv-runtime.tgz`），通过独立子进程命令行调用（独立程序聚合分发），并保留各项目许可证文件。组件及许可证如下：

- **Slang**（MIT License）：SystemVerilog 编译前端与 AST 分析（https://github.com/MikePopoloski/slang）。
- **Yosys**（ISC License）及 **ABC (`yosys-abc`)**（类 MIT 许可）：RTL 综合与 Formal 中间表示转换（https://github.com/YosysHQ/yosys）。
- **SymbiYosys**（ISC License）：Formal 任务编排（https://github.com/YosysHQ/sby）。
- **Boolector**（MIT License）：SMT 求解器（https://github.com/Boolector/boolector）。
- **Bitwuzla**（MIT License）：SMT 求解器（https://github.com/bitwuzla/bitwuzla）。
- **Verible**（Apache License 2.0，`v0.0-4296-g0f262651`）：SystemVerilog Lint、格式化与语法解析（https://github.com/chipsalliance/verible）。
- **Python 3.11**（PSF License）与 **Cocotb 2.0.1**（BSD-3-Clause）：Python 测试台运行环境（https://github.com/cocotb/cocotb）。
- **Verilator**（LGPL-3.0-only OR Artistic-2.0）：SystemVerilog 仿真编译与覆盖率采集（https://github.com/verilator/verilator）。
- **Icarus Verilog 12.0**（GNU GPL-2.0）：Verilog/SystemVerilog 编译与仿真（上游对应版本源码：https://github.com/steveicarus/iverilog/releases/tag/v12_0）。
- **GNU Make**（GNU GPL-3.0）：构建编排工具（上游源码：https://ftp.gnu.org/gnu/make/）。

### Copyleft 组件源码获取说明

对于随包分发的 GPL / LGPL 组件（Icarus Verilog、GNU Make、Verilator 等），MoonGlass 未对上述开源工具源码做闭源修改，仅按其原版发行源码/官方发布构建并以独立可执行程序随包聚合分发。各组件的许可证原文保存在内置运行时 `license/` 目录中；如需对应版本的完整源码归档，可直接从上方对应版本标签下载，或联系 `moonglassagent@126.com` 获取。

MoonGlass 仅进行再分发和子进程调用，不改变这些项目各自的许可证、版权及商标归属。
