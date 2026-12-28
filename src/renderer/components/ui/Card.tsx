/**
 * 卡片容器家族：Card / CardHeader / CardTitle / CardDescription / CardBody。
 * 组合出「标题栏 + 内容区」的经典面板，全部透传原生 div 属性。
 */

import type { ComponentPropsWithoutRef } from 'react'
import { cn } from './cn'

export type CardProps = ComponentPropsWithoutRef<'div'>

export function Card({ className, children, ...props }: CardProps): React.JSX.Element {
  return (
    <div className={cn('rounded-card border border-line bg-surface shadow-card', className)} {...props}>
      {children}
    </div>
  )
}

export function CardHeader({ className, children, ...props }: CardProps): React.JSX.Element {
  return (
    <div
      className={cn('flex items-start justify-between gap-3 border-b border-line px-4 py-3', className)}
      {...props}
    >
      {children}
    </div>
  )
}

export type CardTitleProps = ComponentPropsWithoutRef<'h2'>

export function CardTitle({ className, children, ...props }: CardTitleProps): React.JSX.Element {
  return (
    <h2 className={cn('text-sm font-semibold text-fg', className)} {...props}>
      {children}
    </h2>
  )
}

export type CardDescriptionProps = ComponentPropsWithoutRef<'p'>

export function CardDescription({ className, children, ...props }: CardDescriptionProps): React.JSX.Element {
  return (
    <p className={cn('mt-0.5 text-xs leading-5 text-muted', className)} {...props}>
      {children}
    </p>
  )
}

export function CardBody({ className, children, ...props }: CardProps): React.JSX.Element {
  return (
    <div className={cn('px-4 py-3', className)} {...props}>
      {children}
    </div>
  )
}
