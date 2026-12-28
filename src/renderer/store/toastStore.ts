/**
 * Toast 通知状态（zustand）
 *
 * push 入队一条通知并按需启动自动消失定时器，同屏最多保留 5 条
 * （超限时优先淘汰最早的非持久通知，保护待人决策/熔断类持久提醒）；
 * dismiss 手动关闭并清理对应定时器。toast 辅助对象为业务代码的常用入口。
 */

import { create } from 'zustand'

export type ToastTone = 'success' | 'error' | 'warning' | 'info'

export interface ToastOptions {
  /** 持久保留直至用户主动关闭或点击操作按钮（用于待人决策 / 耗尽 / 熔断提醒） */
  sticky?: boolean
  /** 自定义自动消失时长（毫秒）；sticky=true 时忽略 */
  durationMs?: number
  /** 操作按钮文案（如"前往处理"/"查看"） */
  actionLabel?: string
  /** 点击操作按钮时执行（执行后自动关闭该条通知） */
  onAction?: () => void
}

export interface ToastItem {
  id: string
  tone: ToastTone
  message: string
  detail?: string
  sticky?: boolean
  actionLabel?: string
  onAction?: () => void
}

interface ToastState {
  items: ToastItem[]
  push: (tone: ToastTone, message: string, detail?: string, options?: ToastOptions) => string
  dismiss: (id: string) => void
}

/** 默认自动消失时长（毫秒） */
const AUTO_DISMISS_MS = 4200
/** 同屏最大条数 */
const MAX_VISIBLE_TOASTS = 5

/** 每条通知的定时器句柄，dismiss 时统一清理 */
const timers = new Map<string, number>()

function clearToastTimer(id: string): void {
  const timer = timers.get(id)
  if (timer !== undefined) {
    window.clearTimeout(timer)
    timers.delete(id)
  }
}

export const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  push: (tone, message, detail, options) => {
    const id = crypto.randomUUID()
    const item: ToastItem = {
      id,
      tone,
      message,
      detail,
      sticky: options?.sticky,
      actionLabel: options?.actionLabel,
      onAction: options?.onAction
    }
    set((state) => {
      const next = [...state.items, item]
      while (next.length > MAX_VISIBLE_TOASTS) {
        // 优先淘汰最早的非持久通知，避免待人决策/耗尽提醒被普通提示挤掉
        const evictIndex = next.findIndex((entry) => !entry.sticky)
        const removed = next.splice(evictIndex >= 0 ? evictIndex : 0, 1)[0]
        if (removed) clearToastTimer(removed.id)
      }
      return { items: next }
    })
    if (!options?.sticky) {
      const duration = options?.durationMs ?? AUTO_DISMISS_MS
      timers.set(
        id,
        window.setTimeout(() => get().dismiss(id), duration)
      )
    }
    return id
  },
  dismiss: (id) => {
    clearToastTimer(id)
    set((state) => ({ items: state.items.filter((item) => item.id !== id) }))
  }
}))

export const toast = {
  success: (message: string, detail?: string, options?: ToastOptions): string =>
    useToastStore.getState().push('success', message, detail, options),
  error: (message: string, detail?: string, options?: ToastOptions): string =>
    useToastStore.getState().push('error', message, detail, options),
  warning: (message: string, detail?: string, options?: ToastOptions): string =>
    useToastStore.getState().push('warning', message, detail, options),
  info: (message: string, detail?: string, options?: ToastOptions): string =>
    useToastStore.getState().push('info', message, detail, options)
}
