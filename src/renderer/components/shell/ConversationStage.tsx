import { useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from '../../i18n'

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
  const shouldShowVerifStage = mode === 'project' && workflow.project?.currentPhase === 'VERIF' && stageView === 'verifrun'
  const isVerifProject = mode === 'project' && workflow.project?.currentPhase === 'VERIF'
  const [verifStageMounted, setVerifStageMounted] = useState(shouldShowVerifStage)

  // 首屏默认聊天视图时延后挂载隐藏态 VerifRunTab（切到验证页立即挂载；挂载后仍 CSS 切换保留状态）
  useEffect(() => {
    if (shouldShowVerifStage) {
      setVerifStageMounted(true)
      return undefined
    }
    if (verifStageMounted || !isVerifProject) return undefined
    const timer = setTimeout(() => setVerifStageMounted(true), 1_500)
    return () => clearTimeout(timer)
  }, [shouldShowVerifStage, verifStageMounted, isVerifProject])

  useEffect(() => {
    if (restoredRef.current || pathname !== '/' || mode !== 'welcome') return
    restoredRef.current = true
    // 直接恢复上次打开的项目，不再先串行等待 project.list 全量列表；
    // 项目存在性由 useProjectWorkflow 的 project.get 立即核验，无效 id 走原有项目不存在兜底页
    const lastId = localStorage.getItem(LAST_PROJECT_STORAGE_KEY)
    if (lastId) openProject(lastId)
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
        {isVerif && verifStageMounted && (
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
