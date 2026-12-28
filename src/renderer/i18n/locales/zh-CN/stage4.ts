/** Stage 4：双向实体联动、Agent 卡片呈现、命令面板与注意力收件箱文案 */

export const stage4 = {
  chips: {
    remove: '移除引用 {label}',
    barLabel: '上下文引用（随消息发送）',
    clear: '清空引用'
  },
  askAi: {
    button: '问 AI',
    analyze: '让 AI 分析',
    fileTooltip: '问 AI（引用当前文件/行）',
    entityTooltip: '将选中实例/信号引用到对话',
    taskTooltip: '将任务上下文引用到对话',
    blockerTooltip: '将阻断项引用到对话让 AI 分析',
    caseTooltip: '将验证项引用到对话让 AI 分析'
  },
  deepLink: {
    enterPhase: '已切换到阶段 {phase}',
    phaseAlreadyCurrent: '当前已是 {phase} 阶段',
    entityUnsupported: '无法定位该实体链接或对应插件已禁用',
    enteringPhase: '正在进入 {phase} 阶段'
  },
  inlineCard: {
    flowTitle: '流程看板摘要',
    flowOpen: '在右侧展开流程看板',
    postureTitle: '验证态势摘要',
    postureOpen: '在右侧展开验证态势',
    designTitle: 'RTL 结构定位',
    designOpen: '在右侧展开 Design Browser',
    openPanel: '在右侧展开',
    fallbackSummary: '点击按钮在右侧画布查看详情',
    currentPhase: '当前阶段',
    completedPhases: '已完成阶段',
    gateProgress: '门禁通过',
    blockedTasks: '阻塞任务',
    pendingTasks: '待处理任务',
    signoffStatus: '签核结论',
    coverage: '覆盖率',
    topBlockers: '主要阻断',
    module: '模块',
    instance: '实例',
    signal: '信号',
    viewDetails: '查看卡片详情',
    openToastTitle: 'Agent 推荐查看 {title}'
  },
  uiPresent: {
    viewAction: '打开面板',
    recommendDetail: 'Agent 推荐在右侧画布查看'
  },
  palette: {
    placeholder: '搜索插件、命令、项目或动作…',
    empty: '没有匹配的命令或项目',
    openTitle: '命令面板（Ctrl/Cmd + K）',
    buttonLabel: '命令',
    groups: {
      plugins: '插件面板',
      pluginCommands: '插件命令',
      project: '工程动作',
      projects: '项目与助手',
      layout: '布局与系统'
    },
    advancePhase: '推进当前阶段到 {phase}',
    gateCheck: '门禁检查（下一阶段）',
    managedRun: '一键托管',
    changeTransaction: '发起变更事务',
    saveCheckpoint: '保存检查点',
    newProject: '新建项目',
    importProject: '导入项目',
    generalAssistant: '切换到通用助手',
    switchProject: '切换到项目：{name}',
    openPlugin: '打开插件：{name}',
    toggleLeftRail: '折叠/展开左栏',
    toggleMaximize: '最大化/恢复右侧画布',
    openPluginManager: '打开插件管理',
    openSettings: '打开设置'
  },
  slash: {
    label: '斜杠命令',
    change: '发起变更事务',
    checkpoint: '保存检查点',
    compact: '压缩当前会话上下文'
  },
  inbox: {
    title: '待我决策',
    empty: '当前没有待处理决策或阻断',
    kinds: {
      interrupt: '外部中断',
      decision: '会话决策',
      loopDecision: '循环裁决',
      blockedPhase: '阶段阻断',
      changePending: '变更确认'
    }
  }
}
