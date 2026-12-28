import { Minimize2, MoreVertical, RotateCcw, Ruler } from 'lucide-react'
import { type Phase } from '@shared/types'
import { phaseLabel, t } from '../../i18n'

import { formatTokens, statsTitle } from './chat-utils.ts'
import type { ChatPanelController } from './useChatPanelController.ts'
export function ChatToolbar({ phase, c }: { phase: Phase; c: ChatPanelController }): React.JSX.Element {
const { t, sessionInfo, streaming, aborting, providers, ensuring, sessionStats, sessionMenuOpen, setSessionMenuOpen, sessionActionBusy, modelSwitchBusy, contextLimitEditing, setContextLimitEditing, contextLimitDraft, setContextLimitDraft, contextLimitError, setContextLimitError, selectedModelValue, selectedModelAvailable, handleCompactSession, handleRestartSessionFresh, handleFinishAndStartTask, handleSetContextLimit, submitContextLimit, handleModelChange } = c
  return (
      <div className="chat-toolbar relative z-40 flex items-center justify-between border-b border-zinc-200 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-zinc-700">
            🤖 {t('chat.phaseAgent', { phase: phaseLabel(phase) })}
          </span>
          {sessionInfo && (
            <span className="text-xs text-zinc-400">
              · {sessionInfo.sessionName === 'main' ? t('chat.mainSession') : sessionInfo.sessionName}
            </span>
          )}
          {ensuring && <span className="text-xs text-zinc-400">{t('chat.sessionStarting')}</span>}
          {!ensuring && (
            <span className={`text-xs ${streaming ? 'text-amber-600' : 'text-emerald-600'}`}>
              {streaming ? t('chat.statusRunning') : t('chat.statusReady')}
            </span>
          )}

        </div>

        <div className="flex items-center gap-2">
          {sessionStats && (
            <span
              className={`whitespace-nowrap rounded border px-2 py-1 text-[11px] ${
                (sessionStats.contextUsage?.percent ?? 0) >= 90
                  ? 'border-red-300 bg-red-50 text-red-700'
                  : (sessionStats.contextUsage?.percent ?? 0) >= 70
                    ? 'border-amber-300 bg-amber-50 text-amber-700'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-500'
              }`}
              title={statsTitle(sessionStats)}
            >
              {sessionStats.contextUsage?.tokens != null
                ? t('chat.contextUsage', { used: formatTokens(sessionStats.contextUsage.tokens), total: formatTokens(sessionStats.contextUsage.contextWindow), percent: Math.round(sessionStats.contextUsage.percent ?? 0) })
                : t('chat.sessionTokensUnknown', { total: formatTokens(sessionStats.tokens.total) })}
              {typeof sessionStats.cost === 'number' && sessionStats.cost > 0 ? ` · $${sessionStats.cost.toFixed(3)}` : ''}
            </span>
          )}
          {/* M2 §3.3：上下文占用 ≥60% 时的引导动作（与主进程 60% 提醒阈值一致） */}
          {sessionStats && (sessionStats.contextUsage?.percent ?? 0) >= 60 && (
            <button
              type="button"
              onClick={() => void handleFinishAndStartTask()}
              disabled={!sessionInfo || streaming || sessionActionBusy}
              className="whitespace-nowrap rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] text-amber-700 hover:bg-amber-100 disabled:opacity-40"
              title={t('chat.finishAndStartTitle')}
            >
              {t('chat.finishAndStart')}
            </button>
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                if (sessionMenuOpen) setContextLimitEditing(false)
                setSessionMenuOpen((open) => !open)
              }}
              disabled={!sessionInfo || streaming || sessionActionBusy}
              className="flex h-7 w-7 items-center justify-center rounded border border-zinc-300 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-40"
              title={t('chat.sessionMenuTitle')}
              aria-label={t('chat.sessionMenuAria')}
            >
              <MoreVertical size={15} />
            </button>
            {sessionMenuOpen && <div className="absolute right-0 top-8 z-[80] w-64 border border-zinc-200 bg-white py-1 shadow-lg">
              <button type="button" onClick={() => void handleCompactSession()} className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-zinc-50"><Minimize2 size={15} className="mt-0.5 shrink-0 text-blue-600" /><span><b className="block text-xs text-zinc-800">{t('chat.compact')}</b><span className="mt-0.5 block text-[10px] text-zinc-500">{t('chat.compactDesc')}</span></span></button>
              <button type="button" onClick={() => void handleRestartSessionFresh()} className="flex w-full items-start gap-2 border-t border-zinc-100 px-3 py-2 text-left hover:bg-zinc-50"><RotateCcw size={15} className="mt-0.5 shrink-0 text-amber-600" /><span><b className="block text-xs text-zinc-800">{t('chat.restartFresh')}</b><span className="mt-0.5 block text-[10px] text-zinc-500">{t('chat.restartFreshDesc')}</span></span></button>
              <button
                type="button"
                onClick={() => {
                  setContextLimitError('')
                  setContextLimitDraft(String(sessionStats?.contextUsage?.contextWindow ?? ''))
                  setContextLimitEditing((editing) => !editing)
                }}
                className="flex w-full items-start gap-2 border-t border-zinc-100 px-3 py-2 text-left hover:bg-zinc-50"
              >
                <Ruler size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>
                  <b className="block text-xs text-zinc-800">{t('chat.contextLimit')}</b>
                  <span className="mt-0.5 block text-[10px] text-zinc-500">
                    {t('chat.contextLimitDesc')}
                    {sessionStats?.contextWindowStatus === 'custom' && sessionStats.contextWindowOverride != null && (
                      <b className="ml-1 text-emerald-600">{t('chat.contextLimitCurrent', { value: formatTokens(sessionStats.contextWindowOverride) })}</b>
                    )}
                  </span>
                </span>
              </button>
              {contextLimitEditing && (
                <div className="border-t border-zinc-100 px-3 py-2">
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
                      className="min-w-0 flex-1 rounded border border-zinc-300 px-2 py-1 text-xs outline-none focus:border-blue-500 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      disabled={sessionActionBusy || !sessionInfo?.selectedModel}
                      onClick={submitContextLimit}
                      className="shrink-0 rounded bg-blue-600 px-2 py-1 text-[11px] text-white hover:bg-blue-500 disabled:opacity-40"
                    >
                      {t('common.save')}
                    </button>
                    {sessionStats?.contextWindowStatus === 'custom' && (
                      <button
                        type="button"
                        disabled={sessionActionBusy}
                        onClick={() => void handleSetContextLimit(null)}
                        className="shrink-0 rounded border border-zinc-300 px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-100 disabled:opacity-40"
                      >
                        {t('chat.restoreAuto')}
                      </button>
                    )}
                  </div>
                  {contextLimitError
                    ? <p className="mt-1 text-[10px] text-red-600">{contextLimitError}</p>
                    : !sessionInfo?.selectedModel && <p className="mt-1 text-[10px] text-zinc-400">{t('chat.noModelSelected')}</p>}
                </div>
              )}
            </div>}
          </div>
          <span className="text-[11px] text-zinc-400">{t('chat.currentModel')}</span>
          <select
          value={selectedModelValue}
          onChange={(event) => void handleModelChange(event.target.value)}
          disabled={!sessionInfo || !sessionInfo.selectedModel || ensuring || modelSwitchBusy || aborting}
          className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 disabled:cursor-wait disabled:opacity-60"
          title={streaming ? t('chat.switchModelStopsCurrentTitle') : t('chat.currentModel')}
        >
          <option value="" disabled>
            {sessionInfo ? t('chat.selectModel') : t('common.loading')}
          </option>
          {sessionInfo?.selectedModel && !selectedModelAvailable && (
            <option value={selectedModelValue}>
              {sessionInfo.modelLabel || `${sessionInfo.selectedModel.providerId} / ${sessionInfo.selectedModel.modelId}`}{t('chat.modelRestored')}
            </option>
          )}
          {providers.flatMap((p) =>
            p.models.map((m) => (
              <option key={`${p.id} / ${m}`} value={JSON.stringify([p.id, m])}>
                {p.name} / {m}
              </option>
            ))
          )}
        </select>
        </div>
      </div>
  )
}
