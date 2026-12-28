export const projectDashboard = {
  title: '项目状态看板',
  subtitle: '项目 Overview、工程证据与尝试迭代统一视图',
  navWorkspace: '返回工作区',
  refresh: '刷新看板',
  loadFailed: '项目状态看板读取失败',
  generatedAt: '数据更新时间：{time}',
  overview: '项目 Overview',
  projectId: '项目 ID',
  currentPhase: '当前阶段',
  workspace: '工作目录',
  noDescription: '未填写项目描述',
  completed: '项目完成',
  inProgress: '项目进行中',
  metrics: {
    progress: '项目进度',
    rtl: 'RTL 规模',
    verification: '验证运行',
    synthesis: '综合单元',
    current: '当前 {phase}',
    complete: '已完成',
    rtlNote: '{files} 文件 / {modules} 模块',
    verificationNote: '{passed} 通过 / {failed} 失败',
    noArea: '无工艺映射面积',
    area: '面积 {value}',
    lines: '{count} 行'
  },
  phases: {
    title: '阶段状态',
    locked: '未开始',
    active: '进行中',
    completed: '完成',
    blocked: '阻断',
    skipped: '跳过'
  },
  attention: {
    title: '执行摘要',
    summary: '当前完成 {resolved}/{total} 个阶段，识别 {rtlFiles} 个 RTL 文件、{runs} 次验证结果和 {documents} 份项目文档。',
    required: '需要关注',
    gateFailed: '{phase} 门禁未通过：{gate}{detail}',
    changePending: '{phase}：存在尚未响应的上游变更',
    skipped: '{phase} 阶段已跳过',
    clear: '当前项目状态中未发现未通过门禁、待响应变更或跳过阶段。'
  },
  specifications: {
    title: '核心规格',
    process: '目标工艺',
    frequency: '目标频率',
    area: '目标面积',
    power: '目标功耗',
    edaToolchain: 'EDA 工具链'
  },
  scale: {
    title: '项目规模',
    files: 'RTL 文件',
    modules: 'RTL 模块',
    lines: '代码行',
    top: '顶层综合模块',
    moduleList: '模块：{modules}',
    noModules: '暂无'
  },
  verification: {
    title: '验证情况',
    results: '结果文件',
    passed: '通过',
    failed: '失败',
    waveforms: '波形',
    lineCoverage: '行覆盖率',
    branchCoverage: '条件/分支覆盖率',
    toggleCoverage: '翻转覆盖率',
    functionalCoverage: '功能覆盖率',
    phaseStatus: '阶段状态',
    skippedNotice: '验证阶段已由用户跳过，本报告不代表功能验证通过。',
    runsTitle: '验证运行明细',
    result: '结果',
    tests: '测试通过/总数',
    simulator: '仿真器',
    evidence: '证据文件',
    empty: '暂无结构化验证结果',
    unavailable: '暂无'
  },
  gates: {
    title: '质量门禁与阶段交付',
    phase: '阶段',
    status: '状态',
    review: 'Review',
    gate: '门禁',
    deliverables: '交付物',
    notRun: '未执行',
    notRegistered: '未登记',
    reviewStatus: {
      pending: '待审查',
      approved: '已通过',
      rejected: '未通过'
    }
  },
  synthesis: {
    title: '综合报告摘要',
    top: '顶层模块',
    cells: '单元数量',
    area: '映射面积',
    delay: '估算延迟',
    slack: '估算 Slack',
    report: '原始报告'
  },
  documents: {
    title: '文档与质量证据索引',
    documents: '项目文档',
    reports: '质量/报告文件',
    waveforms: '验证波形',
    risks: '待处理风险',
    main: '主要文档',
    evidence: '报告与 Review 证据',
    noDocuments: '未找到项目文档',
    noReports: '未找到报告或 Review 证据'
  },
  conclusion: {
    title: '结论与交付声明',
    ready: '项目流程状态已完成，且项目状态中没有未通过门禁或待响应变更。正式交付前仍应由负责人确认签核报告、工艺库版本、回归范围和已知限制。',
    pending: '项目尚不满足无条件交付声明。请处理未完成阶段、失败门禁、待响应变更和缺失证据后重新检查项目状态。',
    disclaimer: '本看板是工程证据汇总，不替代设计、验证、质量或综合负责人的正式签核。'
  }
}

export type ProjectDashboardMessages = typeof projectDashboard
