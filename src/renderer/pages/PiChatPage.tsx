import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Bot, Check, ChevronDown, FolderOpen, LoaderCircle, MessageSquarePlus, Paperclip, Pencil, Send, Settings, Square, Trash2, X } from 'lucide-react'
import type { AgentSessionStats, AgentUiMessage, LlmProviderView } from '@shared/types'
import { usePiChatStore } from '../store/piChatStore.ts'
import { useTranslation } from '../i18n'
import { MarkdownPreview } from '../components/MarkdownPreview.tsx'
import { PiChatPermissionBar } from '../components/PiChatPermissionBar.tsx'
import { PiChatDecisionCard } from '../components/PiChatDecisionCard.tsx'
import type { PiChatControlDecision } from '@shared/pi-chat'
import { useChatComposer } from '../components/chat/useChatComposer.ts'
import { useThrottledValue } from '../hooks/useThrottledValue.ts'
import { useConfirmDialog } from '../components/ui'

function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`
  return String(value)
}

const piTimeFormatters = new Map<string, Intl.DateTimeFormat>()

export const PiChatMessageItem = memo(function PiChatMessageItem({ message, decisionAnswered, onDecision, isStreaming = false }: { message: AgentUiMessage; decisionAnswered: boolean; onDecision: (text: string, decision?: PiChatControlDecision) => void; isStreaming?: boolean }): React.JSX.Element {
  const { t, locale } = useTranslation()
  const throttledText = useThrottledValue(message.text, 70, isStreaming)
  const time = useMemo(() => {
    let formatter = piTimeFormatters.get(locale)
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' })
      piTimeFormatters.set(locale, formatter)
    }
    return formatter.format(message.timestamp)
  }, [locale, message.timestamp])
  if (message.role === 'user') {
    return (
      <div className="flex justify-end px-6 py-2">
        <div className="max-w-[82%]">
          <div className="rounded-2xl rounded-br-md bg-sky-600 px-4 py-3 text-sm leading-6 text-white shadow-sm">
            {message.text && <div className="whitespace-pre-wrap break-words">{message.text}</div>}
            {message.images && message.images.length > 0 && (
              <div className="mt-2 grid max-w-xl grid-cols-2 gap-2">
                {message.images.map((image, index) => (
                  <img key={`${image.data.slice(0, 24)}-${index}`} src={`data:${image.mimeType};base64,${image.data}`} alt="" className="max-h-64 rounded-lg object-contain" />
                ))}
              </div>
            )}
          </div>
          <div className="mt-1 text-right text-[10px] text-zinc-400">{time}</div>
        </div>
      </div>
    )
  }
  if (message.role === 'tool') {
    return (
      <div className="px-6 py-1.5">
        <details open className={`rounded-lg border text-xs ${message.isError ? 'border-red-200 bg-red-50' : 'border-zinc-200 bg-zinc-50'}`}>
          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-medium text-zinc-600">
            <ChevronDown size={13} />
            <code className="rounded bg-white px-1.5 py-0.5 text-[11px] text-sky-700">{message.toolName ?? 'tool'}</code>
            <span className="ml-auto text-[10px] text-zinc-400">{time}</span>
          </summary>
          <div className="space-y-2 border-t border-zinc-200 p-3">
            {message.toolInput && (
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">{t('piChat.toolInput')}</div>
                <pre className="max-h-44 overflow-auto whitespace-pre-wrap break-words text-[11px] text-zinc-600">{message.toolInput}</pre>
              </div>
            )}
            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">{t('piChat.toolOutput')}</div>
              <pre className={`max-h-72 overflow-auto whitespace-pre-wrap break-words text-[11px] ${message.isError ? 'text-red-700' : 'text-zinc-600'}`}>{message.text}</pre>
            </div>
          </div>
        </details>
        {message.decisionRequest && <PiChatDecisionCard request={message.decisionRequest} answered={decisionAnswered} onSubmit={onDecision} />}
      </div>
    )
  }
  return (
    <div className="flex gap-3 px-6 py-3">
      <div className={`mt-1 flex size-7 shrink-0 items-center justify-center rounded-lg ${message.isError ? 'bg-red-100 text-red-600' : 'bg-zinc-800 text-white'}`}>
        <Bot size={15} />
      </div>
      <div className="min-w-0 flex-1">
        {message.thinking && (
          <details open className="mb-2 rounded-lg border border-violet-100 bg-violet-50/60 px-3 py-2 text-xs text-violet-700">
            <summary className="cursor-pointer font-medium">{t('piChat.thinking')}</summary>
            <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words font-sans leading-5 text-violet-600">{message.thinking}</pre>
          </details>
        )}
        {message.text && (
          <div className={`rounded-xl px-4 py-1 text-sm ${message.isError ? 'border border-red-200 bg-red-50 text-red-700' : 'bg-white'}`}>
            <div className="chat-markdown">
              <MarkdownPreview content={throttledText} />
            </div>
          </div>
        )}
        <div className="mt-1 text-[10px] text-zinc-400">{time}</div>
      </div>
    </div>
  )
})

export function PiChatPage(): React.JSX.Element {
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
  const [renaming, setRenaming] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [stats, setStats] = useState<AgentSessionStats | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const messagesScrollRef = useRef<HTMLDivElement>(null)
  const isNearBottomRef = useRef(true)
  const active = sessions.find((session) => session.id === activeSessionId) ?? null
  const inputHistory = messages.filter((message) => message.role === 'user' && message.text.trim()).map((message) => message.text)
  const {
    input, setInput, updateInput, images, setImages, imageError,
    fileInputRef, textareaRef, addImages, handlePaste, handleKeyDown, handleSend
  } = useChatComposer({
    history: inputHistory,
    disabled: streaming || !active || !providersReady,
    resetKey: activeSessionId ?? '',
    imageErrorKey: 'piChat.imageTooLarge',
    onSend: (text, attachments) => { void send(text, attachments) }
  })

  const refreshProviders = useCallback(async (): Promise<void> => {
    const list = await window.moonglass.llm.list()
    setProviders(list.filter((provider) => provider.enabled && provider.hasApiKey && provider.models.length > 0))
  }, [])

  useEffect(() => {
    void refresh()
    void refreshProviders()
    const configured = (): void => {
      void refresh()
      void refreshProviders()
    }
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
      const value = await window.moonglass.piChat.getStats(activeSessionId)
      if (!cancelled) setStats(value)
    }
    void load()
    const timer = streaming ? window.setInterval(() => void load(), 5_000) : undefined
    return () => {
      cancelled = true
      if (timer) window.clearInterval(timer)
    }
  }, [activeSessionId, active?.selectedModel?.providerId, active?.selectedModel?.modelId, streaming])

  const suggestions = [
    t('piChat.suggestionCode'), t('piChat.suggestionScript'), t('piChat.suggestionDebug'), t('piChat.suggestionExplain')
  ]

  const submitRename = async (): Promise<void> => {
    if (!titleDraft.trim()) return
    await rename(titleDraft)
    setRenaming(false)
  }

  const handleChooseCwd = async (): Promise<void> => {
    const cwd = await window.moonglass.piChat.chooseDirectory()
    if (cwd) await setCwd(cwd).catch(() => undefined)
  }

  const handleCompact = async (): Promise<void> => {
    if (!await confirm(t('piChat.confirmCompact'))) return
    setActionBusy(true)
    try {
      await compact()
      setNotice(t('piChat.compactSuccess'))
      window.setTimeout(() => setNotice(''), 3000)
    } catch {
      // Store 已将错误写入会话消息区。
    } finally {
      setActionBusy(false)
    }
  }

  const selectedModel = active?.selectedModel ? JSON.stringify([active.selectedModel.providerId, active.selectedModel.modelId]) : ''
  const contextUsage = stats?.contextUsage
  const handleDecision = useCallback((text: string, decision?: PiChatControlDecision): void => {
    void submitDecision(text, decision)
  }, [submitDecision])
  const answeredDecisionIds = new Set(messages.flatMap((message) =>
    message.decisionResponses?.map((response) => response.requestId) ?? (message.decisionResponse ? [message.decisionResponse.requestId] : [])
  ))

  return (
    <div className="flex h-full min-h-0 bg-zinc-100 text-zinc-800">
      <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h1 className="text-base font-semibold text-zinc-900">{t('piChat.title')}</h1>
              <p className="mt-0.5 text-[11px] text-zinc-400">{t('piChat.sessions')}</p>
            </div>
            <button type="button" onClick={() => void create()} title={t('piChat.newSession')} className="flex size-8 items-center justify-center rounded-lg bg-sky-600 text-white hover:bg-sky-500">
              <MessageSquarePlus size={16} />
            </button>
          </div>
          <button type="button" onClick={() => void create()} className="w-full rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-xs text-zinc-500 hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700">
            + {t('piChat.newSession')}
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {sessions.map((session) => (
            <div key={session.id} className={`group mb-1 flex items-center rounded-lg ${session.id === activeSessionId ? 'bg-sky-50 text-sky-800' : 'text-zinc-600 hover:bg-zinc-50'}`}>
              <button type="button" onClick={() => void select(session.id)} className="min-w-0 flex-1 px-3 py-2.5 text-left">
                <span className="flex items-center gap-2">
                  {session.isRunning && <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-sky-500" />}
                  <span className="truncate text-xs font-medium">{session.title || t('piChat.untitled')}</span>
                </span>
                <span className="mt-1 block truncate text-[10px] text-zinc-400" title={session.cwd}>{session.cwd}</span>
                <span className="mt-0.5 block text-[10px] text-zinc-400">{session.isRunning ? t('piChat.running') : t('piChat.messageCount', { count: session.messageCount })}</span>
              </button>
              <button
                type="button"
                title={t('piChat.delete')}
                aria-label={t('piChat.delete')}
                onClick={async () => {
                  if (await confirm(t('piChat.confirmDelete', { title: session.title }))) void remove(session.id)
                }}
                className="mr-2 hidden size-6 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-red-50 hover:text-red-600 group-hover:flex"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
          {sessions.length === 0 && !loading && <p className="px-3 py-6 text-center text-xs leading-5 text-zinc-400">{t('piChat.emptySessions')}</p>}
        </div>
        <div className="border-t border-zinc-200 p-3 text-[10px] leading-4 text-zinc-400">{t('piChat.globalNote')}</div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <PiChatPermissionBar />
        <header className="border-b border-zinc-200 bg-white px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              {renaming && active ? (
                <div className="flex items-center gap-2">
                  <input value={titleDraft} onChange={(event) => setTitleDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void submitRename() }} aria-label={t('piChat.renameTitle')} className="w-72 rounded border border-sky-300 px-2 py-1 text-sm outline-none" autoFocus />
                  <button type="button" onClick={() => void submitRename()} title={t('piChat.save')} className="text-emerald-600"><Check size={16} /></button>
                  <button type="button" onClick={() => setRenaming(false)} title={t('piChat.cancel')} className="text-zinc-400"><X size={16} /></button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-sm font-semibold text-zinc-900">{active?.title ?? t('piChat.title')}</h2>
                  {active && <button type="button" title={t('piChat.rename')} onClick={() => { setTitleDraft(active.title); setRenaming(true) }} className="text-zinc-400 hover:text-sky-600"><Pencil size={13} /></button>}
                </div>
              )}
              <p className="mt-0.5 truncate text-[11px] text-zinc-400">{t('piChat.subtitle')}</p>
            </div>
            {active && (
              <div className="flex items-center gap-2">
                {notice && <span className="text-xs text-emerald-600">{notice}</span>}
                <button type="button" disabled={!active.selectedModel || streaming || actionBusy} onClick={() => void handleCompact()} className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-50 disabled:opacity-40">
                  {t('piChat.compact')}
                </button>
                <select
                  aria-label={t('piChat.model')}
                  value={selectedModel}
                  disabled={streaming || actionBusy || !providersReady}
                  onChange={(event) => {
                    if (!event.target.value) return
                    const [providerId, modelId] = JSON.parse(event.target.value) as [string, string]
                    setActionBusy(true)
                    void setModel(providerId, modelId).catch(() => undefined).finally(() => setActionBusy(false))
                  }}
                  className="max-w-72 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-600 outline-none focus:border-sky-400 disabled:opacity-50"
                >
                  {!selectedModel && <option value="">{t('piChat.selectModel')}</option>}
                  {providers.flatMap((provider) => provider.models.map((model) => (
                    <option key={`${provider.id}/${model}`} value={JSON.stringify([provider.id, model])}>{provider.id} / {model}</option>
                  )))}
                </select>
              </div>
            )}
          </div>
          {active && (
            <div className="mt-3 flex items-center gap-2 rounded-lg bg-zinc-50 px-3 py-2">
              <span className="shrink-0 text-[11px] text-zinc-400">{t('piChat.cwd')}</span>
              <code className="min-w-0 flex-1 truncate text-[11px] text-zinc-600" title={active.cwd}>{active.cwd}</code>
              {contextUsage?.tokens != null && contextUsage.contextWindow && (
                <span className="shrink-0 text-[10px] text-zinc-400">{t('piChat.stats', { used: formatTokens(contextUsage.tokens), total: formatTokens(contextUsage.contextWindow), percent: Math.round(contextUsage.percent ?? 0) })}</span>
              )}
              <button type="button" disabled={streaming} onClick={() => void handleChooseCwd()} title={t('piChat.chooseCwd')} className="rounded px-2 py-1 text-[11px] text-sky-600 hover:bg-sky-50 disabled:opacity-40">{t('piChat.chooseCwd')}</button>
              <button type="button" onClick={() => void window.moonglass.piChat.openDirectory(active.cwd)} title={t('piChat.openCwd')} className="text-zinc-400 hover:text-sky-600"><FolderOpen size={14} /></button>
            </div>
          )}
        </header>

        {apiAvailable && !providersReady && (
          <div className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">
            <Settings size={14} />
            <span className="flex-1">{t('piChat.noProvider')}</span>
            <Link to="/settings" className="font-medium text-amber-900 underline">{t('piChat.configureProvider')}</Link>
          </div>
        )}
        {error && <div className="border-b border-red-200 bg-red-50 px-5 py-2 text-xs text-red-700">{error}</div>}

        <div
          ref={messagesScrollRef}
          className="min-h-0 flex-1 overflow-y-auto"
          aria-label={t('piChat.messagesAria')}
          onScroll={(event) => {
            const element = event.currentTarget
            isNearBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight <= 60
          }}
        >
          {loading && <div className="flex h-full items-center justify-center gap-2 text-sm text-zinc-400"><LoaderCircle size={17} className="animate-spin" />{t('piChat.loading')}</div>}
          {!loading && !active && (
            <div className="flex h-full flex-col items-center justify-center px-8 text-center">
              <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-zinc-800 text-white"><Bot size={27} /></div>
              <h2 className="text-lg font-semibold text-zinc-800">{t('piChat.welcomeTitle')}</h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-zinc-500">{t('piChat.welcomeDescription')}</p>
              <button type="button" onClick={() => void create({ cwd: defaultCwd || undefined })} className="mt-6 rounded-lg bg-sky-600 px-5 py-2.5 text-sm text-white hover:bg-sky-500">{t('piChat.createFirst')}</button>
            </div>
          )}
          {!loading && active && messages.length === 0 && (
            <div className="mx-auto flex h-full max-w-3xl flex-col items-center justify-center px-8 py-10 text-center">
              <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-zinc-800 text-white"><Bot size={23} /></div>
              <h2 className="text-lg font-semibold text-zinc-800">{t('piChat.welcomeTitle')}</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-500">{t('piChat.welcomeDescription')}</p>
              <div className="mt-6 grid w-full grid-cols-2 gap-2">
                {suggestions.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => { setInput(suggestion); textareaRef.current?.focus() }} className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-left text-xs leading-5 text-zinc-600 hover:border-sky-300 hover:bg-sky-50">
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!loading && active && messages.map((message, index) => (
            <PiChatMessageItem
              key={message.id}
              message={message}
              decisionAnswered={message.decisionRequest ? answeredDecisionIds.has(message.decisionRequest.id) : false}
              onDecision={handleDecision}
              isStreaming={streaming && index === messages.length - 1}
            />
          ))}
          <div ref={bottomRef} className="h-2" />
        </div>

        <div className="border-t border-zinc-200 bg-white p-4">
          {imageError && <div className="mx-auto mb-2 max-w-4xl text-xs text-red-600">{imageError}</div>}
          {images.length > 0 && (
            <div className="mx-auto mb-2 flex max-w-4xl gap-2 overflow-x-auto">
              {images.map((image, index) => (
                <div key={`${image.data.slice(0, 32)}-${index}`} className="relative shrink-0">
                  <img src={`data:${image.mimeType};base64,${image.data}`} alt="" className="h-16 w-20 rounded-lg border border-zinc-200 object-cover" />
                  <button type="button" title={t('piChat.removeImage')} onClick={() => setImages((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-zinc-700 text-white"><X size={11} /></button>
                </div>
              ))}
            </div>
          )}
          <div className="mx-auto flex max-w-4xl items-end gap-2 rounded-2xl border border-zinc-300 bg-white p-2 shadow-sm focus-within:border-sky-400 focus-within:ring-2 focus-within:ring-sky-100">
            <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => { if (event.target.files) void addImages(event.target.files); event.target.value = '' }} />
            <button type="button" disabled={!active || streaming} onClick={() => fileInputRef.current?.click()} title={t('piChat.attachImage')} className="mb-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-sky-600 disabled:opacity-40"><Paperclip size={17} /></button>
            <textarea
              ref={textareaRef}
              value={input}
              disabled={!active || !providersReady}
              onChange={(event) => updateInput(event.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={t('piChat.inputPlaceholder')}
              rows={3}
              className="max-h-48 min-h-20 flex-1 resize-none bg-transparent px-1 py-2 text-sm leading-6 outline-none placeholder:text-zinc-400 disabled:cursor-not-allowed"
            />
            {streaming ? (
              <button type="button" disabled={aborting} onClick={() => void abort()} title={t('piChat.stop')} className="mb-1 flex size-9 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white hover:bg-red-500 disabled:opacity-50"><Square size={14} fill="currentColor" /></button>
            ) : (
              <button type="button" disabled={!active || !providersReady || (!input.trim() && images.length === 0)} onClick={handleSend} title={t('piChat.send')} className="mb-1 flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white hover:bg-sky-500 disabled:bg-zinc-200 disabled:text-zinc-400"><Send size={16} /></button>
            )}
          </div>
          <p className="mt-2 text-center text-[10px] text-zinc-400">{t('piChat.globalNote')}</p>
        </div>
      </section>
    </div>
  )
}
