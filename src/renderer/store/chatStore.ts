/**
 * Agent 对话状态（zustand）
 *
 * 按项目维护消息列表与流式状态；订阅主进程 agent:event 推送，
 * 将流式 delta 累加到最后一条 assistant 消息。
 */

import { create } from 'zustand'
import type { AgentEventPayload, AgentSessionInfo, AgentUiMessage, ImageAttachment } from '@shared/types'
import { isBackgroundSessionNotice, shouldApplyAgentEvent } from '@shared/agent-event-routing'
import { createBatchedStreamingEventApplier, nextChatMessageId, trimChatMessages } from './streamingChatCore.ts'
import { t } from '../i18n'

interface ChatState {
  projectId: string | null
  sessionInfo: AgentSessionInfo | null
  messages: AgentUiMessage[]
  /** 已加载到内存的消息历史所属 `${projectId}:${sessionName}` 键 */
  messagesLoadedFor: string | null
  streaming: boolean
  aborting: boolean
  /** 当前流式累加目标消息 id（text-delta 追加到这条消息上） */
  streamTargetId: string | null

  ensure: (projectId: string) => Promise<void>
  send: (text: string, images?: ImageAttachment[], targetProjectId?: string) => Promise<void>
  /** 发送并等待该轮 Agent settled；失败向调用方抛出，供编排与工作流动作使用。 */
  sendAndWait: (text: string, images?: ImageAttachment[], targetProjectId?: string) => Promise<void>
  abort: (targetProjectId?: string) => Promise<void>
  setModel: (providerId: string, modelId: string, targetProjectId?: string) => Promise<void>
  createParallel: (name?: string, targetProjectId?: string) => Promise<void>
  /** 开启任务粒度会话（M1）：新任务会话成为前台，零历史继承。title 为任务标题。 */
  startTask: (title?: string, targetProjectId?: string) => Promise<void>
  /** 上下文占用引导动作（M2 §3.3）：压缩当前会话保留摘要后，以同主题开新任务会话。 */
  finishAndStartTask: (targetProjectId?: string) => Promise<void>
  compactSession: (targetProjectId?: string) => Promise<void>
  restartSessionFresh: (targetProjectId?: string) => Promise<void>
  /** 阶段 purge 后仅清空前端状态；下一次输入时再懒启动空白会话。 */
  clearAfterPhasePurge: (targetProjectId?: string) => void
  switchSession: (name: string, targetProjectId?: string) => Promise<void>
  closeSession: (name: string, targetProjectId?: string) => Promise<void>
}

let eventSubscribed = false
let unsubscribeEvent: (() => void) | null = null
let ensureSeq = 0
let viewRequestSeq = 0
const streamingEvents = createBatchedStreamingEventApplier('ui')
const nextId = (): string => nextChatMessageId('ui')
const trimMessages = trimChatMessages
/** ensureSession IPC 的在飞去重：并发 ensure 共享同一 Promise，后到的调用等同一个初始化结果 */
const pendingAgentEnsures = new Map<string, Promise<AgentSessionInfo>>()
const ensureAgentSession = (projectId: string): Promise<AgentSessionInfo> => {
  const pending = pendingAgentEnsures.get(projectId)
  if (pending) return pending
  const task = window.moonglass.agent.ensureSession(projectId)
  pendingAgentEnsures.set(projectId, task)
  const clear = (): void => {
    if (pendingAgentEnsures.get(projectId) === task) pendingAgentEnsures.delete(projectId)
  }
  task.then(clear, clear)
  return task
}

const historyKey = (projectId: string, sessionName: string): string => `${projectId}:${sessionName}`
/** 按 `${projectId}:${sessionName}` 单飞去重全量历史请求；并发 ensure/switchSession/session-changed 共享同一 Promise。 */
const inFlightHistory = new Map<string, Promise<AgentUiMessage[]>>()
const loadHistoryShared = (projectId: string, sessionName: string): Promise<AgentUiMessage[]> => {
  const key = historyKey(projectId, sessionName)
  const pending = inFlightHistory.get(key)
  if (pending) return pending
  const task = window.moonglass.agent.getMessages(projectId)
  inFlightHistory.set(key, task)
  const clear = (): void => {
    if (inFlightHistory.get(key) === task) inFlightHistory.delete(key)
  }
  task.then(clear, clear)
  return task
}

