import { type AgentSessionStats } from '@shared/types'
import { t } from '../../i18n'

/**
 * 聊天输入框事件诊断（排查间歇性"无法键入"）：
 * localStorage 置 moonglass:chat-input-debug=1 并刷新后，把组合输入(IME)/按键/
 * 输入/焦点/disabled 变化/长任务打到 console。取证后删除该 flag 即可关闭。
 */
export function chatInputDebug(event: string, detail?: unknown): void {
  if (localStorage.getItem('moonglass:chat-input-debug') !== '1') return
  console.log(`[chat-input] ${new Date().toISOString().slice(11, 23)} ${event}`, detail ?? '')
}

/** 长任务观察（仅在诊断 flag 开启时安装，随组件卸载清理） */
export function installChatInputDebugObservers(textarea: HTMLTextAreaElement): (() => void) | null {
  if (localStorage.getItem('moonglass:chat-input-debug') !== '1') return null
  let lastDisabled = textarea.disabled
  const mutation = new MutationObserver(() => {
    if (textarea.disabled !== lastDisabled) {
      lastDisabled = textarea.disabled
      chatInputDebug('disabled-flap', { disabled: textarea.disabled })
    }
  })
  mutation.observe(textarea, { attributes: true, attributeFilter: ['disabled'] })
  let perf: PerformanceObserver | null = null
  try {
    perf = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) chatInputDebug('longtask', { ms: Math.round(entry.duration) })
    })
    perf.observe({ entryTypes: ['longtask'] })
  } catch { /* 环境不支持 longtask 观察 */ }
  return () => { mutation.disconnect(); perf?.disconnect() }
}

export function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}k`
  return String(value)
}

/** 解析用户输入的上下文上限：支持 131072 / 128k / 1M 写法；无效返回 null */
export function parseTokenCountInput(raw: string): number | null {
  const match = raw.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*([km])?$/)
  if (!match) return null
  const value = Number(match[1]) * (match[2] === 'm' ? 1_000_000 : match[2] === 'k' ? 1_000 : 1)
  if (!Number.isFinite(value) || value < 1024 || value > 10_000_000) return null
  return Math.round(value)
}

export function statsTitle(stats: AgentSessionStats): string {
  const tokens = stats.tokens ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
  const lines = [
    t('chat.stats.inputTokens', { value: (tokens.input ?? 0).toLocaleString() }),
    t('chat.stats.outputTokens', { value: (tokens.output ?? 0).toLocaleString() })
  ]
  if (tokens.cacheRead) lines.push(t('chat.stats.cacheRead', { value: tokens.cacheRead.toLocaleString() }))
  if (tokens.cacheWrite) lines.push(t('chat.stats.cacheWrite', { value: tokens.cacheWrite.toLocaleString() }))
  lines.push(t('chat.stats.sessionTotal', { value: (tokens.total ?? 0).toLocaleString() }))
  if (stats.contextWindowStatus === 'verified') lines.push(t('chat.stats.contextVerified', { source: stats.contextWindowSource ?? t('chat.stats.sourceOfficial') }))
  if (stats.contextWindowStatus === 'estimated') lines.push(t('chat.stats.contextEstimated', { source: stats.contextWindowSource ?? t('chat.stats.sourcePendingReview') }))
  if (stats.contextWindowStatus === 'custom') lines.push(t('chat.stats.contextCustom', { value: formatTokens(stats.contextWindowOverride ?? 0) }))
  if (stats.contextWindowStatus === 'unknown') lines.push(t('chat.stats.contextUnknown'))
  if (typeof stats.cost === 'number' && stats.cost > 0) lines.push(t('chat.stats.estimatedCost', { value: stats.cost.toFixed(4) }))
  lines.push(t('chat.stats.messageCounts', { user: stats.userMessages ?? 0, assistant: stats.assistantMessages ?? 0, tool: stats.toolCalls ?? 0 }))
  return lines.join('\n')
}
