export const board = {
  navWorkspace: '返回工作区',
  title: '流程看板',
  subtitle: '执行流转、门禁置信度与因果追踪（实时只读态势）',
  updatedAt: '最近更新：{time}',
  refresh: '刷新',
  autoRefreshOn: '自动刷新：开',
  autoRefreshOff: '自动刷新：关',
  loading: '正在读取流程看板…',
  loadFailed: '流程看板加载失败',
  retry: '重试',
  emptyAll: '当前项目还没有可展示的任务或阶段记录。',
  emptyFiltered: '当前筛选条件下没有匹配的任务卡。',
  clearFilters: '清空筛选',
  emptyPhase: '该阶段暂无执行记录',
  noModel: '未登记模型',
  noTime: '—',
  attempts: '{count} 次尝试',
  latestAttempt: '最近尝试',
  pendingHuman: '等待工程师处理；点击下方按钮可直达现场处置',
  expandTask: '展开或收起尝试时间线',
  startedAt: '开始',
  settledAt: '结算',
  duration: '耗时 {value}',
  taskId: '任务 ID',
  relativeJustNow: '刚刚',
  relativeMinutesAgo: '{count} 分钟前',
  relativeHoursAgo: '{count} 小时前',
  relativeDaysAgo: '{count} 天前',
  overview: {
    pendingHuman: '待人工处理',
    running: '进行中',
    needsFix: '需修复/阻断',
    success: '已完成',
    managedRunning: '一键托管运行中 · 当前 {phase} → 终点 {target}',
    managedFinished: '上次托管：{outcome}（终点 {target}）',
    managedReport: '托管报告',
    budgetTitle: 'VERIF 循环预算',
    budgetBeats: '拍数 {used}/{max}',
    budgetTokens: 'Token {used}/{max}',
    budgetWall: '耗时 {used}/{max}m',
    filterAll: '全部 ({count})',
    filterPendingHuman: '待人工 ({count})',
    filterRunning: '进行中 ({count})',
    filterNeedsFix: '需修复 ({count})',
    filterSuccess: '已完成 ({count})',
    filterKindAll: '全部类型'
  },
  phaseHeader: {
    current: '当前阶段',
    gateSummary: '门禁 {passed}/{total}',
    changePending: '变更待响应',
    status: {
      locked: '未开始',
      active: '进行中',
      completed: '已完成',
      blocked: '被阻断',
      skipped: '已跳过'
    }
  },
  confidence: {
    'evidence-closed': '证据闭环',
    'with-risk': '带风险/估算',
    blocked: '阻断待处理',
    neutral: ''
  },
  routeSource: {
    commercial: '商业 EDA',
    builtin: '内置回退'
  },
  actions: {
    openSession: '进入会话',
    openVerifRun: '去验证运行',
    openWorkspace: '去工作区处理',
    previewEvidence: '查看证据',
    openInWorkspace: '在工作区中打开',
    closePreview: '关闭',
    evidenceLoading: '正在读取证据文件…',
    evidenceTruncated: '文件内容较长，已截断预览；可点击“在工作区中打开”查看完整内容。',
    evidenceLoadFailed: '读取证据文件失败：{error}',
    evidenceEmpty: '文件为空或无法读取。'
  },
  relations: {
    'triggered-by': '由 {label} 触发',
    fixes: '关联 {label}',
    'escalated-from': '升级自 {label}',
    'decided-for': '作用于 {label}',
    locateTitle: '点击定位并高亮关联任务卡'
  },
  kind: {
    batch: '验证批次',
    'rtl-fix': 'RTL 修复',
    'design-review': '设计审查',
    'module-ut': '模块 UT',
    decision: '人工决策',
    'run-loop': '运行循环',
    'managed-step': '一键托管',
    'task-session': '任务会话',
    'gate-issue': '门禁问题',
    'change-notice': '上游变更',
    synthesis: '综合分析'
  },
  status: {
    success: '成功',
    running: '进行中',
    'needs-fix': '需要修改',
    'pending-human': '待人工处理',
    'not-started': '未开始'
  },
  verdict: {
    success: '成功',
    failed: '失败',
    'no-evidence': '无判定证据',
    'circuit-broken': '已熔断',
    error: '异常',
    running: '进行中'
  }
}
