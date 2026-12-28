import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Bot, FolderOpen, LoaderCircle, MessageSquarePlus, MoreHorizontal, Pencil, Settings, Trash2 } from 'lucide-react'
import type { AgentSessionStats, LlmProviderView } from '@shared/types'
import type { PiChatControlDecision } from '@shared/pi-chat'
import { usePiChatStore } from '../../store/piChatStore'
import { useTranslation } from '../../i18n'
import { PiChatPermissionBar } from '../PiChatPermissionBar'
import { PiChatMessageItem } from '../../pages/PiChatPage'
import { ChatComposer } from '../chat/ChatComposer'
import { statsTitle } from '../chat/chat-utils'
import { useConfirmDialog } from '../ui'
import { toast } from '../../store/toastStore'
import { formatContextTokens, resolveContextUsageTone, shouldShowContextHealth } from './shell-utils'

export function GeneralAssistantPane(): React.JSX.Element {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const activeSessionId = usePiChatStore((state) => state.activeSessionId)
  const sessions = usePiChatStore((state) => state.sessions)
  const providersReady = usePiChatStore((state) => state.providersReady)
  const apiAvailable = usePiChatStore((state) => state.apiAvailable)
  const defaultCwd = usePiChatStore((state) => state.defaultCwd)
  const messages = usePiChatStore((state) => state.messages)
  const streaming = usePiChatStore((state) => state.streaming)
  const aborting = usePiChatStore((state) => state.aborting)
  const loading = usePiChatStore((state) => state.loading)
  const error = usePiChatStore((state) => state.error)
  const refresh = usePiChatStore((state) => state.refresh)
  const select = usePiChatStore((state) => state.select)
  const create = usePiChatStore((state) => state.create)
  const rename = usePiChatStore((state) => state.rename)
  const setCwd = usePiChatStore((state) => state.setCwd)
  const remove = usePiChatStore((state) => state.remove)
  const send = usePiChatStore((state) => state.send)
  const submitDecision = usePiChatStore((state) => state.submitDecision)
  const abort = usePiChatStore((state) => state.abort)
  const setModel = usePiChatStore((state) => state.setModel)
  const compact = usePiChatStore((state) => state.compact)

  const [providers, setProviders] = useState<LlmProviderView[]>([])
  const [stats, setStats] = useState<AgentSessionStats | null>(null)
  const [composerHeight, setComposerHeight] = useState<number | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const messagesScrollRef = useRef<HTMLDivElement>(null)
  const isNearBottomRef = useRef(true)

  const active = sessions.find((session) => session.id === activeSessionId) ?? null
  const inputHistory = useMemo(() => messages.filter((message) => message.role === 'user' && message.text.trim()).map((message) => message.text), [messages])
  const answeredDecisionIds = useMemo(() => new Set(messages.flatMap((message) =>
    message.decisionResponses?.map((response) => response.requestId) ?? (message.decisionResponse ? [message.decisionResponse.requestId] : [])
  )), [messages])

  const refreshProviders = useCallback(async (): Promise<void> => {
    const list = await window.moonglass.llm.list()
    setProviders(list.filter((provider) => provider.enabled && provider.hasApiKey && provider.models.length > 0))
  }, [])

  useEffect(() => {
    void refresh().catch(() => undefined)
    void refreshProviders().catch(() => undefined)
    const configured = (): void => { void refresh().catch(() => undefined); void refreshProviders().catch(() => undefined) }
    window.addEventListener('moonglass:llm-config-changed', configured)
    return () => window.removeEventListener('moonglass:llm-config-changed', configured)
  }, [refresh, refreshProviders])

  useEffect(() => {
    const container = messagesScrollRef.current
    if (container && isNearBottomRef.current) container.scrollTop = container.scrollHeight
  }, [messages])

  useEffect(() => {
    if (!activeSessionId || !active?.selectedModel) {
      setStats(null)
      return
    }
    let cancelled = false
    const load = async (): Promise<void> => {
      const value = await window.moonglass.piChat.getStats(activeSessionId).catch(() => null)
      if (!cancelled) setStats(value)
    }
    void load()
    const timer = streaming ? window.setInterval(() => void load(), 5_000) : undefined
    return () => { cancelled = true; if (timer) window.clearInterval(timer) }
  }, [activeSessionId, active?.selectedModel?.providerId, active?.selectedModel?.modelId, streaming])

  const selectedModel = active?.selectedModel ? JSON.stringify([active.selectedModel.providerId, active.selectedModel.modelId]) : ''
  const percent = stats?.contextUsage?.percent
  const showHealth = shouldShowContextHealth(percent)
  const usageTone = resolveContextUsageTone(percent)
  const usagePillClass = usageTone === 'danger'
    ? 'border-danger-border bg-danger-soft text-danger'
    : usageTone === 'warning'
      ? 'border-warning-border bg-warning-soft text-warning'
      : 'border-line bg-canvas text-muted'
  const usageActionBorderClass = usageTone === 'danger' ? 'border-danger-border' : 'border-warning-border'
  const totalTokens = stats?.tokens?.total
  const hasContextStats = Boolean(
    stats
    && (
      (stats.contextUsage?.tokens != null && stats.contextUsage.contextWindow > 0)
      || typeof totalTokens === 'number'
    )
  )
  const contextLabel = hasContextStats && stats
    ? stats.contextUsage?.tokens != null && stats.contextUsage.contextWindow > 0
      ? t('chat.contextUsage', {
        used: formatContextTokens(stats.contextUsage.tokens),
        total: formatContextTokens(stats.contextUsage.contextWindow),
        percent: Math.round(percent ?? 0)
      })
      : t('chat.sessionTokensUnknown', { total: formatContextTokens(totalTokens ?? 0) })
    : ''
  const handleDecision = useCallback((text: string, decision?: PiChatControlDecision): void => {
    void submitDecision(text, decision)
  }, [submitDecision])

  const handleCompact = async (): Promise<void> => {
    if (!await confirm(t('piChat.confirmCompact'))) return
    setActionBusy(true)
    try {
      await compact()
    } finally {
      setActionBusy(false)
    }
  }

  const suggestions = [t('piChat.suggestionCode'), t('piChat.suggestionScript'), t('piChat.suggestionDebug'), t('piChat.suggestionExplain')]

  const controls = (
    <>
      <select
        aria-label={t('piChat.model')}
        value={selectedModel}
        disabled={streaming || actionBusy || !providersReady || !active}
        onChange={(event) => {
          if (!event.target.value) return
          const [providerId, modelId] = JSON.parse(event.target.value) as [string, string]
          setActionBusy(true)
          void setModel(providerId, modelId).catch(() => undefined).finally(() => setActionBusy(false))
        }}
        className="max-w-44 truncate rounded-lg border border-transparent bg-transparent px-2 py-1 text-[11px] text-muted outline-none hover:border-line hover:bg-hover hover:text-fg disabled:opacity-50"
      >
        {!selectedModel && <option value="">{t('piChat.selectModel')}</option>}
        {providers.flatMap((provider) => provider.models.map((model) => (
          <option key={`${provider.id}/${model}`} value={JSON.stringify([provider.id, model])}>{provider.name} / {model}</option>
        )))}
      </select>
      {hasContextStats && stats && (
        <span
          data-testid="assistant-context-usage"
          className={`flex min-w-0 max-w-full items-center overflow-hidden rounded-full border text-[11px] ${usagePillClass}`}
          title={statsTitle(stats)}
        >
          <span className="truncate px-2 py-0.5 font-medium tabular-nums">{contextLabel}</span>
          {showHealth && (
            <button
              type="button"
              onClick={() => void handleCompact()}
              disabled={actionBusy || streaming}
              className={`shrink-0 border-l px-2 py-0.5 hover:bg-surface disabled:opacity-40 ${usageActionBorderClass}`}
              title={t('piChat.compact')}
            >
              {t('piChat.compact')}
            </button>
          )}
        </span>
      )}
      <div className="relative ml-auto shrink-0">
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          disabled={!active || actionBusy || streaming}
          title={t('piChat.sessionActions')}
          aria-label={t('piChat.sessionActions')}
          className="flex size-7 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg disabled:opacity-40"
        >
          <MoreHorizontal size={16} />
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-[80]" onClick={() => setMenuOpen(false)} />
            <div className="absolute bottom-9 right-0 z-[90] w-48 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-xl">
              <button
                type="button"
                onClick={() => { setMenuOpen(false); void handleCompact() }}
                className="w-full px-3 py-2 text-left text-xs text-fg hover:bg-hover"
              >
                {t('piChat.compact')}
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )

  return (
    <div className="chat-surface flex h-full min-h-0 flex-col bg-canvas text-fg">
      <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-line bg-surface px-4 text-xs">
        {renaming ? (
          <input
            autoFocus
            value={titleDraft}
            onChange={(event) => setTitleDraft(event.target.value)}
            onBlur={() => { setRenaming(false); if (titleDraft.trim()) void rename(titleDraft.trim()) }}
            onKeyDown={(event) => { if (event.key === 'Enter') { setRenaming(false); if (titleDraft.trim()) void rename(titleDraft.trim()) } }}
            placeholder={t('workbenchShell.assistant.renamePlaceholder')}
            aria-label={t('piChat.renameTitle')}
            className="h-6 w-48 rounded border border-accent bg-surface px-2 text-xs text-fg outline-none"
          />
        ) : (
          <select
            aria-label={t('workbenchShell.assistant.sessionPicker')}
            value={activeSessionId ?? ''}
            onChange={(event) => { if (event.target.value) void select(event.target.value) }}
            className="h-7 max-w-56 rounded-lg border border-line bg-canvas px-2 text-xs text-fg outline-none"
          >
            <option value="">{t('workbenchShell.assistant.sessionPicker')}</option>
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>{session.title || t('piChat.untitled')}</option>
            ))}
          </select>
        )}
        <button type="button" onClick={() => void create({ cwd: defaultCwd || undefined })} title={t('workbenchShell.assistant.newSession')} aria-label={t('workbenchShell.assistant.newSession')} className="flex size-7 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg">
          <MessageSquarePlus size={14} />
        </button>
        {active && (
          <>
            <button type="button" onClick={() => { setTitleDraft(active.title); setRenaming(true) }} title={t('piChat.rename')} aria-label={t('piChat.rename')} className="flex size-7 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg">
              <Pencil size={12} />
            </button>
          </>
        )}
        <div className="ml-auto flex min-w-0 items-center gap-1">
          {active && (
            <>
              <button type="button" disabled={streaming} onClick={() => void window.moonglass.piChat.chooseDirectory().then((cwd) => cwd ? setCwd(cwd) : undefined)} title={t('piChat.chooseCwd')} className="flex h-7 max-w-48 items-center gap-1 rounded-lg px-2 text-[11px] text-muted hover:bg-hover disabled:opacity-40">
                <FolderOpen size={12} className="shrink-0" />
                <span className="truncate font-mono">{active.cwd}</span>
              </button>
              <button type="button" onClick={() => void window.moonglass.piChat.openDirectory(active.cwd)} title={t('piChat.openCwd')} aria-label={t('piChat.openCwd')} className="flex size-7 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg">
                <FolderOpen size={13} />
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (await confirm(t('piChat.confirmDelete', { title: active.title }))) void remove(active.id)
                }}
                title={t('piChat.delete')}
                aria-label={t('piChat.delete')}
                className="flex size-7 items-center justify-center rounded-lg text-muted hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={13} />
              </button>
            </>
          )}
        </div>
      </div>

      <PiChatPermissionBar />
      {apiAvailable && !providersReady && (
        <div className="flex items-center gap-3 border-b border-warning-border bg-warning-soft px-5 py-2 text-xs text-warning">
          <Settings size={14} />
          <span className="flex-1">{t('piChat.noProvider')}</span>
          <Link to="/settings" className="font-medium underline">{t('piChat.configureProvider')}</Link>
        </div>
      )}
      {error && <div className="border-b border-danger-border bg-danger-soft px-5 py-2 text-xs text-danger">{error}</div>}

      <div
        ref={messagesScrollRef}
        className="min-h-0 flex-1 overflow-y-auto"
        aria-label={t('piChat.messagesAria')}
        onScroll={(event) => {
          const element = event.currentTarget
          isNearBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight <= 60
        }}
      >
        <div className="mx-auto w-full max-w-4xl">
          {loading && <div className="flex h-48 items-center justify-center gap-2 text-sm text-muted"><LoaderCircle size={17} className="animate-spin" />{t('piChat.loading')}</div>}
          {!loading && (!active || messages.length === 0) && (
            <div className="flex h-full flex-col items-center justify-center px-8 py-12 text-center">
              <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-fg text-surface"><Bot size={23} /></div>
              <h2 className="text-lg font-semibold text-fg">{t('piChat.welcomeTitle')}</h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-muted">{t('piChat.welcomeDescription')}</p>
              {active ? (
                <div className="mt-6 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={streaming || !providersReady}
                      onClick={() => void send(suggestion)}
                      className="rounded-xl border border-line bg-surface px-4 py-3 text-left text-xs leading-5 text-fg-secondary hover:border-accent hover:text-accent disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              ) : (
                <button type="button" onClick={() => void create({ cwd: defaultCwd || undefined })} className="mt-6 rounded-xl bg-accent-solid px-5 py-2.5 text-sm text-white hover:opacity-90">{t('piChat.createFirst')}</button>
              )}
            </div>
          )}
          {!loading && active && messages.map((message) => (
            <PiChatMessageItem
              key={message.id}
              message={message}
              decisionAnswered={message.decisionRequest ? answeredDecisionIds.has(message.decisionRequest.id) : false}
              onDecision={handleDecision}
            />
          ))}
          <div ref={bottomRef} className="h-2" />
        </div>
      </div>

      <ChatComposer
        history={inputHistory}
        disabled={streaming}
        aborting={aborting}
        resetKey={activeSessionId ?? 'new'}
        onSend={(text, attachments) => {
          void (async () => {
            if (!providersReady) {
              toast.error(t('piChat.noProvider'))
              return
            }
            if (!usePiChatStore.getState().activeSessionId) await create({ cwd: defaultCwd || undefined })
            if (usePiChatStore.getState().activeSessionId) await send(text, attachments)
          })()
        }}
        onAbort={abort}
        composerHeight={composerHeight}
        setComposerHeight={setComposerHeight}
        controls={controls}
        placeholder={!providersReady ? t('piChat.noProvider') : t('piChat.inputPlaceholder')}
      />
      <p className="shrink-0 pb-1.5 text-center text-[10px] text-faint">{t('piChat.globalNote')}{stats?.contextUsage?.tokens != null && stats.contextUsage.contextWindow ? ` · ${formatContextTokens(stats.contextUsage.tokens)}/${formatContextTokens(stats.contextUsage.contextWindow)}` : ''}</p>
    </div>
  )
}