/** 快照与加载期间到达的实时消息合并：按 id 保留实时版本并追加新消息，避免空数组启发式丢历史。 */
export function mergeHistorySnapshot(snapshot: AgentUiMessage[], live: AgentUiMessage[]): AgentUiMessage[] {
  if (live.length === 0) return snapshot
  const merged = [...snapshot]
  const indexById = new Map(snapshot.map((message, index) => [message.id, index]))
  for (const message of live) {
    const index = indexById.get(message.id)
    if (index !== undefined) merged[index] = message
    else {
      indexById.set(message.id, merged.length)
      merged.push(message)
    }
  }
  return merged
}

export const useChatStore = create<ChatState>((set, get) => {
  const syncSession = (info: AgentSessionInfo): void => {
    const key = historyKey(info.projectId, info.sessionName)
    const before = get()
    if (before.projectId === info.projectId && before.sessionInfo?.sessionName === info.sessionName && before.messagesLoadedFor === key) {
      set({ sessionInfo: info, streaming: info.isStreaming })
      return
    }
    const requestSeq = ++viewRequestSeq
    streamingEvents.clear()
    const sessionChanged = before.projectId !== info.projectId || before.sessionInfo?.sessionName !== info.sessionName
    set((state) => ({
      sessionInfo: info,
      messages: sessionChanged ? [] : state.messages,
      streaming: info.isStreaming,
      aborting: false,
      streamTargetId: null,
      messagesLoadedFor: null
    }))
    void loadHistoryShared(info.projectId, info.sessionName).then((messages) => {
      const current = get()
      if (requestSeq !== viewRequestSeq || current.projectId !== info.projectId || current.sessionInfo?.sessionName !== info.sessionName) return
      set((state) => ({ messages: mergeHistorySnapshot(messages, state.messages), messagesLoadedFor: key }))
    }).catch((error) => {
      if (requestSeq === viewRequestSeq && get().projectId === info.projectId && get().sessionInfo?.sessionName === info.sessionName) pushError(set, error)
    })
  }

  const handleEvent = (payload: AgentEventPayload): void => {
    const { projectId, sessionInfo } = get()
    if (payload.projectId !== projectId) return
    if (payload.event.type === 'session-changed') {
      syncSession(payload.event.info)
      return
    }
    // 事件按会话路由：只有当前活动会话的流式事件进入聊天面板；
    // 切走后仍在后台运行的会话（阶段切换挂后台、VERIF 批次）只放行 status 通知。
    if (!shouldApplyAgentEvent(payload, sessionInfo?.sessionName)) return
    streamingEvents.apply(set, payload.event)
    // 后台会话的 status 通知（如"XX 阶段的后台任务已完成"）：
    // 顺带刷新会话信息，让阶段栏的后台运行标记及时消失
    if (isBackgroundSessionNotice(payload, sessionInfo?.sessionName)) {
      ensureAgentSession(projectId)
        .then((info) => { if (get().projectId === projectId) set({ sessionInfo: info }) })
        .catch(() => undefined)
    }
  }

  const isCurrentProject = (targetId: string): boolean => get().projectId === targetId

  const dispatchPrompt = async (
    text: string,
    images: ImageAttachment[] | undefined,
    propagateError: boolean,
    targetProjectId?: string
  ): Promise<void> => {
    const projectId = targetProjectId ?? get().projectId
    if (!projectId) throw new Error(t('chat.sessionNoProject'))
    if (!text.trim() && !images?.length) return
    const viewingTarget = isCurrentProject(projectId)
    if (viewingTarget && get().streaming) throw new Error(t('chat.sessionBusy'))
    let sessionInfo = viewingTarget ? get().sessionInfo : null
    if (!sessionInfo) {
      sessionInfo = await ensureAgentSession(projectId)
      if (sessionInfo.isStreaming) throw new Error(t('chat.sessionBusy'))
      if (sessionInfo.providersReady && isCurrentProject(projectId)) {
        const history = await loadHistoryShared(projectId, sessionInfo.sessionName)
        if (isCurrentProject(projectId)) {
          set({ sessionInfo, messages: history, streaming: false, streamTargetId: null, messagesLoadedFor: historyKey(projectId, sessionInfo.sessionName) })
        }
      }
    } else {
      // 发送前强制对齐会话阶段指纹：阶段可能刚被一键托管等流程推进，
      // ensureSession 幂等——阶段未变是廉价校验，阶段已变会切换到目标阶段会话
      const aligned = await ensureAgentSession(projectId)
      if (aligned.isStreaming) throw new Error(t('chat.sessionBusy'))
      if (aligned.sessionName !== sessionInfo.sessionName || aligned.phase !== sessionInfo.phase) {
        const history = aligned.providersReady && isCurrentProject(projectId)
          ? await loadHistoryShared(projectId, aligned.sessionName)
          : []
        if (isCurrentProject(projectId)) {
          set({ sessionInfo: aligned, messages: history, streaming: false, streamTargetId: null, messagesLoadedFor: historyKey(projectId, aligned.sessionName) })
        }
        sessionInfo = aligned
      }
    }
    if (!sessionInfo?.providersReady) throw new Error(t('chat.sessionNotReady'))
    if (isCurrentProject(projectId)) {
      set({ streaming: true, streamTargetId: null })
    }
    try {
      await window.moonglass.agent.prompt(projectId, text.trim(), images)
    } catch (err) {
      // 主进程的 error 事件通常已写入消息；仅在仍停留在同一项目且事件尚未到达时补充一次。
      if (isCurrentProject(projectId) && !get().aborting && get().streaming) pushError(set, err)
      if (propagateError) throw err
    }
  }

  return {
    projectId: null,
    sessionInfo: null,
    messages: [],
    messagesLoadedFor: null,
    streaming: false,
    aborting: false,
    streamTargetId: null,

    ensure: async (projectId) => {
      const requestSeq = ++viewRequestSeq
      if (!eventSubscribed) {
        unsubscribeEvent = window.moonglass.agent.onEvent(handleEvent)
        eventSubscribed = true
      }
      if (get().projectId !== projectId) {
        streamingEvents.clear()
        set({ projectId, sessionInfo: null, messages: [], messagesLoadedFor: null, streaming: false, aborting: false, streamTargetId: null })
      } else if (get().sessionInfo?.providersReady === false) {
        set({ sessionInfo: null })
      }
      let info: AgentSessionInfo
      try {
        info = await ensureAgentSession(projectId)
      } catch (err) {
        if (requestSeq !== viewRequestSeq || get().projectId !== projectId) return
        set({ projectId, sessionInfo: null, messages: [], messagesLoadedFor: null, streaming: false, streamTargetId: null })
        pushError(set, err)
        return
      }
      if (requestSeq !== viewRequestSeq || get().projectId !== projectId) return
      if (!info.providersReady) {
        set({ projectId, sessionInfo: info, messages: [], messagesLoadedFor: null, streaming: false, streamTargetId: null })
        return
      }
      const key = historyKey(projectId, info.sessionName)
      if (get().sessionInfo?.sessionName === info.sessionName && get().messagesLoadedFor === key) {
        set({ sessionInfo: info, streaming: info.isStreaming })
        return
      }
      if (get().sessionInfo?.sessionName !== info.sessionName) {
        set({ sessionInfo: info, messages: [], messagesLoadedFor: null })
      }
      let history: AgentUiMessage[] = []
      try {
        history = await loadHistoryShared(projectId, info.sessionName)
      } catch (err) {
        if (requestSeq !== viewRequestSeq) return
        pushError(set, err)
        return
      }
      if (requestSeq !== viewRequestSeq || get().projectId !== projectId || get().sessionInfo?.sessionName !== info.sessionName) return
      set((state) => ({
        projectId,
        sessionInfo: info,
        messages: mergeHistorySnapshot(history, state.messages),
        messagesLoadedFor: key,
        streaming: info.isStreaming,
        streamTargetId: null
      }))
    },

    send: async (text, images, targetProjectId) => {
      const projectId = targetProjectId ?? get().projectId
      try { await dispatchPrompt(text, images, false, targetProjectId) } catch (error) {
        if (projectId && isCurrentProject(projectId) && !get().aborting) pushError(set, error)
      }
    },
    sendAndWait: async (text, images, targetProjectId) => dispatchPrompt(text, images, true, targetProjectId),

    abort: async (targetProjectId) => {
      const projectId = targetProjectId ?? get().projectId
      if (!projectId) return
      if (isCurrentProject(projectId)) {
        if (get().aborting) return
        streamingEvents.clear()
        set({ aborting: true })
      }
      try {
        await window.moonglass.agent.abort(projectId)
        if (isCurrentProject(projectId)) set({ streaming: false, aborting: false, streamTargetId: null })
      } catch (error) {
        if (isCurrentProject(projectId)) {
          set({ aborting: false })
          pushError(set, error)
        }
      }
    },

    setModel: async (providerId, modelId, targetProjectId) => {
      const projectId = targetProjectId ?? get().projectId
      if (!projectId) return
      try {
        const info = await window.moonglass.agent.setModel(projectId, providerId, modelId)
        if (isCurrentProject(projectId)) set({ sessionInfo: info })
      } catch (err) {
        // 切换失败（如进程内 Provider 注册表过期）：显示原因，下拉框回弹到原模型
        if (isCurrentProject(projectId)) pushError(set, err)
        throw err
      }
    },

    createParallel: async (name, targetProjectId) => {
      const projectId = targetProjectId ?? get().projectId
      if (!projectId) return
      if (isCurrentProject(projectId)) streamingEvents.clear()
      try {
        const info = await window.moonglass.agent.resetSession(projectId, name)
        if (!isCurrentProject(projectId)) return
        const messages = await loadHistoryShared(projectId, info.sessionName)
        if (isCurrentProject(projectId)) set({ sessionInfo: info, messages, streaming: false, streamTargetId: null, messagesLoadedFor: historyKey(projectId, info.sessionName) })
      } catch (err) {
        if (isCurrentProject(projectId)) pushError(set, err)
        throw err
      }
    },

    startTask: async (title, targetProjectId) => {
      const projectId = targetProjectId ?? get().projectId
      if (!projectId) return
      if (isCurrentProject(projectId)) streamingEvents.clear()
      try {
        const info = await window.moonglass.agent.startTask(projectId, title ? { title } : undefined)
        // 任务会话零历史继承；旧会话若正在流式已 park 到后台，前台不再是流式状态
        if (isCurrentProject(projectId)) set({ sessionInfo: info, messages: [], messagesLoadedFor: historyKey(projectId, info.sessionName), streaming: false, aborting: false, streamTargetId: null })
      } catch (err) {
        if (isCurrentProject(projectId)) pushError(set, err)
        throw err
      }
    },

    finishAndStartTask: async (targetProjectId) => {
      const projectId = targetProjectId ?? get().projectId
      if (!projectId || (isCurrentProject(projectId) && get().streaming)) return
      try {
        // 标题沿用当前会话标签，去掉尾部 " (PHASE)" 后缀；阶段主会话不带任务主题，不传标题
        const sessions = await window.moonglass.agent.listSessions(projectId).catch(() => [])
        const active = sessions.find((session) => session.isActive)
        const title = active && active.name !== 'main'
          ? active.label.replace(/\s*\([A-Z_]+\)\s*$/, '').trim() || undefined
          : undefined
        // 任一步失败即中止后续步骤：压缩失败不开新会话，错误经 pushError 上报
        await window.moonglass.agent.compactSession(projectId)
        const info = await window.moonglass.agent.startTask(projectId, title ? { title } : undefined)
        // 任务会话零历史继承；新会话成为前台
        if (isCurrentProject(projectId)) set({ sessionInfo: info, messages: [], messagesLoadedFor: historyKey(projectId, info.sessionName), streaming: false, aborting: false, streamTargetId: null })
      } catch (err) {
        if (isCurrentProject(projectId)) pushError(set, err)
        throw err
      }
    },

    compactSession: async (targetProjectId) => {
      const projectId = targetProjectId ?? get().projectId
      if (!projectId || (isCurrentProject(projectId) && get().streaming)) return
      try {
        const info = await window.moonglass.agent.compactSession(projectId)
        if (!isCurrentProject(projectId)) return
        const messages = await loadHistoryShared(projectId, info.sessionName)
        if (isCurrentProject(projectId)) set({ sessionInfo: info, messages, streaming: false, streamTargetId: null, messagesLoadedFor: historyKey(projectId, info.sessionName) })
      } catch (err) {
        if (isCurrentProject(projectId)) pushError(set, err)
        throw err
      }
    },

    restartSessionFresh: async (targetProjectId) => {
      const projectId = targetProjectId ?? get().projectId
      if (!projectId || (isCurrentProject(projectId) && get().streaming)) return
      if (isCurrentProject(projectId)) streamingEvents.clear()
      try {
        const info = await window.moonglass.agent.restartSessionFresh(projectId)
        if (isCurrentProject(projectId)) set({ sessionInfo: info, messages: [], messagesLoadedFor: historyKey(projectId, info.sessionName), streaming: false, aborting: false, streamTargetId: null })
      } catch (err) {
        if (isCurrentProject(projectId)) pushError(set, err)
        throw err
      }
    },

    clearAfterPhasePurge: (targetProjectId) => {
      if (targetProjectId && !isCurrentProject(targetProjectId)) return
      streamingEvents.clear()
      ++ensureSeq
      set({ sessionInfo: null, messages: [], messagesLoadedFor: null, streaming: false, aborting: false, streamTargetId: null })
    },

    switchSession: async (name, targetProjectId) => {
      const projectId = targetProjectId ?? get().projectId
      if (!projectId) return
      try {
        const info = await window.moonglass.agent.switchSession(projectId, name)
        if (!isCurrentProject(projectId)) return
        const key = historyKey(projectId, info.sessionName)
        if (get().sessionInfo?.sessionName === info.sessionName && get().messagesLoadedFor === key) {
          set({ sessionInfo: info, streaming: info.isStreaming, aborting: false })
          return
        }
        const requestSeq = ++viewRequestSeq
        streamingEvents.clear()
        set((state) => ({
          sessionInfo: info,
          messages: state.sessionInfo?.sessionName === info.sessionName ? state.messages : [],
          streaming: info.isStreaming,
          aborting: false,
          streamTargetId: null,
          messagesLoadedFor: null
        }))
        const messages = await loadHistoryShared(projectId, info.sessionName)
        if (requestSeq !== viewRequestSeq || !isCurrentProject(projectId) || get().sessionInfo?.sessionName !== info.sessionName) return
        set((state) => ({ sessionInfo: info, messages: mergeHistorySnapshot(messages, state.messages), streaming: info.isStreaming, streamTargetId: null, messagesLoadedFor: key }))
      } catch (err) {
        if (isCurrentProject(projectId)) pushError(set, err)
        throw err
      }
    },

    closeSession: async (name, targetProjectId) => {
      const projectId = targetProjectId ?? get().projectId
      if (!projectId) return
      if (isCurrentProject(projectId)) streamingEvents.clear()
      try {
        const info = await window.moonglass.agent.closeSession(projectId, name)
        if (!isCurrentProject(projectId)) return
        const messages = await loadHistoryShared(projectId, info.sessionName)
        if (isCurrentProject(projectId)) set({ sessionInfo: info, messages, messagesLoadedFor: historyKey(projectId, info.sessionName), streaming: info.isStreaming, streamTargetId: null })
      } catch (err) {
        if (isCurrentProject(projectId)) pushError(set, err)
        throw err
      }
    }
  }
})

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    unsubscribeEvent?.()
    unsubscribeEvent = null
    eventSubscribed = false
    streamingEvents.dispose()
  })
}

type Set = (fn: (s: ChatState) => Partial<ChatState>) => void

function pushError(set: Set, err: unknown): void {
  const message = err instanceof Error ? err.message : String(err)
  set((s) => ({
    streaming: false,
    aborting: false,
    streamTargetId: null,
    messages: trimMessages([
      ...s.messages,
      { id: nextId(), role: 'assistant', text: message, isError: true, timestamp: Date.now() }
    ])
  }))
}

