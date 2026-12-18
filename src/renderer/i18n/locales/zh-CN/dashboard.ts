export const dashboard = {
  title: '项目状态看板',
  back: '返回工作区',
  loading: '正在加载项目状态…',
  unavailable: '项目状态不可用',
  retry: '重试',
  refresh: '刷新',
  export: '导出 HTML',
  exporting: '正在导出…',
  exported: 'HTML 已导出：{path}',
  generatedAt: '生成时间：{time}',
  metric: {
    progress: '项目进度',
    rtl: 'RTL 规模',
    lines: '行',
    rtlNote: '{files} 文件 / {modules} 模块',
    verification: '验证运行',
    verificationNote: '{passed} 通过 / {failed} 失败',
    synthesis: '综合单元',
    noArea: '无工艺映射面积'
  },
  risks: {
    title: '需要关注',
    skipped: '{phase} 阶段已跳过'
  },
  phases: {
    title: '质量门禁与阶段交付',
    phase: '阶段',
    status: '状态',
    review: 'Review',
    gates: '门禁',
    deliverables: '交付物'
  },
  status: {
    locked: '未开始',
    active: '进行中',
    completed: '完成',
    blocked: '阻断',
    skipped: '跳过'
  },
  review: {
    passed: '通过',
    pending: '待处置',
    pendingReview: '待审查',
    notEvaluated: '未评估'
  },
  spec: {
    title: '核心规格',
    process: '目标工艺',
    frequency: '目标频率',
    area: '目标面积',
    power: '目标功耗',
    edaToolchain: 'EDA 工具链'
  },
  rtl: {
    title: '项目规模',
    files: 'RTL 文件',
    modules: 'RTL 模块',
    lines: '代码行'
  },
  verification: {
    title: '验证情况',
    passed: '通过',
    failed: '失败',
    waveforms: '波形',
    phase: '阶段状态',
    result: '结果',
    tests: '测试通过/总数',
    simulator: '仿真器',
    evidence: '证据文件',
    pass: '通过',
    fail: '失败',
    empty: '暂无结构化验证结果'
  },
  coverage: {
    lineCoverage: '行覆盖率',
    branchCoverage: '条件/分支覆盖率',
    toggleCoverage: '翻转覆盖率',
    functionalCoverage: '功能覆盖率'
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
    title: '主要文档（{count}）',
    empty: '未找到项目文档'
  },
  reports: {
    title: '报告与 Review 证据（{count}）',
    empty: '未找到报告或 Review 证据'
  },
  conclusion: {
    title: '结论与交付声明',
    ready: '项目流程状态已完成，且没有未通过门禁或待响应变更。正式交付前仍应由负责人确认签核报告、工艺库版本、回归范围和已知限制。',
    notReady: '项目尚不满足无条件交付声明。请处理未完成阶段、失败门禁、待响应变更和缺失证据后重新生成本报告。',
    disclaimer: '本看板是工程证据汇总，不替代设计、验证、质量或综合负责人的正式签核。'
  }
}

export type DashboardMessages = typeof dashboard
