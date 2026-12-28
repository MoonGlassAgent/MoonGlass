import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { type AgentUiMessage } from '@shared/types'
import { useChatStore } from '../../store/chatStore'
import { useTranslation, t } from '../../i18n'

import type { SessionInfo } from './SessionTabs.tsx'
import { MessageBubble, noopDecision } from './ChatMessageBubble.tsx'
export function BatchSessionPeek({ projectId, session, onClose }: { projectId: string; session: SessionInfo; onClose: () => void }): React.JSX.Element {
  const { t } = useTranslation()
  const switchSession = useChatStore((store) => store.switchSession)
  const [messages, setMessages] = useState<AgentUiMessage[]>([])
  const [loadError, setLoadError] = useState('')
  const [running, setRunning] = useState(session.isRunning)
  /** 只读回看中的待确认决策入口：切到该会话处理并关闭回看 */
  const goToSession = useCallback((): void => {
    onClose()
    void switchSession(session.name, projectId)
  }, [onClose, projectId, switchSession, session.name])

  const load = useCallback(async (): Promise<void> => {
    try {
      setMessages(await window.moonglass.agent.getSessionMessages(projectId, session.name))
      // 同步刷新运行标记：批次结束后停止轮询
      const sessions = await window.moonglass.agent.listSessions(projectId)
      setRunning(sessions.find((item) => item.name === session.name)?.isRunning ?? false)
    } catch (reason) {
      setLoadError(reason instanceof Error ? reason.message : String(reason))
    }
  }, [projectId, session.name])

  useEffect(() => {
    void load()
    if (!running) return
    const timer = window.setInterval(() => void load(), 5_000)
    return () => window.clearInterval(timer)
  }, [load, running])

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/30 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('chat.tabs.batchDialogAria', { label: session.label })}
        className="flex h-[80vh] w-full max-w-3xl flex-col rounded-md border border-zinc-300 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2">
          <h2 className="text-sm font-semibold text-zinc-900">
            {session.label.replace(/\s*\([^)]*\)$/, '')}
            <span className={`ml-2 text-xs font-normal ${running ? 'text-amber-600' : 'text-zinc-400'}`}>
              {running ? t('chat.tabs.runningReadonly') : t('chat.tabs.finishedReadonly')}
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('chat.tabs.closePeekAria')}
            className="flex h-6 w-6 items-center justify-center rounded text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {loadError && <p className="text-xs text-red-600">{loadError}</p>}
          {!loadError && messages.length === 0 && (
            <p className="mt-8 text-center text-sm text-zinc-400">{t('chat.tabs.emptyBatch')}</p>
          )}
          <div className="flex flex-col gap-3">
            {messages.map((m) => (
              <MessageBubble
                key={m.id}
                msg={m}
                decisionDisabled
                onDecision={noopDecision}
                decisionReadOnly
                onGoToSession={goToSession}
              />
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
