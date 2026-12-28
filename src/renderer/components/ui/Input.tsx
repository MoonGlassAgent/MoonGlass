/**
 * 表单控件三件套：Input / Textarea / Select。
 * 共享 CONTROL_BASE 基础样式（圆角、边框、聚焦态、禁用态），
 * invalid 时切换危险色边框并标注 aria-invalid。
 */

import type { ComponentPropsWithoutRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from './cn'

const CONTROL_BASE = [
  'w-full rounded-control border bg-surface text-[13px] text-fg',
  'placeholder:text-faint transition-colors',
  'focus:border-accent focus:outline-none',
  'disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-70'
].join(' ')

export interface InputProps extends ComponentPropsWithoutRef<'input'> {
  invalid?: boolean
}

export function Input({ invalid = false, className, ...props }: InputProps): React.JSX.Element {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        CONTROL_BASE,
        'h-8 px-2.5',
        invalid ? 'border-danger-border' : 'border-line-strong',
        className
      )}
      {...props}
    />
  )
}

export interface TextareaProps extends ComponentPropsWithoutRef<'textarea'> {
  invalid?: boolean
}

export function Textarea({ invalid = false, className, ...props }: TextareaProps): React.JSX.Element {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={cn(
        CONTROL_BASE,
        'min-h-20 resize-y px-2.5 py-2 leading-5',
        invalid ? 'border-danger-border' : 'border-line-strong',
        className
      )}
      {...props}
    />
  )
}

export interface SelectProps extends ComponentPropsWithoutRef<'select'> {
  invalid?: boolean
}

export function Select({ invalid = false, className, children, ...props }: SelectProps): React.JSX.Element {
  return (
    <div className="relative w-full">
      <select
        aria-invalid={invalid || undefined}
        className={cn(
          CONTROL_BASE,
          'h-8 cursor-pointer appearance-none pr-8 pl-2.5',
          invalid ? 'border-danger-border' : 'border-line-strong',
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        size={14}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted"
      />
    </div>
  )
}
