import { Link } from '@tanstack/react-router'
import type { Phase } from '@shared/types'
import type { VerifRunDecisionEntryView } from './verif-run'
import { phaseLabel, useTranslation } from '../i18n'
import { ChatMessageList } from './chat/ChatMessageList.tsx'
import { ChatComposer } from './chat/ChatComposer.tsx'
import { ChatSessionControls, ChatSessionControlsContext } from './chat/ChatSessionControls.tsx'
import { useChatPanelController } from './chat/useChatPanelController.ts'
export { SessionTabs } from './chat/SessionTabs.tsx'
export { BatchSessionPeek } from './chat/BatchSessionPeek.tsx'

const STABLE_CHAT_CONTROLS = <ChatSessionControls />

interface ChatPanelProps {
  projectId: string
  phase: Phase
  loopDecisions?: VerifRunDecisionEntryView[]
  onLoopDecision?: (decisionId: string, verdict: 'approved' | 'rejected') => Promise<void>
}

export function ChatPanel({ projectId, phase, loopDecisions, onLoopDecision }: ChatPanelProps): React.JSX.Element {
  const { t } = useTranslation()
  const c = useChatPanelController({ projectId, phase })
  const { sessionInfo, providerHint } = c
  if (sessionInfo && !sessionInfo.providersReady) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-muted">
          <p className="font-medium text-fg">{t('chat.readyTitle', { phase: phaseLabel(phase) })}</p>
          <p className="mt-2 text-sm">{providerHint || t('chat.readingProviderConfig')}</p>
          <p className="mt-1 text-sm">
            {t('chat.goToSettingsPrefix')}
            <Link to="/settings" className="mx-1 text-accent underline">
              {t('chat.goToSettingsLink')}
            </Link>
            {t('chat.goToSettingsSuffix')}
          </p>
        </div>
      </div>
    )
  }
  return (
    <ChatSessionControlsContext.Provider value={c}>
      <div className="chat-surface flex h-full min-h-0 flex-col bg-canvas">
        <ChatMessageList phase={phase} loopDecisions={loopDecisions} onLoopDecision={onLoopDecision} c={c} />
        <ChatComposer
          history={c.inputHistory}
          disabled={c.streaming}
          aborting={c.aborting}
          resetKey={`${projectId}:${c.sessionInfo?.sessionName ?? ''}`}
          onSend={c.send}
          onAbort={c.abort}
          composerHeight={c.composerHeight}
          setComposerHeight={c.setComposerHeight}
          controls={STABLE_CHAT_CONTROLS}
        />
      </div>
    </ChatSessionControlsContext.Provider>
  )
}
