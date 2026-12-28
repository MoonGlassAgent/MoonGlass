/** 项目列表页与项目卡片文案（ProjectsPage / ProjectCard） */

export const projects = {
  title: '芯片项目',
  subtitle: '每个项目走 6 阶段流程：REQ_SPEC → ARCH → RTL → VERIF → QA → SYNTH',
  newProject: '新建项目',
  emptyState: '暂无项目，点击「新建项目」开始芯片设计流程',
  // 新建 / 导入已有项目表单
  namePlaceholder: '项目名称（如 DDR_BIST_Controller）',
  descriptionPlaceholder: '项目描述（可选）',
  directoryLabel: '项目目录',
  directoryPlaceholder: '留空则使用 MoonGlass 默认目录',
  chooseDirectory: '选择项目目录',
  scanPhases: '扫描已有项目阶段',
  directoryHint: '选择已有工程后会先识别实际阶段；MoonGlass 只补齐缺失的规范目录，不覆盖现有文件。',
  analyzing: '正在扫描项目证据并判断阶段…',
  scanFailed: '目录扫描失败：{error}',
  existingProjectDetected: '识别为已有项目',
  fileCount: '{count} 个文件',
  suggested: '建议：{phase}',
  confidence: '置信度 {value}%',
  noEvidence: '未识别到明确证据',
  initialPhaseLabel: '导入后的当前阶段',
  workflowPackLabel: '工作流包（Workflow Pack）',
  workflowPackHint: '决定新建项目默认进入的阶段、默认跳过阶段与阶段推进门禁；项目底层仍保留完整六阶段结构。',
  emptyDirectory: '目录为空，将按全新项目从需求-规格阶段开始。',
  importAndRestore: '导入并恢复阶段',
  importedMessage: '已有项目已导入，恢复到 {phase} · {phaseLabel}；阶段证据报告已写入项目目录。',
  // 编辑项目弹窗
  editTitle: '编辑项目信息',
  nameLabel: '项目名称',
  descriptionLabel: '项目描述',
  editDescriptionPlaceholder: '说明项目目标、主要接口、应用场景和关键约束',
  editHint: '项目目录和开发阶段不会因此改变。',
  // 迁移项目目录
  migrateTitle: '迁移项目目录',
  migrateConfirm: '确认将项目「{name}」迁移到：\n{destination}\n\n迁移完成后原目录会保留，请确认新项目正常后再自行删除。',
  migrating: '正在迁移「{name}」，请勿关闭 MoonGlass…',
  migrated: '「{name}」已迁移，共复制 {count} 个文件；原目录已保留。',
  migrateFailed: '迁移失败：{error}',
  // 项目卡片
  completed: '项目完成',
  defaultDirectory: 'MoonGlass 默认项目目录',
  progress: '进度 {resolved}/{total}（{percent}%）',
  updatedAt: '更新于 {time}',
  deleteTitle: '删除项目',
  deleteConfirm: '确认删除项目「{name}」？',
  // 会话活动徽标（Agent 会话实时状态）
  sessionRunning: '会话进行中',
  sessionRunningTooltip: '进行中的会话：{sessions}',
  sessionIdle: '空闲 · 可继续输入',
  sessionIdleTooltip: '当前轮对话已完成，可以继续输入',
  managedRunning: '托管中 · {phase}',
  managedRunningTooltip: '一键托管运行中：当前 {phase}，终点 {target}（开始于 {since}）',
  pendingActions: '待处理 {count}',
  pendingActionsTooltip: '待你处理：\n{titles}',
  // 上轮被应用退出中断（会话历史保留，续跑只需在原会话继续输入）
  sessionInterrupted: '上轮中断 · 可继续输入',
  sessionInterruptedTooltip: '上轮退出时中断的会话：{sessions}；历史已保留，继续输入即可续跑',
  environmentPolicy: {
    title: '阶段 EDA 环境',
    description: '按阶段分别选择编译、Lint、仿真、综合环境。W3 直接沿用验证完备阶段的选择；未设置时沿用旧版兼容配置。',
    followDefault: '跟随兼容默认',
    noEnvironment: '需求-规格定义与架构设计通常不需要专用 EDA 环境，因此不提供额外选择。',
    capabilityLabel: '{phase} · {capability}环境'
  },
  modelPolicy: {
    title: '模型分工',
    description: '按项目设置角色首选模型。未设置的角色继续跟随统一模型；Provider 与 API Key 仍在全局“模型服务”中维护。',
    phaseGroup: '阶段主会话',
    subtaskGroup: '子任务首选模型',
    followDefault: '跟随统一模型',
    roles: {
      REQ_SPEC: '需求规格',
      ARCH: '架构设计',
      RTL: 'RTL 实现',
      VERIF: '验证主会话',
      QA: '质量检查',
      SYNTH: '综合实现',
      ARCH_REVIEW: '架构 Review',
      RTL_REVIEW: 'RTL Review',
      VERIF_PLANNING: '验证规划',
      VERIF_W1: 'W1 基础功能实现',
      VERIF_W2: 'W2 增补场景实现',
      VERIF_W3: 'W3 签核审查',
      VERIF_DIAGNOSTIC: '验证诊断任务',
      RTL_FIX: 'RTL 修复',
      MODULE_UT: '模块 UT'
    }
  }
}

export type ProjectsMessages = typeof projects
