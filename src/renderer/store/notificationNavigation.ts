/**
 * 通知跳转桥（渲染进程内）
 *
 * 点击系统桌面通知或应用内通知弹窗的操作按钮时，路由跳转到 /workspace/$projectId，
 * 并通过本模块通知 WorkspacePage 切到目标主标签页（chat / verifrun）与目标会话。
 * 暂存 pendingTarget 以应对目标 WorkspacePage 尚未挂载（懒加载路由切换）的时序差。
 */

import type { NotificationTarget } from '@shared/notification'

export const NOTIFICATION_NAVIGATE_EVENT = 'moonglass:notification-navigate'

let pendingTarget: NotificationTarget | null = null

export function dispatchNotificationTarget(target: NotificationTarget): void {
  if (!target.projectId) return
  pendingTarget = target
  window.dispatchEvent(new CustomEvent<NotificationTarget>(NOTIFICATION_NAVIGATE_EVENT, { detail: target }))
}

export function consumePendingNotificationTarget(projectId: string): NotificationTarget | null {
  if (!pendingTarget || pendingTarget.projectId !== projectId) return null
  const current = pendingTarget
  pendingTarget = null
  return current
}
