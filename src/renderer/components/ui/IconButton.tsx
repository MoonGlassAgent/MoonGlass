/**
 * 图标按钮：方形网格布局，aria-label 必填（无障碍），
 * 危险变体仅切换悬停态，适合删除类操作。
 */

import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { cn } from './cn'

export type IconButtonVariant = 'secondary' | 'ghost' | 'danger'
export type IconButtonSize = 'sm' | 'md'

export interface IconButtonProps extends ComponentPropsWithoutRef<'button'> {
  /** 无障碍标签，同时作为默认 tooltip */
  label: string
  icon: ReactNode
  variant?: IconButtonVariant
  size?: IconButtonSize
}

const VARIANT_CLASS: Record<IconButtonVariant, string> = {
  secondary: 'border-line-strong bg-surface text-muted hover:bg-hover hover:text-fg',
  ghost: 'text-muted hover:bg-hover hover:text-fg',
  danger: 'text-muted hover:border-danger-border hover:bg-danger-soft hover:text-danger'
}

const SIZE_CLASS: Record<IconButtonSize, string> = {
  sm: 'size-7',
  md: 'size-8'
}

export function IconButton({
  label,
  icon,
  variant = 'secondary',
  size = 'sm',
  className,
  title,
  type = 'button',
  ...props
}: IconButtonProps): React.JSX.Element {
  return (
    <button
      type={type}
      aria-label={label}
      title={title ?? label}
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-control border border-transparent transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-50',
        SIZE_CLASS[size],
        VARIANT_CLASS[variant],
        className
      )}
      {...props}
    >
      {icon}
    </button>
  )
}
