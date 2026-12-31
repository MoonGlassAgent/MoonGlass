import { useEffect, useMemo, useState } from 'react'

export interface LeadingTrailingThrottle<T> {
  update: (value: T) => void
  flush: () => void
  cancel: () => void
  dispose: () => void
}

/**
 * 真正的 leading + trailing 节流：窗口起点立即发 leading，持续输入期间按固定间隔发 trailing 最新值，
 * 定时器不随后续 update 重置（与纯防抖不同）；cancel 仅取消待发尾巴，flush 立即发出最新待发送值。
 */
export function createLeadingTrailingThrottle<T>(
  intervalMs: number,
  emit: (value: T) => void,
  now: () => number = () => Date.now()
): LeadingTrailingThrottle<T> {
  const interval = Math.max(1, intervalMs)
  let lastEmitAt: number | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let latest: T | undefined
  let emitted: T | undefined
  let disposed = false

  const cancelTimer = (): void => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  const emitValue = (value: T): void => {
    latest = value
    emitted = value
    lastEmitAt = now()
    emit(value)
  }

  const flushPending = (): void => {
    cancelTimer()
    if (disposed || lastEmitAt === null || latest === undefined || Object.is(emitted, latest)) return
    emitValue(latest)
  }

  return {
    update(value: T): void {
      if (disposed) return
      latest = value
      const current = now()
      if (lastEmitAt === null || current - lastEmitAt >= interval) {
        cancelTimer()
        emitValue(value)
        return
      }
      if (timer === null && !Object.is(emitted, value)) {
        const waitMs = Math.max(0, lastEmitAt + interval - current)
        timer = setTimeout(() => {
          timer = null
          flushPending()
        }, waitMs)
      }
    },
    flush(): void {
      flushPending()
    },
    cancel(): void {
      cancelTimer()
    },
    dispose(): void {
      disposed = true
      cancelTimer()
    }
  }
}

/**
 * 流式文本节流：前 60–80ms 周期内 leading 立即更新并周期性 trailing 更新；
 * streaming=false 时当帧直接返回完整 value 并取消待发定时器，确保流结束立即呈现最终全文。
 */
export function useThrottledValue<T>(value: T, delayMs = 70, streaming?: boolean): T {
  const intervalMs = Math.max(16, delayMs)
  const [throttled, setThrottled] = useState(value)
  const controller = useMemo(() => createLeadingTrailingThrottle<T>(intervalMs, (next) => setThrottled(next)), [intervalMs])

  useEffect(() => () => controller.dispose(), [controller])
  useEffect(() => {
    if (streaming === false) {
      controller.cancel()
      setThrottled(value)
    } else {
      controller.update(value)
    }
  }, [controller, value, streaming])

  return streaming === false ? value : throttled
}
