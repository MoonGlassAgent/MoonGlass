import type { AgentStreamEvent, AgentUiMessage } from '@shared/types'
import { parseDecisionResponse, parseDecisionResponses } from '@shared/agent-interaction'
import { t } from '../i18n'

export interface StreamingChatState {
  messages: AgentUiMessage[]
  streaming: boolean
  aborting: boolean
  streamTargetId: string | null
}

export type StreamingSet = (updater: (state: StreamingChatState) => Partial<StreamingChatState>) => void

let messageSequence = 0

export function nextChatMessageId(prefix: string): string {
  return `${prefix}-${Date.now()}-${++messageSequence}`
}

export function trimChatMessages(messages: AgentUiMessage[]): AgentUiMessage[] {
  return messages.length > 320 ? messages.slice(-320) : messages
}

function appendStream(current: string, delta: string): string {
  const combined = current + delta
  return combined.length > 120_000
    ? `${t('chat.streamFolded')}\n${combined.slice(-120_000)}`
    : combined
}

function findLastMessageIndex(messages: AgentUiMessage[], predicate: (message: AgentUiMessage) => boolean): number {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (predicate(messages[index]!)) return index
  }
  return -1
}

const TOOL_RUNNING_TEXTS = new Set(['执行中…', 'Running…'])

function isToolRunningText(value: string): boolean {
  return TOOL_RUNNING_TEXTS.has(value) || value === t('chat.toolRunning')
}

export function applyStreamingEvent(
  set: StreamingSet,
  event: AgentStreamEvent,
  idPrefix: string
): void {
  const nextId = (): string => nextChatMessageId(idPrefix)
  switch (event.type) {
    case 'agent-start':
      set(() => ({ streaming: true, aborting: false, streamTargetId: null }))
      break
    case 'agent-settled':
      set(() => ({ streaming: false, aborting: false, streamTargetId: null }))
      break
    case 'user-message':
      set((state) => ({
        messages: trimChatMessages([...state.messages, {
          id: nextId(), role: 'user', text: event.text.trim(), timestamp: Date.now(), images: event.images,
          decisionResponse: parseDecisionResponse(event.text), decisionResponses: parseDecisionResponses(event.text)
        }])
      }))
      break
    case 'text-delta':
      set((state) => {
        if (state.streamTargetId && state.messages.at(-1)?.id === state.streamTargetId) {
          const last = state.messages.at(-1)!
          return { messages: [...state.messages.slice(0, -1), { ...last, text: appendStream(last.text, event.delta) }] }
        }
        const message: AgentUiMessage = { id: nextId(), role: 'assistant', text: event.delta, timestamp: Date.now() }
        return { messages: trimChatMessages([...state.messages, message]), streamTargetId: message.id }
      })
      break
    case 'thinking-delta':
      set((state) => {
        if (state.streamTargetId && state.messages.at(-1)?.id === state.streamTargetId && state.messages.at(-1)?.role === 'assistant') {
          const last = state.messages.at(-1)!
          return {
            messages: [...state.messages.slice(0, -1), { ...last, thinking: appendStream(last.thinking ?? '', event.delta) }]
          }
        }
        const message: AgentUiMessage = { id: nextId(), role: 'assistant', text: '', thinking: event.delta, timestamp: Date.now() }
        return { messages: trimChatMessages([...state.messages, message]), streamTargetId: message.id }
      })
      break
    case 'tool-start':
      set((state) => ({
        streamTargetId: null,
        messages: trimChatMessages([...state.messages, {
          id: nextId(), role: 'tool', toolName: event.toolName, toolCallId: event.toolCallId,
          toolInput: event.input, text: t('chat.toolRunning'), timestamp: Date.now()
        }])
      }))
      break
    case 'tool-update':
      set((state) => {
        const index = findLastMessageIndex(state.messages, (message) => message.role === 'tool' && (
          message.toolCallId ? message.toolCallId === event.toolCallId : message.toolName === event.toolName
        ))
        if (index < 0) return {}
        const target = state.messages[index]!
        const base = isToolRunningText(target.text) ? '' : target.text
        const text = `${base}${base ? '\n' : ''}${event.text}` || t('chat.toolRunning')
        return { messages: state.messages.map((message, itemIndex) => itemIndex === index ? { ...message, text } : message) }
      })
      break
    case 'tool-end':
      set((state) => {
        const output = event.output || (event.isError ? t('chat.toolFailedOutput') : t('chat.toolNoOutput'))
        const index = findLastMessageIndex(state.messages, (message) => message.role === 'tool' && isToolRunningText(message.text) && (
          message.toolCallId ? message.toolCallId === event.toolCallId : message.toolName === event.toolName
        ))
        if (index < 0) {
          return {
            streamTargetId: null,
            messages: trimChatMessages([...state.messages, {
              id: nextId(), role: 'tool', toolName: event.toolName, toolCallId: event.toolCallId,
              text: output, isError: event.isError, timestamp: Date.now(), decisionRequest: event.decisionRequest
            }])
          }
        }
        return {
          messages: state.messages.map((message, itemIndex) => itemIndex === index
            ? { ...message, text: output, isError: event.isError, decisionRequest: event.decisionRequest }
            : message)
        }
      })
      break
    case 'status':
      set((state) => ({
        messages: trimChatMessages([...state.messages, { id: nextId(), role: 'assistant', text: event.message, timestamp: Date.now() }])
      }))
      break
    case 'error':
      set((state) => ({
        streaming: false,
        streamTargetId: null,
        messages: trimChatMessages([...state.messages, {
          id: nextId(), role: 'assistant', text: event.message, isError: true, timestamp: Date.now()
        }])
      }))
      break
  }
}

