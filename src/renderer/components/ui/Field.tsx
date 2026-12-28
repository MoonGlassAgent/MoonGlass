/**
 * 表单字段容器：标签 + 控件 + 提示 / 错误文案。
 * error 优先于 hint 展示，错误文案带 role="alert" 供屏幕阅读器播报。
 */

import type { ReactNode } from 'react'
import { cn } from './cn'

export interface FieldProps {
  label: ReactNode
  htmlFor?: string
  /** 辅助提示（无错误时展示） */
  hint?: ReactNode
  /** 错误文案，展示时覆盖 hint */
  error?: ReactNode
  required?: boolean
  className?: string
  children: ReactNode
}

export function Field({ label, htmlFor, hint, error, required, className, children }: FieldProps): React.JSX.Element {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-fg-secondary">
        {label}
        {required && (
          <span className="ml-0.5 text-danger" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p className="text-xs leading-4 text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs leading-4 text-muted">{hint}</p>
      ) : null}
    </div>
  )
}
