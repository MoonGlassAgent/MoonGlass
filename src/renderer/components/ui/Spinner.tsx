/**
 * 加载指示器：旋转的圆圈图标，配合 animate-spin。
 * 默认继承当前文字颜色，可用 className 覆盖。
 */

import type { ComponentPropsWithoutRef } from 'react'
import { LoaderCircle } from 'lucide-react'
import { cn } from './cn'

export interface SpinnerProps extends ComponentPropsWithoutRef<'span'> {
  /** 图标边长（px） */
  size?: number
}

export function Spinner({ size = 16, className, ...props }: SpinnerProps): React.JSX.Element {
  return (
    <span role="status" className={cn('inline-grid place-items-center', className)} {...props}>
      <LoaderCircle size={size} className="animate-spin" aria-hidden="true" />
    </span>
  )
}