function applyDeltaBatch(
  set: StreamingSet,
  deltas: Array<{ type: 'text' | 'thinking'; delta: string }>,
  idPrefix: string
): void {
  if (deltas.length === 0) return
  set((state) => {
    let messages = state.messages
    let targetId = state.streamTargetId
    if (!targetId || messages.at(-1)?.id !== targetId || messages.at(-1)?.role !== 'assistant') {
      const message: AgentUiMessage = { id: nextChatMessageId(idPrefix), role: 'assistant', text: '', timestamp: Date.now() }
      messages = trimChatMessages([...messages, message])
      targetId = message.id
    }
    let last = messages.at(-1)!
    for (const event of deltas) {
      last = event.type === 'text'
        ? { ...last, text: appendStream(last.text, event.delta) }
        : { ...last, thinking: appendStream(last.thinking ?? '', event.delta) }
    }
    return { messages: [...messages.slice(0, -1), last], streamTargetId: targetId }
  })
}

export function createBatchedStreamingEventApplier(idPrefix: string): {
  apply: (set: StreamingSet, event: AgentStreamEvent) => void
  clear: () => void
  dispose: () => void
} {
  const pending = {
    text: '',
    thinking: '',
    order: [] as Array<'text' | 'thinking'>,
    timer: null as ReturnType<typeof setTimeout> | null
  }
  const clear = (): void => {
    if (pending.timer) clearTimeout(pending.timer)
    pending.timer = null
    pending.text = ''
    pending.thinking = ''
    pending.order = []
  }
  const flush = (set: StreamingSet): void => {
    if (pending.timer) clearTimeout(pending.timer)
    pending.timer = null
    const deltas = pending.order.map((type) => ({ type, delta: type === 'text' ? pending.text : pending.thinking }))
    pending.text = ''
    pending.thinking = ''
    pending.order = []
    applyDeltaBatch(set, deltas, idPrefix)
  }
  return {
    apply: (set, event) => {
      if (event.type !== 'text-delta' && event.type !== 'thinking-delta') {
        flush(set)
        applyStreamingEvent(set, event, idPrefix)
        return
      }
      const type = event.type === 'text-delta' ? 'text' : 'thinking'
      if (pending[type].length === 0) pending.order.push(type)
      pending[type] += event.delta
      if (!pending.timer) pending.timer = setTimeout(() => flush(set), 32)
    },
    clear,
    dispose: clear
  }
}
