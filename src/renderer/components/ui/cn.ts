/**
 * 类名合并工具：过滤假值后用空格拼接，避免引入 clsx 依赖。
 */
export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}
