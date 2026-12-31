import { createContext, memo, useContext } from 'react'
import { LoaderCircle, Minimize2, MoreHorizontal, RotateCcw, Ruler } from 'lucide-react'
import { t } from '../../i18n'
import { formatTokens, statsTitle } from './chat-utils.ts'
import type { ChatPanelController } from './useChatPanelController.ts'
import { resolveContextUsageTone, shouldShowContextHealth } from '../shell/shell-utils.ts'

/** 由 Provider 下发控制器，使传给 ChatComposer 的 controls JSX 元素引用保持模块级稳定。 */
export const ChatSessionControlsContext = createContext<ChatPanelController | null>(null)

/** 收口到 ChatComposer 底部控制行的模型切换、上下文占用与「···」会话菜单（替代旧 ChatToolbar） */
export const ChatSessionControls = memo(function ChatSessionControls({ c: propC }: { c?: ChatPanelController }): React.JSX.Element {
  const contextC = useContext(ChatSessionControlsContext)
  const c = propC ?? contextC
  if (!c) throw new Error('ChatSessionControls 缺少会话控制器上下文')
  const {
    sessionInfo, streaming, aborting, providers, ensuring, sessionStats, sessionMenuOpen, setSessionMenuOpen,
    sessionActionBusy, modelSwitchBusy, contextLimitEditing, setContextLimitEditing, contextLimitDraft,
    setContextLimitDraft, contextLimitError, setContextLimitError, selectedModelValue, selectedModelAvailable,
    handleCompactSession, handleRestartSessionFresh, handleFinishAndStartTask, handleSetContextLimit,
    submitContextLimit, handleModelChange
  } = c

  const percent = sessionStats?.contextUsage?.percent
  const showHealth = shouldShowContextHealth(percent)
  const usageTone = resolveContextUsageTone(percent)
  const usagePillClass = usageTone === 'danger'
    ? 'border-danger-border bg-danger-soft text-danger'
    : usageTone === 'warning'
      ? 'border-warning-border bg-warning-soft text-warning'
      : 'border-line bg-canvas text-muted'
  const usageActionBorderClass = usageTone === 'danger' ? 'border-danger-border' : 'border-warning-border'
  const totalTokens = sessionStats?.tokens?.total
  const hasContextStats = Boolean(
    sessionStats
    && (
      (sessionStats.contextUsage?.tokens != null && sessionStats.contextUsage.contextWindow > 0)
      || typeof totalTokens === 'number'
    )
  )
  const contextLabel = hasContextStats && sessionStats
    ? sessionStats.contextUsage?.tokens != null && sessionStats.contextUsage.contextWindow > 0
      ? t('chat.contextUsage', {
        used: formatTokens(sessionStats.contextUsage.tokens),
        total: formatTokens(sessionStats.contextUsage.contextWindow),
        percent: Math.round(percent ?? 0)
      })
      : t('chat.sessionTokensUnknown', { total: formatTokens(totalTokens ?? 0) })
    : ''
  const costSuffix = sessionStats && typeof sessionStats.cost === 'number' && sessionStats.cost > 0
    ? ` · $${sessionStats.cost.toFixed(3)}`
    : ''

  return (
    <>
      <select
        aria-label={t('chat.currentModel')}
        value={selectedModelValue}
        onChange={(event) => void handleModelChange(event.target.value)}
        disabled={!sessionInfo || !sessionInfo.selectedModel || ensuring || modelSwitchBusy || aborting}
        className="max-w-44 truncate rounded-lg border border-transparent bg-transparent px-2 py-1 text-[11px] text-muted outline-none transition-colors hover:border-line hover:bg-hover hover:text-fg focus:border-line disabled:cursor-wait disabled:opacity-50"
        title={streaming ? t('chat.switchModelStopsCurrentTitle') : t('chat.currentModel')}
      >
        <option value="" disabled>{sessionInfo ? t('chat.selectModel') : t('common.loading')}</option>
        {sessionInfo?.selectedModel && !selectedModelAvailable && (
          <option value={selectedModelValue}>
            {sessionInfo.modelLabel || `${sessionInfo.selectedModel.providerId} / ${sessionInfo.selectedModel.modelId}`}{t('chat.modelRestored')}
          </option>
        )}
        {providers.flatMap((provider) =>
          provider.models.map((model) => (
            <option key={`${provider.id} / ${model}`} value={JSON.stringify([provider.id, model])}>
              {provider.name} / {model}
            </option>
          ))
        )}
      </select>

      {ensuring && (
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-faint">
          <LoaderCircle size={11} className="animate-spin" />
          {t('chat.sessionStarting')}
        </span>
      )}

      {hasContextStats && sessionStats && (
        <span
          data-testid="session-context-usage"
          className={`flex min-w-0 max-w-full items-center overflow-hidden rounded-full border text-[11px] ${usagePillClass}`}
          title={statsTitle(sessionStats)}
        >
          <span className="truncate px-2 py-0.5 font-medium tabular-nums">
            {contextLabel}{costSuffix}
          </span>
          {showHealth && (
            <button
              type="button"
              onClick={() => void handleFinishAndStartTask()}
              disabled={!sessionInfo || streaming || sessionActionBusy}
              className={`shrink-0 border-l px-2 py-0.5 hover:bg-surface disabled:opacity-40 ${usageActionBorderClass}`}
              title={t('chat.finishAndStartTitle')}
            >
              {t('chat.finishAndStart')}
            </button>
          )}
        </span>
      )}

      <div className="relative ml-auto shrink-0">
        <button
          type="button"
          onClick={() => {
            if (sessionMenuOpen) setContextLimitEditing(false)
            setSessionMenuOpen(!sessionMenuOpen)
          }}
          disabled={!sessionInfo || streaming || sessionActionBusy}
          className="flex size-7 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg disabled:opacity-40"
          title={t('chat.sessionMenuTitle')}
          aria-label={t('chat.sessionMenuAria')}
          aria-expanded={sessionMenuOpen}
        >
          <MoreHorizontal size={16} />
        </button>
        {sessionMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-[80]"
              onClick={() => {
                setSessionMenuOpen(false)
                setContextLimitEditing(false)
              }}
            />
            <div className="absolute bottom-9 right-0 z-[90] w-64 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-xl">
              <button
                type="button"
                onClick={() => void handleCompactSession()}
                className="flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-hover"
              >
                <Minimize2 size={15} className="mt-0.5 shrink-0 text-accent" />
                <span>
                  <b className="block text-xs font-medium text-fg">{t('chat.compact')}</b>
                  <span className="mt-0.5 block text-[10px] text-muted">{t('chat.compactDesc')}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handleRestartSessionFresh()}
                className="flex w-full items-start gap-2.5 border-t border-line px-3 py-2 text-left hover:bg-hover"
              >
                <RotateCcw size={15} className="mt-0.5 shrink-0 text-warning" />
                <span>
                  <b className="block text-xs font-medium text-fg">{t('chat.restartFresh')}</b>
                  <span className="mt-0.5 block text-[10px] text-muted">{t('chat.restartFreshDesc')}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextLimitError('')
                  setContextLimitDraft(String(sessionStats?.contextUsage?.contextWindow ?? ''))
                  setContextLimitEditing(!contextLimitEditing)
                }}
                className="flex w-full items-start gap-2.5 border-t border-line px-3 py-2 text-left hover:bg-hover"
              >
                <Ruler size={15} className="mt-0.5 shrink-0 text-success" />
                <span>
                  <b className="block text-xs font-medium text-fg">{t('chat.contextLimit')}</b>
                  <span className="mt-0.5 block text-[10px] text-muted">
                    {t('chat.contextLimitDesc')}
                    {sessionStats?.contextWindowStatus === 'custom' && sessionStats.contextWindowOverride != null && (
                      <b className="ml-1 text-success">{t('chat.contextLimitCurrent', { value: formatTokens(sessionStats.contextWindowOverride) })}</b>
                    )}
                  </span>
                </span>
              </button>
              {contextLimitEditing && (
                <div className="border-t border-line px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      autoFocus
                      value={contextLimitDraft}
                      onChange={(event) => {
                        setContextLimitDraft(event.target.value)
                        setContextLimitError('')
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') submitContextLimit()
                      }}
                      placeholder={t('chat.contextLimitPlaceholder')}
                      disabled={sessionActionBusy}
                      className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1 text-xs text-fg outline-none focus:border-accent disabled:opacity-60"
                    />
                    <button
                      type="button"
                      disabled={sessionActionBusy || !sessionInfo?.selectedModel}
                      onClick={submitContextLimit}
                      className="shrink-0 rounded-lg bg-accent-solid px-2 py-1 text-[11px] text-white hover:opacity-90 disabled:opacity-40"
                    >
                      {t('common.save')}
                    </button>
                  </div>
                  {sessionStats?.contextWindowStatus === 'custom' && (
                    <button
                      type="button"
                      disabled={sessionActionBusy}
                      onClick={() => void handleSetContextLimit(null)}
                      className="mt-1.5 rounded-lg border border-line px-2 py-1 text-[11px] text-muted hover:bg-hover disabled:opacity-40"
                    >
                      {t('chat.restoreAuto')}
                    </button>
                  )}
                  {contextLimitError
                    ? <p className="mt-1 text-[10px] text-danger">{contextLimitError}</p>
                    : !sessionInfo?.selectedModel && <p className="mt-1 text-[10px] text-faint">{t('chat.noModelSelected')}</p>}
                </div>
              )}
              </div>
          </>
        )}
      </div>
    </>
  )
})
