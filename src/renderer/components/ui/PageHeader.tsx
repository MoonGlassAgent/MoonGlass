/**
 * 页面头部：标题 + 描述 + 元信息 + 操作区，支持 leading 图标节点。
 */

import type { ReactNode } from 'react'
import { cn } from './cn'

export interface PageHeaderProps {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  meta?: ReactNode
  leading?: ReactNode
  className?: string
}

export function PageHeader({ title, description, actions, meta, leading, className }: PageHeaderProps): React.JSX.Element {
  return (
    <header className={cn('mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-3', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {leading}
        <div className="min-w-0">
          <h1 className="truncate text-xl leading-7 font-semibold tracking-tight text-fg">{title}</h1>
          {description && <p className="mt-1 text-[13px] leading-5 text-muted">{description}</p>}
          {meta && <div className="mt-2 flex flex-wrap items-center gap-2">{meta}</div>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
