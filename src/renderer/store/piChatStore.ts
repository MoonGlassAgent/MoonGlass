import { create } from 'zustand'
import type { AgentUiMessage, ImageAttachment } from '@shared/types'
import type { PiChatControlDecision, PiChatDeploymentInfo, PiChatEventPayload, PiChatL3Mode, PiChatRestartRequest, PiChatSessionSummary, PiChatStateSnapshot, PiChatWorkspaceShortcut } from '@shared/pi-chat'
import { parseDecisionResponse, parseDecisionResponses } from '@shared/agent-interaction'
import { t } from '../i18n/index.ts'
import { createBatchedStreamingEventApplier, nextChatMessageId, trimChatMessages } from './streamingChatCore.ts'

interface PiChatStoreState {
  activeSessionId: string | null
  sessions: PiChatSessionSummary[]
  providersReady: boolean
  apiAvailable: boolean
  defaultCwd: string
  deployment: PiChatDeploymentInfo
  workspaceShortcuts: PiChatWorkspaceShortcut[]
  restartRequest: PiChatRestartRequest | null
  messages: AgentUiMessage[]
  streaming: boolean
  aborting: boolean
  loading: boolean
  error: string
  streamTargetId: string | null
  refresh: () => Promise<void>
  select: (sessionId: string) => Promise<void>
  create: (input?: { title?: string; cwd?: string }) => Promise<void>
  rename: (title: string) => Promise<void>
  setCwd: (cwd: string) => Promise<void>
  remove: (sessionId: string) => Promise<void>
  send: (text: string, images?: ImageAttachment[]) => Promise<void>
  submitDecision: (text: string, decision?: PiChatControlDecision) => Promise<void>
  abort: () => Promise<void>
  setModel: (providerId: string, modelId: string) => Promise<void>
  compact: () => Promise<void>
  setFreeMode: (freeMode: boolean) => Promise<void>
  setL3: (enabled: boolean, mode?: PiChatL3Mode) => Promise<void>
  respondRestart: (approved: boolean) => Promise<void>
}

let subscribed = false
let restartSubscribed = false
let unsubscribeEvent: (() => void) | null = null
let unsubscribeRestart: (() => void) | null = null
let requestSequence = 0
const streamingEvents = createBatchedStreamingEventApplier('pi-chat')
const nextId = (): string => nextChatMessageId('pi-chat')
const trimMessages = trimChatMessages

function updateRunning(sessions: PiChatSessionSummary[], sessionId: string, isRunning: boolean): PiChatSessionSummary[] {
  return sessions.map((session) => session.id === sessionId ? { ...session, isRunning } : session)
}


if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    unsubscribeEvent?.()
    unsubscribeRestart?.()
    unsubscribeEvent = null
    unsubscribeRestart = null
    subscribed = false
    restartSubscribed = false
    streamingEvents.dispose()
  })
}

