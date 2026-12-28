/** 命令面板与斜杠命令的纯过滤/匹配逻辑（无 React/DOM 依赖，便于单测） */

export interface SearchableCommandItem {
  id: string
  title: string
  subtitle?: string
  keywords?: readonly string[]
}

/** 子序列模糊匹配得分（非连续子序列给较低分） */
function fuzzySubsequenceScore(query: string, target: string): number {
  if (!query) return 0
  let qi = 0
  let firstIndex = -1
  let lastIndex = -1
  for (let ti = 0; ti < target.length && qi < query.length; ti += 1) {
    if (target[ti] === query[qi]) {
      if (firstIndex < 0) firstIndex = ti
      lastIndex = ti
      qi += 1
    }
  }
  if (qi !== query.length) return 0
  const span = lastIndex - firstIndex + 1
  return Math.max(1, 20 - (span - query.length) * 2 - Math.min(firstIndex, 10))
}

/** 单个 token 对条目的匹配分：ID/名称前缀 > 子串 > 关键词 > 子序列模糊匹配 */
function scoreToken(token: string, item: SearchableCommandItem): number {
  const lower = token.toLowerCase()
  const id = item.id.toLowerCase()
  const title = item.title.toLowerCase()
  const subtitle = item.subtitle?.toLowerCase() ?? ''
  if (id === lower || title === lower) return 120
  if (id.startsWith(lower)) return 100
  if (title.startsWith(lower)) return 90
  if (id.includes(lower)) return 70
  if (title.includes(lower)) return 60
  for (const keyword of item.keywords ?? []) {
    const kw = keyword.toLowerCase()
    if (kw === lower) return 85
    if (kw.startsWith(lower)) return 65
    if (kw.includes(lower)) return 45
  }
  if (subtitle.includes(lower)) return 30
  const fuzzy = Math.max(
    fuzzySubsequenceScore(lower, id),
    fuzzySubsequenceScore(lower, title)
  )
  return fuzzy > 0 ? fuzzy + 5 : 0
}

/** 支持中英文/关键词/ID 的多关键词模糊过滤；空查询原序返回 */
export function filterCommandItems<T extends SearchableCommandItem>(items: readonly T[], query: string): T[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return [...items]
  const scored: Array<{ item: T; score: number; index: number }> = []
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index]!
    let total = 0
    let matched = true
    for (const token of tokens) {
      const score = scoreToken(token, item)
      if (score <= 0) {
        matched = false
        break
      }
      total += score
    }
    if (matched) scored.push({ item, score: total, index })
  }
  scored.sort((a, b) => b.score - a.score || a.index - b.index)
  return scored.map((entry) => entry.item)
}

/** 输入是否为单行斜杠命令前缀；返回去掉前导 / 的查询串 */
export function getSlashCommandQuery(input: string): string | null {
  if (!input.startsWith('/') || input.includes('\n') || input.length > 80) return null
  const body = input.slice(1)
  if (/\s/.test(body)) return null
  return body
}

/** 斜杠命令匹配：命令名前缀优先，其次包含或关键词命中 */
export function filterSlashCommands<T extends { name: string; title: string; keywords?: readonly string[] }>(
  commands: readonly T[],
  input: string
): T[] {
  const query = getSlashCommandQuery(input)
  if (query === null) return []
  if (!query) return [...commands]
  const lower = query.toLowerCase()
  const scored: Array<{ cmd: T; rank: number; index: number }> = []
  commands.forEach((cmd, index) => {
    const name = cmd.name.toLowerCase()
    let rank = -1
    if (name === lower) rank = 100
    else if (name.startsWith(lower)) rank = 80
    else if (name.includes(lower)) rank = 50
    else {
      for (const kw of cmd.keywords ?? []) {
        if (kw.toLowerCase().includes(lower)) { rank = Math.max(rank, 30) }
      }
      if (rank < 0 && cmd.title.toLowerCase().includes(lower)) rank = 20
    }
    if (rank >= 0) scored.push({ cmd, rank, index })
  })
  scored.sort((a, b) => b.rank - a.rank || a.index - b.index)
  return scored.map((entry) => entry.cmd)
}
