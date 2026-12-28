import { useEffect, useRef } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from '../../i18n'
import { useAppStore } from '../../store/appStore'

import { ChatPanel } from '../ChatPanel'
import { VerifRunTab } from '../workspace/VerifRunTab'
import { useWorkbenchShell } from './workbenchShellContext'
import { WelcomeStage } from './WelcomeStage'
import { GeneralAssistantPane } from './GeneralAssistantPane'
import { LAST_PROJECT_STORAGE_KEY } from './shell-utils'

export function ConversationStage(): React.JSX.Element | null {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { workflow, mode, pathname, isDsh, stageView, openProject, openWelcome, openChatStage } = useWorkbenchShell()
  const restoredRef = useRef(false)

  useEffect(() => {
    if (restoredRef.current || pathname !== '/' || mode !== 'welcome') return
    restoredRef.current = true
    const restore = async (): Promise<void> => {
      let list = useAppStore.getState().projects
      if (list.length === 0) {
        await useAppStore.getState().refreshProjects().catch(() => undefined)
        list = useAppStore.getState().projects
      }
      const lastId = localStorage.getItem(LAST_PROJECT_STORAGE_KEY)
      if (lastId && list.some((project) => project.id === lastId)) openProject(lastId)
    }
    void restore()
  }, [mode, openProject, pathname])

  useEffect(() => {
    if (isDsh && pathname === '/pi-chat') {
      void navigate({ to: '/projects', replace: true })
    }
  }, [isDsh, navigate, pathname])

  if (mode === 'project') {
    if (!workflow.project) {
      if (!workflow.projectLoaded) {
        return <div className="flex h-full items-center justify-center bg-canvas text-sm text-muted">{t('common.loading')}</div>
      }
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3 bg-canvas text-sm text-muted">
          <p>{t('workbenchShell.shell.projectNotFound')}</p>
          <button type="button" onClick={openWelcome} className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs text-accent hover:border-accent">
            {t('workbenchShell.shell.backToWelcome')}
          </button>
        </div>
      )
    }
    const project = workflow.project
    const isVerif = project.currentPhase === 'VERIF'
    const showVerifRunStage = isVerif && stageView === 'verifrun'
    const readyWorkflow = { ...workflow, project, visibleMainTab: 'verifrun' as const }
    return (
      <div className="relative h-full min-h-0 w-full">
        <div className={showVerifRunStage ? 'hidden' : 'h-full min-h-0'} data-testid="workspace-chat-stage">
          <ChatPanel
            projectId={project.id}
            phase={project.currentPhase}
            loopDecisions={workflow.verifRunData?.decisions ?? []}
            onLoopDecision={workflow.handleRunLoopDecide}
          />
        </div>
        {isVerif && (
          <div className={showVerifRunStage ? 'h-full min-h-0 bg-canvas' : 'hidden'} data-testid="workspace-verifrun-stage">
            <VerifRunTab c={readyWorkflow} onSwitchToChat={() => openChatStage(project.id)} />
          </div>
        )}
      </div>
    )
  }

  if (mode === 'assistant' && !isDsh) return <GeneralAssistantPane />
  if (mode === 'assistant' && isDsh) return null
  return <WelcomeStage />
}