export const usePiChatStore = create<PiChatStoreState>((set, get) => {
  const pushError = (error: unknown, inConversation = false): void => {
    const message = error instanceof Error ? error.message : String(error)
    set((state) => ({
      error: inConversation ? state.error : message,
      streaming: false,
      aborting: false,
      streamTargetId: null,
      messages: inConversation
        ? trimMessages([...state.messages, { id: nextId(), role: 'assistant', text: message, isError: true, timestamp: Date.now() }])
        : state.messages
    }))
  }

  const applySnapshot = (snapshot: PiChatStateSnapshot, messages?: AgentUiMessage[]): void => {
    streamingEvents.clear()
    const active = snapshot.sessions.find((session) => session.id === snapshot.activeSessionId)
    set((state) => ({
      activeSessionId: snapshot.activeSessionId,
      sessions: snapshot.sessions,
      providersReady: snapshot.providersReady,
      defaultCwd: snapshot.defaultCwd,
      deployment: snapshot.deployment,
      workspaceShortcuts: snapshot.workspaceShortcuts,
      restartRequest: snapshot.restartRequest,
      streaming: active?.isRunning ?? false,
      messages: messages ?? state.messages,
      streamTargetId: null
    }))
  }

  const refreshState = async (): Promise<void> => {
    const snapshot = await window.moonglass.piChat.getState()
    const activeId = get().activeSessionId
    applySnapshot(snapshot)
    if (activeId !== snapshot.activeSessionId && snapshot.activeSessionId) {
      const messages = await window.moonglass.piChat.getMessages(snapshot.activeSessionId)
      if (get().activeSessionId === snapshot.activeSessionId) set({ messages })
    }
  }

  const handleEvent = (payload: PiChatEventPayload): void => {
    const activeId = get().activeSessionId
    if (payload.event.type === 'agent-start' || payload.event.type === 'agent-settled' || payload.event.type === 'error') {
      set((state) => ({ sessions: updateRunning(state.sessions, payload.sessionId, payload.event.type === 'agent-start') }))
    }
    if (payload.sessionId !== activeId) return
    streamingEvents.apply(set, payload.event)
    if (payload.event.type === 'agent-settled') void refreshState().catch(() => undefined)
  }

  const ensureSubscription = (): void => {
    if (!subscribed) {
      unsubscribeEvent = window.moonglass.piChat.onEvent(handleEvent)
      subscribed = true
    }
    if (!restartSubscribed) {
      unsubscribeRestart = window.moonglass.piChat.onRestartRequested((request) => set({ restartRequest: request }))
      restartSubscribed = true
    }
  }

  return {
    activeSessionId: null,
    sessions: [],
    providersReady: false,
    apiAvailable: true,
    defaultCwd: '',
    deployment: { deploymentMode: 'packaged', sourceRoot: null, gitAvailable: false, freeMode: false, l3Enabled: false, l3Mode: 'direct' },
    workspaceShortcuts: [],
    restartRequest: null,
    messages: [],
    streaming: false,
    aborting: false,
    loading: false,
    error: '',
    streamTargetId: null,

    refresh: async () => {
      if (!window.moonglass.piChat) {
        set({ apiAvailable: false, providersReady: false, loading: false, error: t('piChat.restartRequired') })
        return
      }
      ensureSubscription()
      const request = ++requestSequence
      set({ apiAvailable: true, loading: true, error: '' })
      try {
        const snapshot = await window.moonglass.piChat.getState()
        if (request !== requestSequence) return
        const messages = snapshot.activeSessionId ? await window.moonglass.piChat.getMessages(snapshot.activeSessionId) : []
        if (request !== requestSequence) return
        applySnapshot(snapshot, messages)
      } catch (error) {
        if (request === requestSequence) pushError(error)
      } finally {
        if (request === requestSequence) set({ loading: false })
      }
    },

    select: async (sessionId) => {
      if (get().activeSessionId === sessionId) return
      const request = ++requestSequence
      set({ loading: true, error: '', messages: [], streamTargetId: null })
      try {
        const snapshot = await window.moonglass.piChat.selectSession(sessionId)
        const messages = await window.moonglass.piChat.getMessages(sessionId)
        if (request !== requestSequence) return
        applySnapshot(snapshot, messages)
      } catch (error) {
        pushError(error)
      } finally {
        if (request === requestSequence) set({ loading: false })
      }
    },

    create: async (input) => {
      if (!window.moonglass.piChat) {
        set({ apiAvailable: false, providersReady: false, error: t('piChat.restartRequired') })
        return
      }
      set({ error: '' })
      try {
        await window.moonglass.piChat.createSession(input)
        ++requestSequence
        const snapshot = await window.moonglass.piChat.getState()
        applySnapshot(snapshot, [])
      } catch (error) {
        pushError(error)
      }
    },

    rename: async (title) => {
      const sessionId = get().activeSessionId
      if (!sessionId) return
      try {
        const updated = await window.moonglass.piChat.renameSession(sessionId, title)
        set((state) => ({ sessions: state.sessions.map((session) => session.id === sessionId ? updated : session), error: '' }))
      } catch (error) {
        pushError(error)
      }
    },

    setCwd: async (cwd) => {
      const sessionId = get().activeSessionId
      if (!sessionId) return
      try {
        const updated = await window.moonglass.piChat.setCwd(sessionId, cwd)
        set((state) => ({ sessions: state.sessions.map((session) => session.id === sessionId ? updated : session), error: '' }))
      } catch (error) {
        pushError(error)
        throw error
      }
    },

    remove: async (sessionId) => {
      try {
        const snapshot = await window.moonglass.piChat.deleteSession(sessionId)
        ++requestSequence
        const messages = snapshot.activeSessionId ? await window.moonglass.piChat.getMessages(snapshot.activeSessionId) : []
        applySnapshot(snapshot, messages)
      } catch (error) {
        pushError(error)
      }
    },

    send: async (text, images) => {
      const { activeSessionId: sessionId, streaming } = get()
      if (!sessionId || streaming || (!text.trim() && !images?.length)) return
      const userMessage: AgentUiMessage = {
        id: nextId(), role: 'user', text: text.trim(), timestamp: Date.now(), images: images?.length ? images : undefined,
        decisionResponse: parseDecisionResponse(text), decisionResponses: parseDecisionResponses(text)
      }
      set((state) => ({
        messages: trimMessages([...state.messages, userMessage]),
        sessions: updateRunning(state.sessions, sessionId, true),
        streaming: true,
        error: '',
        streamTargetId: null
      }))
      try {
        await window.moonglass.piChat.prompt(sessionId, text, images)
        if (get().activeSessionId !== sessionId) return
        const [snapshot, messages] = await Promise.all([
          window.moonglass.piChat.getState(),
          window.moonglass.piChat.getMessages(sessionId)
        ])
        if (get().activeSessionId === sessionId) applySnapshot(snapshot, messages)
      } catch (error) {
        if (get().activeSessionId === sessionId && get().streaming) pushError(error, true)
      }
    },

    abort: async () => {
      const { activeSessionId: sessionId, aborting } = get()
      if (!sessionId || aborting) return
      streamingEvents.clear()
      set({ aborting: true })
      try {
        await window.moonglass.piChat.abort(sessionId)
        set((state) => ({ streaming: false, aborting: false, streamTargetId: null, sessions: updateRunning(state.sessions, sessionId, false) }))
      } catch (error) {
        pushError(error, true)
      }
    },

    setModel: async (providerId, modelId) => {
      const sessionId = get().activeSessionId
      if (!sessionId) return
      try {
        const updated = await window.moonglass.piChat.setModel(sessionId, providerId, modelId)
        set((state) => ({ sessions: state.sessions.map((session) => session.id === sessionId ? updated : session), error: '' }))
      } catch (error) {
        pushError(error, true)
        throw error
      }
    },

    compact: async () => {
      const sessionId = get().activeSessionId
      if (!sessionId || get().streaming) return
      try {
        await window.moonglass.piChat.compact(sessionId)
        const messages = await window.moonglass.piChat.getMessages(sessionId)
        if (get().activeSessionId === sessionId) set({ messages, error: '' })
      } catch (error) {
        pushError(error, true)
        throw error
      }
    },

    setFreeMode: async (freeMode) => {
      try {
        const snapshot = await window.moonglass.piChat.setFreeMode(freeMode)
        const messages = snapshot.activeSessionId ? await window.moonglass.piChat.getMessages(snapshot.activeSessionId) : []
        applySnapshot(snapshot, messages)
        set({ error: '' })
      } catch (error) {
        pushError(error)
        throw error
      }
    },

    setL3: async (enabled, mode) => {
      try {
        const snapshot = await window.moonglass.piChat.setL3(enabled, mode)
        applySnapshot(snapshot)
        set({ error: '' })
      } catch (error) {
        pushError(error)
        throw error
      }
    },

    submitDecision: async (text, decision) => {
      try {
        if (decision) await window.moonglass.piChat.respondControlAction(decision.approvalId, decision.approved)
        await get().send(text)
      } catch (error) {
        pushError(error)
      }
    },

    respondRestart: async (approved) => {
      const request = get().restartRequest
      if (!request) return
      try {
        const snapshot = await window.moonglass.piChat.respondRestart(request.id, approved)
        applySnapshot(snapshot)
      } catch (error) {
        pushError(error)
        throw error
      }
    }
  }
})
