/**
 * 空状态占位：图标 + 标题 + 描述 + 操作，用于列表暂无数据等场景。
 */

import type { ReactNode } from 'react'
import { cn } from './cn'

export interface EmptyStateProps {
  icon?: ReactNode
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps): React.JSX.Element {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line-strong bg-subtle/50 px-6 py-10 text-center',
        className
      )}
    >
      {icon && (
        <div className="mb-1 text-muted" aria-hidden="true">
          {icon}
        </div>
      )}
      <p className="text-[13px] font-medium text-fg-secondary">{title}</p>
      {description && <p className="max-w-sm text-xs leading-5 text-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
