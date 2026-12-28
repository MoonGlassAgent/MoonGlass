/**
 * Toast 通知视口：固定右上角，支持普通自动消失提示与带跳转按钮的持久待人提醒。
 * 容器带 aria-live="polite"，单条 role="status"，供屏幕阅读器播报。
 */

import { ArrowRight, CircleCheck, CircleX, Info, TriangleAlert, X } from 'lucide-react'
import { useTranslation } from '../../i18n'
import { useToastStore, type ToastTone } from '../../store/toastStore'
import { cn } from './cn'

const TONE_CLASS: Record<ToastTone, string> = {
  success: 'border-success-border bg-success-soft text-success',
  error: 'border-danger-border bg-danger-soft text-danger',
  warning: 'border-warning-border bg-warning-soft text-warning',
  info: 'border-info-border bg-info-soft text-info'
}

const TONE_ICON = {
  success: CircleCheck,
  error: CircleX,
  warning: TriangleAlert,
  info: Info
} as const

export function ToastViewport(): React.JSX.Element {
  const { t } = useTranslation()
  const items = useToastStore((state) => state.items)
  const dismiss = useToastStore((state) => state.dismiss)

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed right-4 top-4 z-[300] flex w-[min(400px,calc(100vw-2rem))] flex-col gap-2"
    >
      {items.map((item) => {
        const Icon = TONE_ICON[item.tone]
        return (
          <div
            key={item.id}
            role="status"
            className={cn(
              'toast-item pointer-events-auto flex items-start gap-2.5 rounded-card border px-3 py-2.5 shadow-card',
              TONE_CLASS[item.tone]
            )}
          >
            <Icon size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] leading-5 font-medium">{item.message}</p>
              {item.detail && <p className="mt-0.5 text-xs leading-4 break-words opacity-85">{item.detail}</p>}
              {item.actionLabel && item.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    item.onAction?.()
                    dismiss(item.id)
                  }}
                  className="mt-2 inline-flex items-center gap-1 rounded border border-current/30 bg-white/70 px-2 py-0.5 text-xs font-medium text-current transition hover:bg-white dark:bg-black/20 dark:hover:bg-black/35"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label={t('common.close')}
              className="mt-0.5 grid size-5 shrink-0 place-items-center rounded text-current opacity-60 hover:bg-black/5 hover:opacity-100"
            >
              <X size={13} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
