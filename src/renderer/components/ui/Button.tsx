/**
 * 主按钮组件：实心 / 描边 / 幽灵 / 柔和 / 危险 / 成功 六种变体，
 * 尺寸仅 sm / md 两档，保持设计系统的一致节奏。
 */

import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { cn } from './cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'subtle' | 'danger' | 'success'
export type ButtonSize = 'sm' | 'md'

export interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** 图标节点，渲染在文字之前 */
  icon?: ReactNode
  /** 是否撑满父容器宽度 */
  block?: boolean
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  // 实心按钮用 accent-solid：深色模式下 --accent 是浅色文本色，直接当底色会白字看不清
  primary: 'bg-accent-solid text-white shadow-sm hover:bg-accent-solid-hover',
  secondary: 'border-line-strong bg-surface text-fg-secondary hover:bg-hover hover:text-fg',
  ghost: 'text-muted hover:bg-hover hover:text-fg',
  subtle: 'border-accent-border bg-accent-soft text-accent hover:border-accent',
  danger: 'bg-danger-solid text-white shadow-sm hover:bg-danger-solid/90',
  success: 'bg-success-solid text-white shadow-sm hover:bg-success-solid/90'
}

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'h-7 gap-1.5 px-2.5 text-xs',
  md: 'h-8 gap-2 px-3.5 text-[13px]'
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  block = false,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps): React.JSX.Element {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-control font-medium whitespace-nowrap',
        'transition-colors disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:shrink-0',
        SIZE_CLASS[size],
        VARIANT_CLASS[variant],
        block && 'w-full',
        className
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  )
}
