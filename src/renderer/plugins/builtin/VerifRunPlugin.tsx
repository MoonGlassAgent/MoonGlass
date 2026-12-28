import { useTranslation } from '../../i18n'
import { VerifRunTab } from '../../components/workspace/VerifRunTab'
import { useWorkbenchShell } from '../../components/shell/workbenchShellContext'
import type { PluginPanelProps } from '../types'

export function VerifRunPluginPanel({ projectId }: PluginPanelProps): React.JSX.Element {
  const { workflow, openChatStage } = useWorkbenchShell()
  const { t } = useTranslation()
  if (!workflow.project || workflow.project.id !== projectId) {
    return <div className="p-4 text-sm text-muted">{t('workbenchShell.shell.projectNotFound')}</div>
  }
  if (workflow.project.currentPhase !== 'VERIF') {
    return <div className="p-4 text-sm text-muted">{t('workbenchShell.canvas.openVerifRunOnly')}</div>
  }
  const ready = { ...workflow, project: workflow.project, visibleMainTab: 'verifrun' }
  return <VerifRunTab c={ready} onSwitchToChat={() => openChatStage(workflow.project?.id)} />
}
