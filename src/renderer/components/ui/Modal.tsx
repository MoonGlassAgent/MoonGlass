/**
 * 模态对话框：portal 渲染到 body，管理焦点圈定（Tab 循环、初始聚焦）、
 * Escape 关闭、打开时锁定背景滚动，并在关闭后还原焦点。
 */

import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { t } from '../../i18n'
import { cn } from './cn'
import { IconButton } from './IconButton'

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl'

export interface ModalProps {
  open: boolean
  onClose: () => void
  title: React.ReactNode
  /** 标题右侧的附属节点（如状态徽章） */
  titleAccessory?: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  footer?: React.ReactNode
  size?: ModalSize
  /** 为 false 时禁用 Escape / 遮罩 / 关闭按钮（用于强制场景） */
  dismissible?: boolean
  className?: string
}

const SIZE_CLASS: Record<ModalSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-xl',
  xl: 'max-w-2xl'
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(',')

export function Modal({
  open,
  onClose,
  title,
  titleAccessory,
  description,
  children,
  footer,
  size = 'md',
  dismissible = true,
  className
}: ModalProps): React.JSX.Element | null {
  const panelRef = useRef<HTMLElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const closeRef = useRef(onClose)
  const dismissibleRef = useRef(dismissible)
  closeRef.current = onClose
  dismissibleRef.current = dismissible

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const panel = panelRef.current
    const focusable = (): HTMLElement[] => {
      if (!panel) return []
      return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) => element.getClientRects().length > 0
      )
    }
    const first = focusable().find((element) => element !== panel)
    ;(first ?? panel)?.focus({ preventScroll: true })

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && dismissibleRef.current) {
        event.preventDefault()
        event.stopPropagation()
        closeRef.current()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const items = focusable()
      if (items.length === 0) {
        event.preventDefault()
        panel.focus()
        return
      }
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === firstItem || active === panel)) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && active === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown, true)
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus({ preventScroll: true })
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div
      className="modal-overlay fixed inset-0 z-[200] flex items-center justify-center bg-overlay p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && dismissible) onClose()
      }}
    >
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          'modal-panel flex max-h-[calc(100vh-3rem)] w-full flex-col overflow-hidden rounded-card border border-line-strong bg-surface shadow-[0_24px_64px_rgb(0_0_0/28%)] outline-none',
          SIZE_CLASS[size],
          className
        )}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 id={titleId} className="text-base font-semibold text-fg">
                {title}
              </h2>
              {titleAccessory}
            </div>
            {description && (
              <p id={descriptionId} className="mt-1 text-xs leading-5 text-muted">
                {description}
              </p>
            )}
          </div>
          {dismissible && (
            <IconButton
              label={t('common.close')}
              variant="ghost"
              size="sm"
              onClick={onClose}
              icon={<X size={15} />}
            />
          )}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-line bg-subtle/60 px-5 py-3">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    document.body
  )
}
