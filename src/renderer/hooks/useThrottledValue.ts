import { useEffect, useState } from 'react'

export function useThrottledValue<T>(value: T, delayMs: number): T {
  const [throttled, setThrottled] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setThrottled(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])
  return throttled
}
