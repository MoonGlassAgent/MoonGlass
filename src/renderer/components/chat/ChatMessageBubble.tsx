import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { type AgentDecisionRequest, type AgentDecisionResponse, type AgentUiMessage } from '@shared/types'
import { DECISION_RESPONSE_PREFIX, initialDecisionSelection } from '@shared/agent-interaction'
import { FILE_REFERENCE_SOURCE, isFileReference } from '@shared/file-reference'
import { ENTITY_URI_SOURCE, fileRefToEntityUri, formatEntityUri, parsePresentUiEvent } from '@shared/plugin-contract'
import { useTranslation, t } from '../../i18n'
import { MarkdownPreview, dispatchOpenEntityUri } from '../MarkdownPreview.tsx'
import { PluginInlineCardHost } from '../../plugins/PluginInlineCardHost.tsx'
import { useThrottledValue } from '../../hooks/useThrottledValue.ts'

const timeFormattersByLocale = new Map<string, Intl.DateTimeFormat>()

/** 按 locale 复用 Intl.DateTimeFormat，避免每次气泡渲染重复构造格式化器。 */
export function formatBubbleTime(timestamp: number, locale: string): string {
  let formatter = timeFormattersByLocale.get(locale)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    timeFormattersByLocale.set(locale, formatter)
  }
  return formatter.format(timestamp)
}

/** 只读面板（BatchSessionPeek）的决策回调占位：模块级稳定引用，配合 memo 避免无意义重渲染 */
export const noopDecision = (): void => { /* 只读面板不响应决策 */ }

