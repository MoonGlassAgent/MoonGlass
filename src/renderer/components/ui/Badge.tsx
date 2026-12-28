/**
 * 状态徽章：小尺寸语义标签，soft 底 + 边框 + 同色文字，
 * 色调与设计令牌一一对应。
 */

import type { ComponentPropsWithoutRef } from 'react'
import { cn } from './cn'

export type BadgeTone =
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'violet'
  | 'muted'

export interface BadgeProps extends ComponentPropsWithoutRef<'span'> {
  tone?: BadgeTone
}

const TONE_CLASS: Record<BadgeTone, string> = {
  accent: 'border-accent-border bg-accent-soft text-accent',
  success: 'border-success-border bg-success-soft text-success',
  warning: 'border-warning-border bg-warning-soft text-warning',
  danger: 'border-danger-border bg-danger-soft text-danger',
  info: 'border-info-border bg-info-soft text-info',
  violet: 'border-violet-border bg-violet-soft text-violet',
  muted: 'border-line-strong bg-subtle text-muted'
}

export function Badge({ tone = 'accent', className, children, ...props }: BadgeProps): React.JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-control border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        TONE_CLASS[tone],
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}
