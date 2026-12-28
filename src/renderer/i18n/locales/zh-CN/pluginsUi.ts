export const pluginsUi = {
  managerDescription: '启用或停用内置插件、调整顶部快捷入口顺序，并配置各阶段的推荐右侧面板。',
  projectGroup: '项目工程插件',
  globalGroup: '全局资产插件',
  orderHint: '上移/下移会立即保存并实时更新顶部态势条快捷栏。',
  coreRequired: '核心必选',
  enabled: '启用状态',
  moveUp: '上移',
  moveDown: '下移',
  recommendedPhases: '适用阶段',
  stagePresetsTitle: '按阶段预设右侧插件',
  stagePresetsHint: '勾选该阶段推荐的右侧插件组合；自定义组合会持久化保存。',
  customPreset: '已自定义',
  defaultPreset: '默认推荐',
  resetDefault: '重置默认',
  externalGroup: '外部插件',
  externalHint: '通过 moonglass-plugin.json、独立 MCP 子进程与沙箱 UI 安全接入；停用时立即终止其 MCP 进程。',
  importFromDirectory: '从本地目录导入插件',
  importing: '正在导入…',
  noExternalPlugins: '尚未安装外部插件。可导入包含 moonglass-plugin.json 的本地目录。',
  uninstall: '卸载',
  confirmUninstall: '确认卸载',
  cancel: '取消',
  showLogs: '查看日志',
  hideLogs: '收起日志',
  noLogs: '暂无运行日志',
  mcpToolsCount: 'MCP 工具 {count} 个',
  workflowPacksGroup: '工作流包（Workflow Packs）',
  workflowPacksHint: '已注册的工程工作流定义：包含阶段序列、初始阶段与专属门禁规则。',
  workflowPackPhases: '包含阶段',
  workflowPackInitialPhase: '初始阶段',
  workflowPackGateCount: '门禁规则 {count} 条',
  workflowPackDefaultTag: '默认',
  workflowPackItems: {
    ipFast: {
      name: 'IP 融合快速设计（默认）',
      description: '需求、架构、RTL 与冒烟自测在单会话内连续完成，冻结后移交独立验证会话并进入综合交付；可随时一键升格为正式交付模式。'
    },
    asic6: {
      name: '复杂子系统 / 合规六阶段流程',
      description: '面向复杂子系统或强合规流片交付，完整保留需求规格到 QA 终审与综合收口全部六个阶段与严苛门禁。'
    },
    uvmVerif: {
      name: 'UVM 独立验证专项流程',
      description: '面向独立 UVM 验证团队，聚焦覆盖率、Scenario 闭环、证据审查与验证完备性签核。'
    },
    fpgaPrototype: {
      name: 'FPGA 快速原型流程',
      description: '跳过独立 QA 签核阶段，精简 RTL、原型验证与综合实现门禁，加速 FPGA 原型迭代。'
    }
  },
  externalStatus: {
    idle: '空闲',
    running: '运行中',
    error: '错误',
    disabled: '已停用',
    'license-blocked': '授权受限'
  },
  licenseTier: {
    community: '社区版',
    pro: '专业版',
    enterprise: '企业版'
  },
  files: {
    showTree: '展开文件树',
    hideTree: '收起文件树'
  },
  capabilities: {
    'side-panel': '右侧面板',
    'inline-card': '对话卡片',
    'slash-command': '斜杠命令',
    'command-palette': '命令面板',
    'status-pill': '态势胶囊',
    'asset-provider': '资产提供',
    'agent-tool': 'Agent 工具',
    'workflow-pack': '流程包'
  },
  descriptions: {
    files: '浏览项目文件树并在多标签预览器中查看代码、Markdown 与图表。',
    verifRun: '控制验证外层循环、模块 UT 与批次编排，严格执行方向盘唯一互斥。',
    flowBoard: '按阶段查看任务账本、门禁状态、证据文件与关联会话。',
    projectDashboard: '汇总项目进度、RTL 规模、验证覆盖率、门禁与综合指标。',
    verifPosture: '查看验证完备态势、问题分诊、验证盲区、审计证据与残余风险签核。',
    designBrowser: '浏览 RTL 模块层级、源码、信号与连接追踪及例化详情。',
    ipLibrary: '管理本地与内置 IP 库、语义增强及可复用 IP 模板。',
    processLibraries: '管理工艺库登记、重建索引及开源工艺库下载。',
    knowledge: '浏览芯片开发知识库入口与后续向量检索能力。',
    scripts: '浏览常用 Python 工程脚本模板并快速执行验证脚本。'
  }
}
