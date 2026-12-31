import type { AgentDecisionRequest, AgentDecisionResponse } from './types/moonglass'

export const DECISION_REQUEST_PREFIX = 'MOONGLASS_DECISION_REQUEST:'
export const DECISION_RESPONSE_PREFIX = 'MOONGLASS_DECISION_RESPONSE:'

function parsePayload<T>(text: string, prefix: string): T | undefined {
  if (!text.includes(prefix)) return undefined
  const lines = text.split(/\r?\n/)
  for (const line of lines) {
    if (line.startsWith(prefix)) {
      try {
        return JSON.parse(line.slice(prefix.length)) as T
      } catch {
        return undefined
      }
    }
  }
  return undefined
}

export function parseDecisionRequest(text: string): AgentDecisionRequest | undefined {
  return parsePayload<AgentDecisionRequest>(text, DECISION_REQUEST_PREFIX)
}

export function parseDecisionResponse(text: string): AgentDecisionResponse | undefined {
  return parsePayload<AgentDecisionResponse>(text, DECISION_RESPONSE_PREFIX)
}

export function parseDecisionResponses(text: string): AgentDecisionResponse[] {
  if (!text.includes(DECISION_RESPONSE_PREFIX)) return []
  return text.split(/\r?\n/).flatMap((line) => {
    if (!line.startsWith(DECISION_RESPONSE_PREFIX)) return []
    try {
      return [JSON.parse(line.slice(DECISION_RESPONSE_PREFIX.length)) as AgentDecisionResponse]
    } catch {
      return []
    }
  })
}

export function serializeDecisionResponse(
  request: AgentDecisionRequest,
  selectedIds: string[],
  customText: string
): string {
  const response: AgentDecisionResponse = {
    requestId: request.id,
    selectedIds,
    customText: customText.trim() || undefined
  }
  const labels = selectedIds
    .map((id) => request.options.find((option) => option.id === id)?.label)
    .filter((label): label is string => Boolean(label))
  const summary = [
    `已完成决策「${request.title}」。`,
    labels.length > 0 ? `选择：${labels.join('、')}` : '未选择预设项。',
    response.customText ? `补充要求：${response.customText}` : ''
  ].filter(Boolean).join('\n')
  return `${DECISION_RESPONSE_PREFIX}${JSON.stringify(response)}\n${summary}`
}


export function serializeDecisionResponses(
  decisions: Array<{ request: AgentDecisionRequest; selectedIds: string[]; customText: string }>
): string {
  return decisions.map(({ request, selectedIds, customText }) =>
    serializeDecisionResponse(request, selectedIds, customText)
  ).join('\n\n')
}

/** 单选且恰有 1 个 recommended 选项时返回预选 id（仍需人工点提交确认红线）；多选或无唯一推荐返回空。 */
export function initialDecisionSelection(request: Pick<AgentDecisionRequest, 'mode' | 'options'>): string[] {
  if (request.mode !== 'single') return []
  const recommended = request.options.filter((option) => option.recommended === true)
  return recommended.length === 1 && recommended[0] ? [recommended[0].id] : []
}
