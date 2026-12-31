import { type Phase } from '@shared/types'
import { phaseLabel, t } from '../../i18n'
import { ProposedDecisionCard, type VerifRunDecisionEntryView } from '.././verif-run'

import { MessageBubble, DecisionCard } from './ChatMessageBubble.tsx'
import type { ChatPanelController } from './useChatPanelController.ts'
export function ChatMessageList({ phase, loopDecisions, onLoopDecision, c }: { phase: Phase; loopDecisions?: VerifRunDecisionEntryView[]; onLoopDecision?: (decisionId: string, verdict: 'approved' | 'rejected') => Promise<void>; c: ChatPanelController }): React.JSX.Element {
const { t, messages, streaming, historyLimit, setHistoryLimit, decisionDrafts, bottomRef, messagesScrollRef, messagesContentRef, isNearBottomRef, handleDecisionDraft, decisionResponses, pendingDecisions, pendingDecisionIds, visibleMessages, completedDraftCount, allDecisionsReady, scrollToPending, submitAllDecisions, fillAllRecommendedDecisions, canFillRecommended } = c
const lastAssistantIndex = (() => { for (let i = visibleMessages.length - 1; i >= 0; i--) if (visibleMessages[i]?.role === 'assistant') return i; return -1 })()
  return (
    <>
      {/* 消息列表 */}
      <div
        ref={messagesScrollRef}
        className="chat-messages flex-1 overflow-y-auto p-4"
        onScroll={(event) => {
          const element = event.currentTarget
          isNearBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight <= 60
        }}
      >
        <div ref={messagesContentRef}>
        {messages.length === 0 && !streaming && (
          <p className="mt-8 text-center text-sm text-zinc-400">
            {t('chat.emptyHint', { phase: phaseLabel(phase) })}
          </p>
        )}
        {messages.length > historyLimit && (
          <button
            type="button"
            onClick={() => setHistoryLimit((limit) => limit + 60)}
            className="mx-auto rounded border border-zinc-300 px-3 py-1 text-xs text-zinc-600 hover:bg-zinc-100"
          >
            {t('chat.loadOlder', { count: Math.min(60, messages.length - historyLimit) })}
          </button>
        )}
        <div className="flex flex-col gap-3">
          {visibleMessages.map((m, index) => (
            <MessageBubble
              key={m.id}
              msg={m}
              decisionResponse={m.decisionRequest ? decisionResponses.get(m.decisionRequest.id) : undefined}
              decisionDisabled={m.role === 'tool' && Boolean(m.decisionRequest) ? streaming : false}
              onDecision={handleDecisionDraft}
              decisionDraft={m.decisionRequest ? decisionDrafts[m.decisionRequest.id] : undefined}
              decisionHoisted={m.decisionRequest ? pendingDecisionIds.has(m.decisionRequest.id) : false}
              onScrollToPending={scrollToPending}
            />
          ))}
          {streaming && messages.at(-1)?.role !== 'assistant' && (
            <div className="text-sm text-zinc-400">{t('chat.thinking')}</div>
          )}
        </div>
        {pendingDecisions.length > 0 && (
          <div className="mt-3 space-y-3 rounded border border-blue-200 bg-blue-50/60 p-3">
            <span className="block text-xs font-medium text-blue-800">
              {t('chat.pendingDecisions', { done: completedDraftCount, total: pendingDecisions.length })}
              <span className="ml-1 font-normal text-blue-600">{t('chat.decision.hoistedHint')}</span>
            </span>
            {/* 待确认项集中渲染在会话最新位置，不再随消息流被顶上去 */}
            {pendingDecisions.map((request) => (
              <DecisionCard
                key={request.id}
                request={request}
                disabled={streaming}
                onSubmit={handleDecisionDraft}
                draft={decisionDrafts[request.id]}
              />
            ))}
            <div className="flex items-center justify-end gap-3 border-t border-blue-200 pt-2">
              {canFillRecommended && (
                <button
                  type="button"
                  disabled={streaming}
                  onClick={fillAllRecommendedDecisions}
                  className="rounded border border-blue-300 bg-white px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-40"
                >
                  {t('chat.fillAllRecommended')}
                </button>
              )}
              <button
                type="button"
                disabled={!allDecisionsReady || streaming}
                onClick={submitAllDecisions}
                className="rounded bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t('chat.submitAllDecisions')}
              </button>
            </div>
          </div>
        )}
        {/* 验证运行循环决策请示（VERIF-RUN-LOOP §7.1：提案在会话底部集中呈卡，批准/否决直达循环账本） */}
        {loopDecisions && onLoopDecision && loopDecisions.some((decision) => decision.status === 'proposed') && (
          <div className="mt-3 space-y-3 rounded border border-violet-200 bg-violet-50/60 p-3">
            <span className="block text-xs font-medium text-violet-800">
              {t('verifRun.loop.decisionsTitle')}
              <span className="ml-1 font-normal text-violet-600">{t('verifRun.loop.proposedHint')}</span>
            </span>
            {loopDecisions.filter((decision) => decision.status === 'proposed').map((decision) => (
              <ProposedDecisionCard key={decision.id || `${decision.createdAt}-${decision.action.prompt}`} decision={decision} onDecide={onLoopDecision} />
            ))}
          </div>
        )}
        <div ref={bottomRef} />
        </div>
      </div>
    </>
  )
}