/** 决策草稿变更回调：稳定引用，保证 MessageBubble 的 memo 不被每次渲染的新闭包击穿 */
function MessageBubbleImpl({
  msg,
  decisionResponse,
  decisionDisabled,
  onDecision,
  decisionDraft,
  decisionHoisted,
  onScrollToPending,
  decisionReadOnly,
  onGoToSession, isStreaming = false
}: {
  msg: AgentUiMessage
  decisionResponse?: AgentDecisionResponse
  decisionDisabled: boolean
  onDecision: (request: AgentDecisionRequest, selectedIds: string[], customText: string) => void
  decisionDraft?: { selectedIds: string[]; customText: string }
  /** 未确认的决策卡被提升到会话底部集中处理；原位置只留占位标记 */
  decisionHoisted?: boolean
  onScrollToPending?: () => void
  /** 只读回看（BatchSessionPeek）：未答复的决策卡降级为提示卡 + 跳转入口，不呈现假可操作 UI */
  decisionReadOnly?: boolean
  onGoToSession?: () => void
  /** 当前正在流式输出的气泡：流结束翻 false 时立即 flush 最终全文 */
  isStreaming?: boolean
}): React.JSX.Element {
  const { t, locale } = useTranslation()
  const thinkingRef = useRef<HTMLDetailsElement>(null)
  const [thinkingOpen, setThinkingOpen] = useState(true)
  const [toolOpen, setToolOpen] = useState(true)
  const time = useMemo(() => formatBubbleTime(msg.timestamp, locale), [locale, msg.timestamp])
  const throttledText = useThrottledValue(msg.text, 70, isStreaming)

  if (msg.role === 'user') {
    const displayText = msg.decisionResponse
      ? msg.text.split(/\r?\n/).filter((line) => !line.startsWith(DECISION_RESPONSE_PREFIX)).join('\n')
      : msg.text
    return (
      <div style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 120px' }} className="message-user self-end rounded-lg bg-blue-600 px-3 py-2 text-sm whitespace-pre-wrap text-white">
        {msg.images && msg.images.length > 0 && (
          <span className="mb-1 flex flex-wrap gap-1.5">
            {msg.images.map((image, index) => (
              <img
                key={index}
                src={`data:${image.mimeType};base64,${image.data}`}
                alt={t('chat.imagePreviewAlt')}
                className="max-w-72 rounded border border-white/40"
              />
            ))}
          </span>
        )}
        <span className="block"><EntityReferenceText text={displayText} tone="user" /></span>
        <span className="mt-1 block text-right text-[10px] text-blue-100">{time}</span>
      </div>
    )
  }

  if (msg.role === 'tool') {
    const presentEvent = !msg.isError
      ? parsePresentUiEvent({ text: msg.text, toolName: msg.toolName, toolInput: msg.toolInput })
      : null
    if (presentEvent) {
      return (
        <div className="w-full max-w-2xl self-start space-y-1">
          <PluginInlineCardHost event={presentEvent} />
          <details className="rounded border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] text-zinc-500">
            <summary className="cursor-pointer font-mono">{msg.toolName}</summary>
            <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap">{msg.text}</pre>
          </details>
        </div>
      )
    }
    if (msg.decisionRequest) {
      // 只读回看中的未答复决策：降级为提示卡（回看里出现看似可点实则无效的选项是误导），
      // 引导用户切到该会话处理；已答复的决策仍按原样展示（回看价值：当时决定了什么）
      if (decisionReadOnly && !decisionResponse) {
        return (
          <div className="message-tool w-full max-w-2xl self-start rounded border border-orange-200 bg-orange-50/60 px-3 py-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="size-1.5 animate-pulse rounded-full bg-orange-500" />
              <span className="min-w-0 flex-1 truncate font-medium text-orange-800">{t('chat.tabs.pendingNotice', { title: msg.decisionRequest.title })}</span>
              {onGoToSession && (
                <button
                  type="button"
                  onClick={onGoToSession}
                  className="shrink-0 rounded border border-orange-300 bg-white px-2.5 py-1 text-[11px] font-medium text-orange-700 hover:bg-orange-100"
                >
                  {t('chat.tabs.goToSession')}
                </button>
              )}
            </div>
            <div className="mt-1 text-[11px] text-orange-600">{t('chat.tabs.pendingNoticeHint', { count: msg.decisionRequest.options.length })}</div>
          </div>
        )
      }
      // 待确认项已提升到底部：原位置留可点击的占位标记，避免用户在长会话中翻找
      if (decisionHoisted) {
        return (
          <button
            type="button"
            onClick={onScrollToPending}
            className="message-tool w-full max-w-2xl self-start rounded border border-dashed border-blue-300 bg-blue-50/50 px-3 py-1.5 text-left text-xs text-blue-600 hover:bg-blue-50"
          >
            ▸ {t('chat.decision.hoisted', { title: msg.decisionRequest.title })}
          </button>
        )
      }
      return (
        <DecisionCard
          request={msg.decisionRequest}
          response={decisionResponse}
          disabled={decisionDisabled}
          onSubmit={onDecision}
          draft={decisionDraft}
        />
      )
    }
    return (
      <details
        open={toolOpen}
        onToggle={(event) => setToolOpen(event.currentTarget.open)}
        className={`message-tool w-full rounded border px-3 py-1.5 text-xs ${msg.isError ? 'border-red-200 bg-red-50' : 'border-zinc-200 bg-zinc-50'}`}
      >
        <summary className="cursor-pointer text-zinc-600">
          🔧 {t('chat.toolCall')}<span className="font-mono">{msg.toolName ?? 'tool'}</span>
          {msg.isError ? (
            <span className="ml-2 text-red-600">{t('chat.toolFailed')}</span>
          ) : (
            <span className="ml-2 text-emerald-600">{t('chat.toolDone')}</span>
          )}
          <span className="ml-2 text-[10px] text-zinc-400">{time}</span>
        </summary>
        {msg.toolInput && (
          <div className="mt-2 border-t border-zinc-200 pt-2">
            <div className="mb-1 font-medium text-zinc-500">{t('chat.toolInputLabel')}</div>
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded bg-white p-2 font-mono text-zinc-700">{msg.toolInput}</pre>
          </div>
        )}
        <div className="mt-2 border-t border-zinc-200 pt-2">
          <div className={`mb-1 font-medium ${msg.isError ? 'text-red-600' : 'text-zinc-500'}`}>
            {msg.isError ? t('chat.toolOutputError') : t('chat.toolOutput')}
          </div>
          <pre className={`max-h-56 overflow-auto whitespace-pre-wrap rounded bg-white p-2 ${msg.isError ? 'text-red-700' : 'text-zinc-700'}`}><EntityReferenceText text={msg.text} /></pre>
        </div>
      </details>
    )
  }

  return (
    <div
      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 120px' }}
      className={`message-assistant self-start rounded-lg border px-3 py-2 text-sm ${
        msg.isError
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-zinc-200 bg-white text-zinc-800'
      }`}
    >
      <div className="chat-markdown">
        <MarkdownPreview content={throttledText} linkFileReferences />
      </div>
      {msg.images && msg.images.length > 0 && (
        <span className="mt-1 flex flex-wrap gap-1.5">
          {msg.images.map((image, index) => (
            <img
              key={index}
              src={`data:${image.mimeType};base64,${image.data}`}
              alt={t('chat.imagePreviewAlt')}
              className="max-w-72 rounded border border-zinc-200"
            />
          ))}
        </span>
      )}
      <span className="mt-1 block text-[10px] text-zinc-400">{time}</span>
      {msg.thinking && (
        <details
          ref={thinkingRef}
          open={thinkingOpen}
          className="mt-2 rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-500"
        >
          <summary
            className="cursor-pointer select-none"
            onClick={(e) => {
              // 用户手动点击时切换状态，不受 observer 覆盖
              e.preventDefault()
              setThinkingOpen((v) => !v)
            }}
          >
            {t('chat.thinkingProcess')} {thinkingOpen ? '▾' : '▸'}
          </summary>
          <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap text-zinc-600">{msg.thinking}</pre>
        </details>
      )}
    </div>
  )
}

