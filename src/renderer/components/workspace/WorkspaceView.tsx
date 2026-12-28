import { APP_INFO } from '@shared/app-info'
import { PHASE_ORDER } from '@shared/types'
import { ManagedRunDialog } from './ManagedRunDialog.tsx'
import { ChangeRequestModal } from './ChangeRequestModal.tsx'
import { ArtifactDriftModal } from './ArtifactDriftModal.tsx'
import { WorkspaceHeader } from './WorkspaceHeader.tsx'
import { WorkspaceMain } from './WorkspaceMain.tsx'
import type { ProjectWorkflowController } from './useProjectWorkflow.ts'

export function WorkspaceView({ c }: { c: ProjectWorkflowController }): React.JSX.Element | null {
  if (!c.project) return null
  const ready = { ...c, project: c.project }
  const { t, project } = ready
  return (
    <div className="workspace-shell flex h-full flex-col">
      <ManagedRunDialog c={ready} />
      <ChangeRequestModal c={ready} />
      <ArtifactDriftModal c={ready} />
      <WorkspaceHeader c={ready} />
      <WorkspaceMain c={ready} />
      <footer className="workspace-status shrink-0 flex items-center gap-4 border-t border-line bg-surface px-4 py-1.5 text-xs text-muted">
        <span>{t('workspace.statusBar.toolchain', { toolchain: project.edaToolchain })}</span>
        <span>
          {t('workspace.statusBar.phases', { done: PHASE_ORDER.filter((phase) => ['completed', 'skipped'].includes(project.phases[phase].status)).length, total: PHASE_ORDER.length })}
        </span>
        <span className="ml-auto">{t('workspace.statusBar.footer', { version: APP_INFO.version })}</span>
      </footer>
    </div>
  )
}
