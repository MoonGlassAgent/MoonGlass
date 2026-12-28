export const activity = {
  title: '尝试与迭代',
  subtitle: '由实际活动记录统计，不按聊天消息估算',
  reviewCount: 'Review {count}',
  fixCount: 'Fix {count}',
  iterationCount: '迭代 {count}',
  pendingMajor: '待处理 major：{count}',
  verification: {
    runs: '运行循环 {count}',
    batches: '验证批次 {count}',
    utAttempts: '模块 UT {count}',
    diagnosticAttempts: '诊断拍 {count}',
    passed: '正常结束 {count}',
    failed: '失败/无进展 {count}',
    coverage: '覆盖率（最新 {generatedAt}）',
    line: '行 {value}%',
    branch: '分支 {value}%',
    functional: '功能 {value}%',
    unavailable: '暂无覆盖率结果'
  },
  detail: {
    session: '会话',
    implementationSession: '实现会话',
    model: '模型',
    evidence: '证据',
    openSession: '只读查看会话 {name}',
    openEvidence: '打开证据 {path}'
  },
  control: {
    pause: '暂停自动迭代',
    resume: '继续自动迭代',
    pauseHint: '当前 Review/Fix 完成后暂停，不中断正在执行的会话',
    resumeHint: '从原实现会话继续处理 pendingMajor'
  },
  recent: '最近活动',
  state: {
    idle: '未开始',
    reviewing: '审查中',
    fixing: '修复中',
    running: '执行中',
    ready: '可检查',
    blocked: '阻断',
    failed: '有失败',
    paused: '已暂停',
    stopped: '已停止'
  },
  type: {
    reviewStarted: 'Review 开始',
    reviewCompleted: 'Review 完成',
    fixStarted: 'Fix 开始',
    fixCompleted: 'Fix 完成',
    loopStopped: '迭代停止',
    loopPaused: '人工暂停',
    loopResumed: '人工继续',
    gateCheck: '门禁检查',
    batchStarted: '批次开始',
    batchCompleted: '批次完成',
    utStarted: '模块 UT 开始',
    utCompleted: '模块 UT 完成',
    runLoop: '验证运行循环',
    diagnosticAttempt: '诊断尝试',
    environmentAdapterApproved: 'EDA 适配器审批',
    environmentFallbackApproved: 'EDA 降级批准',
    environmentFallbackRejected: 'EDA 降级拒绝'
  }
}

export type ActivityMessages = typeof activity