/** 消息气泡 memo 化：会话消息多（上限 320 条且单条可含大段 markdown）时，输入框每次击键不再重渲染整列气泡 */
export type MessageBubbleProps = Parameters<typeof MessageBubbleImpl>[0]

/** 非决策卡消息忽略 decisionDisabled，避免 streaming 翻转击穿整列普通气泡的 memo。 */
export function messageBubblePropsEqual(previous: MessageBubbleProps, next: MessageBubbleProps): boolean {
  const previousDecision = previous.msg.role === 'tool' && Boolean(previous.msg.decisionRequest)
  const nextDecision = next.msg.role === 'tool' && Boolean(next.msg.decisionRequest)
  return previous.msg === next.msg
    && previous.decisionResponse === next.decisionResponse
    && (previousDecision || nextDecision ? previous.decisionDisabled === next.decisionDisabled : true)
    && previous.onDecision === next.onDecision
    && previous.decisionDraft === next.decisionDraft
    && previous.decisionHoisted === next.decisionHoisted
    && previous.onScrollToPending === next.onScrollToPending
    && previous.decisionReadOnly === next.decisionReadOnly
    && previous.onGoToSession === next.onGoToSession
    && previous.isStreaming === next.isStreaming
}

export const MessageBubble = memo(MessageBubbleImpl, messageBubblePropsEqual)

const REFERENCE_TEXT_PATTERN = new RegExp(`(${ENTITY_URI_SOURCE}|${FILE_REFERENCE_SOURCE})`, 'g')

function EntityReferenceText({ text, tone = 'default' }: { text: string; tone?: 'default' | 'user' }): React.JSX.Element {
  const { t } = useTranslation()
  const parts = text.split(REFERENCE_TEXT_PATTERN)
  return (
    <>
      {parts.map((part, index) => {
        if (isFileReference(part)) {
          const uri = fileRefToEntityUri(part)
          return (
            <button
              key={`${part}-${index}`}
              type="button"
              className={tone === 'user'
                ? 'inline-flex items-center gap-1 rounded-full border border-white/30 bg-white/15 px-1.5 py-0 font-mono text-[11px] text-white hover:bg-white/25'
                : 'font-mono text-blue-600 underline decoration-blue-300 underline-offset-2 hover:text-blue-800'}
              title={t('chat.openFile')}
              onClick={() => {
                if (uri) dispatchOpenEntityUri(formatEntityUri(uri))
                else window.dispatchEvent(new CustomEvent('moonglass-open-project-file', { detail: { path: part } }))
              }}
            >
              {part}
            </button>
          )
        }
        if (part.startsWith('mg://')) {
          return (
            <button
              key={`${part}-${index}`}
              type="button"
              title={part}
              onClick={() => dispatchOpenEntityUri(part)}
              className={tone === 'user'
                ? 'mx-0.5 inline-flex max-w-full items-center rounded-full border border-white/40 bg-white/20 px-2 py-0.5 text-xs font-medium text-white hover:bg-white/30'
                : 'mx-0.5 inline-flex max-w-full items-center gap-1 rounded-full border border-accent/30 bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent hover:border-accent'}
            >
              {part.startsWith('mg://') ? part.slice(5) : part}
            </button>
          )
        }
        return <span key={index}>{part}</span>
      })}
    </>
  )
}

