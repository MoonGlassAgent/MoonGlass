import type { ChatContextChip } from './hostBridge'

/** 结构化上下文芯片去重键：优先按 entityUri，否则按 kind+label+snippet */
export function contextChipKey(chip: ChatContextChip): string {
  if (chip.entityUri?.trim()) return `uri:${chip.entityUri.trim()}`
  return `meta:${chip.kind}:${chip.label}:${chip.snippet ?? ''}`
}

export function isChatContextChip(value: unknown): value is ChatContextChip {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const candidate = value as Partial<ChatContextChip>
  const hasLabel = typeof candidate.label === 'string' && candidate.label.trim().length > 0
  const hasUri = typeof candidate.entityUri === 'string' && candidate.entityUri.trim().startsWith('mg://')
  return Boolean((hasLabel || hasUri) && typeof candidate.kind === 'string')
}

/** 去重追加芯片；已存在相同引用时保持原数组不变 */
export function appendUniqueContextChip(
  current: readonly ChatContextChip[],
  chip: ChatContextChip
): ChatContextChip[] {
  const normalized: ChatContextChip = {
    ...chip,
    label: chip.label.trim() || chip.entityUri || chip.kind
  }
  const key = contextChipKey(normalized)
  if (current.some((item) => contextChipKey(item) === key)) return [...current]
  return [...current, normalized]
}

/** 发送前将芯片序列化为清晰的结构化上下文引用块（中文提示词约束） */
export function serializeChatContextChips(chips: readonly ChatContextChip[], input: string): string {
  const trimmedInput = input.trim()
  if (chips.length === 0) return input
  const lines = chips.map((chip, index) => {
    const parts = [`${index + 1}. [${chip.kind}] ${chip.label}`]
    if (chip.entityUri) parts.push(`URI: ${chip.entityUri}`)
    if (chip.metadata) {
      for (const [key, value] of Object.entries(chip.metadata)) {
        if (value === undefined || value === null || typeof value === 'object') continue
        parts.push(`${key}: ${String(value)}`)
      }
    }
    if (chip.snippet?.trim()) {
      const snippet = chip.snippet.trim()
      parts.push(`\n   上下文片段：${snippet.length > 2000 ? `${snippet.slice(0, 2000)}…` : snippet}`)
    }
    return parts.join(' | ')
  })
  return `【上下文引用】（来自工作台插件画布的结构化引用，请结合 mg:// 定位与片段分析）\n${lines.join('\n')}\n\n【用户输入】\n${trimmedInput || '请分析以上上下文引用。'}`
}
