import { Link } from '@tanstack/react-router'
import { useTranslation } from '../i18n'
import { useProjectWorkflow } from '../components/workspace/useProjectWorkflow.ts'
import { WorkspaceView } from '../components/workspace/WorkspaceView.tsx'

export function WorkspacePage(): React.JSX.Element {
  const { t } = useTranslation()
  const c = useProjectWorkflow()
  const { project } = c
  if (!project) {
    return (
      <div className="flex h-full items-center justify-center text-muted">
        {t('workspace.notFound')} <Link to="/projects" className="ml-2 text-accent underline">{t('workspace.backToProjects')}</Link>
      </div>
    )
  }
  return <WorkspaceView c={c} />
}
