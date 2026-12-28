/**
 * 应用通知共享契约（三端共享唯一来源）
 *
 * 覆盖桌面系统弹窗通知（Electron Notification）与应用内弹窗（ToastViewport），
 * 涵盖三大类关键工程事件：
 * - attention：待人决策（含前台/后台会话决策卡、LLM 提案、门禁阻断）
 * - exhausted：验证耗尽 / 熔断 / 异常停机（预算耗尽、规则空转无提案、Watchdog/重试耗尽等）
 * - completion：阶段完成 / 验证运行循环完成 / 一键托管结束 / 审查与模块 UT 完成
 * 普通单轮对话完成不属于通知事件。
 */

export type NotificationKind =
  // ── 待人决策 / 门禁阻断 ──
  | 'decision-request'
  | 'llm-decision-pending'
  | 'gate-blocked'
  // ── 验证耗尽 / 熔断 / 异常 ──
  | 'budget-exhausted'
  | 'paused-breaker'
  | 'verif-batch-stopped'
  | 'watchdog-aborted'
  | 'llm-retry-exhausted'
  // ── 阶段 / 长任务完成与停机 ──
  | 'phase-completed'
  | 'verif-loop-completed'
  | 'managed-finished'
  | 'design-review-finished'
  | 'design-review-stopped'
  | 'module-ut-finished'
  | 'module-ut-interrupted'

export type NotificationCategory = 'attention' | 'exhausted' | 'completion'

export type NotificationTone = 'info' | 'success' | 'warning' | 'error'

export type NotificationTargetTab = 'chat' | 'verifrun'

export interface NotificationTarget {
  projectId: string
  tab?: NotificationTargetTab
  sessionName?: string
}

export interface AppNotificationPayload {
  id: string
  projectId: string
  projectName: string
  kind: NotificationKind
  category: NotificationCategory
  tone: NotificationTone
  title: string
  body: string
  /** 是否需要用户持续关注（待人决策 / 预算耗尽 / 熔断类应用内弹窗不自动消失） */
  sticky: boolean
  target: NotificationTarget
  createdAt: string
}

export interface NotificationEmitInput {
  projectId: string
  kind: NotificationKind
  summary: string
  episodeKey: string
  tone?: NotificationTone
  targetTab?: NotificationTargetTab
  sessionName?: string
  /** 可选自定义标题短标签（未提供时使用各 kind 默认中文短标签） */
  titleLabel?: string
}

export interface NotificationPreferences {
  /** 总开关（关闭后同时停用系统桌面弹窗与应用内通知弹窗） */
  enabled: boolean
  /** 窗口未聚焦时发送系统桌面弹窗通知 */
  desktopEnabled: boolean
  /** 窗口聚焦或系统通知不可用时显示应用内弹窗通知 */
  inAppEnabled: boolean
  /** 待人决策与门禁阻断提醒 */
  notifyAttention: boolean
  /** 验证耗尽、循环熔断与异常停机提醒 */
  notifyExhausted: boolean
  /** 阶段完成、验证完成、一键托管与长任务完成提醒 */
  notifyCompletion: boolean
  /** 系统桌面通知是否静音（false 表示使用系统默认提示音） */
  silent: boolean
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: true,
  desktopEnabled: true,
  inAppEnabled: true,
  notifyAttention: true,
  notifyExhausted: true,
  notifyCompletion: true,
  silent: false
}