export function DecisionCard({
  request,
  response,
  disabled,
  onSubmit,
  draft
}: {
  request: AgentDecisionRequest
  response?: AgentDecisionResponse
  disabled: boolean
  onSubmit: (request: AgentDecisionRequest, selectedIds: string[], customText: string) => void
  draft?: { selectedIds: string[]; customText: string }
}): React.JSX.Element {
  const { t } = useTranslation()
  const [selectedIds, setSelectedIds] = useState<string[]>(response?.selectedIds ?? draft?.selectedIds ?? initialDecisionSelection(request))
  const [customText, setCustomText] = useState(response?.customText ?? draft?.customText ?? '')
  const [error, setError] = useState('')
  // “填入全部推荐项”从外部写入草稿时同步本地勾选状态（用户点击卡片提交时 draft 与本地一致，无副作用）
  useEffect(() => {
    if (!draft) return
    setSelectedIds(draft.selectedIds)
    setCustomText(draft.customText ?? '')
  }, [draft])
  const locked = Boolean(response || draft)

  const toggle = (id: string): void => {
    if (locked || disabled) return
    setError('')
    setSelectedIds((current) => request.mode === 'single'
      ? [id]
      : current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  const submit = (): void => {
    if (request.required && selectedIds.length === 0 && !customText.trim()) {
      setError(t('chat.decision.requiredError'))
      return
    }
    onSubmit(request, selectedIds, customText.trim())
  }

  return (
    <section className="decision-card w-full max-w-2xl self-start overflow-hidden rounded-md border border-zinc-300 bg-white shadow-sm">
      <header className="border-b border-zinc-200 bg-zinc-50 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-zinc-900">{request.title}</h3>
          <span className="shrink-0 text-xs text-zinc-500">{request.mode === 'single' ? t('chat.decision.single') : t('chat.decision.multiple')}</span>
        </div>
        {request.prompt && <p className="mt-1 text-xs leading-5 text-zinc-600">{request.prompt}</p>}
      </header>

      <div className="space-y-2 p-3">
        {request.options.map((option) => {
          const selected = selectedIds.includes(option.id)
          return (
            <label
              key={option.id}
              className={`flex cursor-pointer items-start gap-3 rounded border px-3 py-2.5 transition-colors ${
                selected ? 'border-blue-500 bg-blue-50' : 'border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50'
              } ${locked || disabled ? 'cursor-default' : ''}`}
            >
              <input
                type={request.mode === 'single' ? 'radio' : 'checkbox'}
                name={`decision-${request.id}`}
                checked={selected}
                disabled={locked || disabled}
                onChange={() => toggle(option.id)}
                className="mt-0.5 h-4 w-4 accent-blue-600"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-zinc-800">
                  {option.label}
                  {option.recommended && (
                    <span className="rounded-sm border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-normal text-emerald-700">{t('chat.decision.recommended')}</span>
                  )}
                </span>
                {option.description && <span className="mt-0.5 block text-xs leading-5 text-zinc-500">{option.description}</span>}
              </span>
            </label>
          )
        })}

        {request.allowCustom && (
          <label className="block pt-1">
            <span className="mb-1.5 block text-xs font-medium text-zinc-600">{request.customLabel ?? t('chat.decision.customLabel')}</span>
            <textarea
              rows={3}
              value={customText}
              disabled={locked || disabled}
              onChange={(event) => {
                setCustomText(event.target.value)
                setError('')
              }}
              placeholder={t('chat.decision.customPlaceholder')}
              className="w-full resize-y rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-blue-500 disabled:bg-zinc-50 disabled:text-zinc-600"
            />
          </label>
        )}

        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs text-zinc-500">
            {response ? t('chat.decision.submitted') : draft ? t('chat.decision.drafted') : disabled ? t('chat.decision.waitingAgent') : t('chat.decision.noImmediateTrigger')}
          </span>
          {!locked && (
            <button
              type="button"
              disabled={disabled}
              onClick={submit}
              className="rounded bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {t('chat.decision.complete')}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
