import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type AgentDecisionRequest, type AgentDecisionResponse, type AgentSessionStats, type ImageAttachment, type LlmProviderView, type Phase } from '@shared/types'
import { DECISION_RESPONSE_PREFIX, serializeDecisionResponses } from '@shared/agent-interaction'
import { useChatStore } from '../../store/chatStore'
import { useTranslation, t } from '../../i18n'
import { useConfirmDialog } from '../ui'

import { parseTokenCountInput } from './chat-utils.ts'
export function useChatPanelController({ projectId, phase }: { projectId: string; phase: Phase }) {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const sessionInfo = useChatStore((state) => state.sessionInfo)
  const messages = useChatStore((state) => state.messages)
  const inputHistory = useMemo(
    () => messages
      .filter((message) => message.role === 'user')
      .map((message) => message.text.trim())
      .filter((text) => text && !text.startsWith(DECISION_RESPONSE_PREFIX) && !text.startsWith('【MoonGlass 一键托管】')),
    [messages]
  )
  const streaming = useChatStore((state) => state.streaming)
  const aborting = useChatStore((state) => state.aborting)
  const ensure = useChatStore((state) => state.ensure)
  const storeSend = useChatStore((state) => state.send)
  const send = useCallback((text: string, images?: ImageAttachment[]) => storeSend(text, images, projectId), [projectId, storeSend])
  const storeAbort = useChatStore((state) => state.abort)
  const abort = useCallback(() => storeAbort(projectId), [projectId, storeAbort])
  const setModel = useChatStore((state) => state.setModel)
  const compactSession = useChatStore((state) => state.compactSession)
  const finishAndStartTask = useChatStore((state) => state.finishAndStartTask)
  const restartSessionFresh = useChatStore((state) => state.restartSessionFresh)
  const [historyLimit, setHistoryLimit] = useState(60)
  /** 输入框高度（px；null = 默认两行）。顶边拖拽自由调节，localStorage 持久化 */
  const [composerHeight, setComposerHeight] = useState<number | null>(() => {
    const stored = Number(localStorage.getItem('moonglass:composer-height'))
    return Number.isFinite(stored) && stored >= 40 ? stored : null
  })
  const [providers, setProviders] = useState<LlmProviderView[]>([])
  const [providerHint, setProviderHint] = useState('')
  const [ensuring, setEnsuring] = useState(false)
  const [decisionDrafts, setDecisionDrafts] = useState<Record<string, { selectedIds: string[]; customText: string }>>({})
  const [sessionStats, setSessionStats] = useState<AgentSessionStats | null>(null)
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false)
  const [sessionActionBusy, setSessionActionBusy] = useState(false)
  const [modelSwitchBusy, setModelSwitchBusy] = useState(false)
  /** 自定义上下文上限表单（三点菜单内联展开） */
  const [contextLimitEditing, setContextLimitEditing] = useState(false)
  const [contextLimitDraft, setContextLimitDraft] = useState('')
  const [contextLimitError, setContextLimitError] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const messagesScrollRef = useRef<HTMLDivElement>(null)
  const messagesContentRef = useRef<HTMLDivElement>(null)
  const isNearBottomRef = useRef(true)

  useEffect(() => {
    setEnsuring(true)
    void ensure(projectId).finally(() => setEnsuring(false))
  }, [ensure, projectId, phase])

  const refreshProviders = useCallback(async (): Promise<void> => {
    const list = await window.moonglass.llm.list()
    const ready = list.filter((p) => p.enabled && p.hasApiKey && p.models.length > 0)
    setProviders(ready)
    const configuredButDisabled = list.some((p) => !p.enabled && p.hasApiKey && p.models.length > 0)
    setProviderHint(configuredButDisabled
      ? t('chat.providerHintDisabled')
      : t('chat.providerHintEmpty'))
  }, [])

  useEffect(() => {
    void refreshProviders()
    const handleConfigurationChanged = (): void => {
      setEnsuring(true)
      void refreshProviders()
        .then(() => ensure(projectId))
        .finally(() => setEnsuring(false))
    }
    window.addEventListener('moonglass:llm-config-changed', handleConfigurationChanged)
    return () => window.removeEventListener('moonglass:llm-config-changed', handleConfigurationChanged)
  }, [ensure, projectId, refreshProviders])

  useEffect(() => {
    const container = messagesScrollRef.current
    if (container && isNearBottomRef.current) container.scrollTop = container.scrollHeight
  }, [messages.length, historyLimit, sessionInfo?.sessionName])

  useEffect(() => {
    const container = messagesScrollRef.current
    const content = messagesContentRef.current
    if (!container || !content || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (!isNearBottomRef.current) return
      const maxTop = container.scrollHeight - container.clientHeight
      if (maxTop > 0 && maxTop - container.scrollTop > 1) container.scrollTop = maxTop
    })
    observer.observe(content)
    return () => observer.disconnect()
  }, [projectId, sessionInfo?.sessionName])

  const refreshSessionStats = useCallback(async (): Promise<void> => {
    if (!sessionInfo?.providersReady) {
      setSessionStats(null)
      return
    }
    const requestedSession = sessionInfo.sessionName
    const stats = await window.moonglass.agent.getSessionStats(projectId).catch(() => null)
    if (useChatStore.getState().projectId === projectId && useChatStore.getState().sessionInfo?.sessionName === requestedSession) setSessionStats(stats)
    // 依赖 selectedModel：切换模型后立即重取统计，上下文上限同步到新模型
  }, [projectId, sessionInfo?.providersReady, sessionInfo?.sessionName, sessionInfo?.selectedModel?.providerId, sessionInfo?.selectedModel?.modelId])

  useEffect(() => {
    setSessionStats(null)
  }, [projectId, sessionInfo?.sessionName])

  useEffect(() => {
    void refreshSessionStats()
    const timer = streaming ? window.setInterval(() => void refreshSessionStats(), 5_000) : undefined
    return () => { if (timer) window.clearInterval(timer) }
  }, [refreshSessionStats, streaming])


  /** 决策草稿更新回调：稳定引用，避免击穿 MessageBubble 的 memo */
  const handleDecisionDraft = useCallback((request: AgentDecisionRequest, selectedIds: string[], customText: string): void => {
    setDecisionDrafts((current) => ({ ...current, [request.id]: { selectedIds, customText } }))
  }, [])

  const decisionResponses = useMemo(() => {
    const responses = new Map<string, AgentDecisionResponse>()
    for (const message of messages) {
      for (const response of message.decisionResponses ?? (message.decisionResponse ? [message.decisionResponse] : [])) {
        responses.set(response.requestId, response)
      }
    }
    return responses
  }, [messages])
  const pendingDecisions = useMemo(() => messages
    .flatMap((message) => message.decisionRequest ? [message.decisionRequest] : [])
    .filter((request) => !decisionResponses.has(request.id)), [messages, decisionResponses])
  /** 待确认决策 ID 集合：这些卡片不在原消息位置渲染，统一提升到底部 */
  const pendingDecisionIds = useMemo(() => new Set(pendingDecisions.map((request) => request.id)), [pendingDecisions])
  const visibleMessages = useMemo(() => messages.slice(-historyLimit), [messages, historyLimit])
  const completedDraftCount = pendingDecisions.filter((request) => Boolean(decisionDrafts[request.id])).length
  const allDecisionsReady = pendingDecisions.length > 0 && completedDraftCount === pendingDecisions.length
  /** 滚动到会话底部（待确认决策集中区） */
  const scrollToPending = useCallback((): void => {
    isNearBottomRef.current = true
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])
  const selectedModelValue = sessionInfo?.selectedModel
    ? JSON.stringify([sessionInfo.selectedModel.providerId, sessionInfo.selectedModel.modelId])
    : ''
  const selectedModelAvailable = sessionInfo?.selectedModel
    ? providers.some((provider) => provider.id === sessionInfo.selectedModel?.providerId && provider.models.includes(sessionInfo.selectedModel.modelId))
    : false

  /** 多卡辅助：把所有“单选且唯一推荐”的卡草稿直接填为推荐项（仍需用户点提交全部确认） */
  const fillAllRecommendedDecisions = (): void => {
    if (streaming) return
    setDecisionDrafts((current) => {
      const next = { ...current }
      for (const request of pendingDecisions) {
        if (decisionResponses.has(request.id) || request.mode !== 'single') continue
        const recommended = request.options.filter((option) => option.recommended)
        if (recommended.length !== 1 || !recommended[0]) continue
        next[request.id] = { selectedIds: [recommended[0].id], customText: current[request.id]?.customText ?? '' }
      }
      return next
    })
  }
  const canFillRecommended = pendingDecisions.length > 1 && pendingDecisions.some((request) => request.mode === 'single' && request.options.filter((option) => option.recommended).length === 1)

  const submitAllDecisions = (): void => {
    if (!allDecisionsReady || streaming) return
    const text = serializeDecisionResponses(pendingDecisions.map((request) => ({
      request,
      selectedIds: decisionDrafts[request.id].selectedIds,
      customText: decisionDrafts[request.id].customText
    })))
    setDecisionDrafts({})
    void send(text)
  }

  const handleCompactSession = async (): Promise<void> => {
    if (streaming || sessionActionBusy) return
    if (!await confirm(t('chat.confirmCompact'))) return
    setSessionMenuOpen(false)
    setSessionActionBusy(true)
    try {
      await compactSession(projectId)
      await refreshSessionStats()
    } catch {
      // Store 已将错误写入当前会话消息区。
    } finally {
      setSessionActionBusy(false)
    }
  }

  const handleRestartSessionFresh = async (): Promise<void> => {
    if (streaming || sessionActionBusy) return
    if (!await confirm(t('chat.confirmRestartFresh'))) return
    setSessionMenuOpen(false)
    setSessionActionBusy(true)
    try {
      await restartSessionFresh(projectId)
      setSessionStats(null)
    } catch {
      // Store 已将错误写入当前会话消息区。
    } finally {
      setSessionActionBusy(false)
    }
  }

  /** M2 §3.3 占用引导动作：压缩当前会话（保留摘要）→ 以同主题开新任务会话 */
  const handleFinishAndStartTask = async (): Promise<void> => {
    if (streaming || sessionActionBusy) return
    if (!await confirm(t('chat.confirmFinishAndStart'))) return
    setSessionActionBusy(true)
    try {
      await finishAndStartTask(projectId)
      setSessionStats(null)
    } catch {
      // Store 已将错误写入当前会话消息区。
    } finally {
      setSessionActionBusy(false)
    }
  }

  /** 保存/清除自定义上下文上限：按当前会话模型持久化，随后重取统计刷新显示 */
  const handleSetContextLimit = async (value: number | null): Promise<void> => {
    if (sessionActionBusy) return
    setSessionActionBusy(true)
    setContextLimitError('')
    try {
      await window.moonglass.agent.setContextWindowOverride(projectId, value)
      await refreshSessionStats()
      setContextLimitEditing(false)
    } catch (reason) {
      setContextLimitError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setSessionActionBusy(false)
    }
  }

  const submitContextLimit = (): void => {
    const parsed = parseTokenCountInput(contextLimitDraft)
    if (parsed == null) {
      setContextLimitError(t('chat.contextLimitInvalid'))
      return
    }
    void handleSetContextLimit(parsed)
  }

  const handleModelChange = async (value: string): Promise<void> => {
    if (!value || modelSwitchBusy) return
    const parsed = JSON.parse(value) as [string, string]
    if (!Array.isArray(parsed) || parsed.length !== 2) return
    if (streaming && !await confirm(t('chat.confirmStopAndSwitchModel'))) return

    setModelSwitchBusy(true)
    try {
      if (streaming) await abort()
      await setModel(parsed[0], parsed[1], projectId)
      await refreshSessionStats()
    } finally {
      setModelSwitchBusy(false)
    }
  }
  return { t, sessionInfo, messages, streaming, aborting, abort, send, inputHistory, historyLimit, setHistoryLimit, composerHeight, setComposerHeight, providers, providerHint, ensuring, decisionDrafts, sessionStats, sessionMenuOpen, setSessionMenuOpen, sessionActionBusy, modelSwitchBusy, contextLimitEditing, setContextLimitEditing, contextLimitDraft, setContextLimitDraft, contextLimitError, setContextLimitError, bottomRef, messagesScrollRef, messagesContentRef, isNearBottomRef, handleDecisionDraft, decisionResponses, pendingDecisions, pendingDecisionIds, visibleMessages, completedDraftCount, allDecisionsReady, scrollToPending, selectedModelValue, selectedModelAvailable, submitAllDecisions, fillAllRecommendedDecisions, canFillRecommended, handleCompactSession, handleRestartSessionFresh, handleFinishAndStartTask, handleSetContextLimit, submitContextLimit, handleModelChange } as const
}
export type ChatPanelController = ReturnType<typeof useChatPanelController>
