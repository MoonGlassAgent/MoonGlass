import { Button, Modal } from '../../components/ui'
import { phaseLabel } from '../../i18n'

import type { ProjectWorkflowReadyController } from './useProjectWorkflow.ts'
export function ArtifactDriftModal({ c }: { c: ProjectWorkflowReadyController }): React.JSX.Element {
const { t, artifactDrift, driftDialogOpen, driftResetDownstream, setDriftResetDownstream, driftPurging, driftProgress, handleDriftStartOver, handleDriftKeep } = c
  return (
      <Modal
        open={driftDialogOpen && artifactDrift.length > 0}
        onClose={handleDriftKeep}
        dismissible={!driftPurging}
        title={t('workspace.artifactDrift.title')}
        description={t('workspace.artifactDrift.description')}
        size="lg"
        footer={(
          <>
            <Button variant="secondary" onClick={handleDriftKeep} disabled={driftPurging}>
              {t('workspace.artifactDrift.keep')}
            </Button>
            <Button variant="danger" onClick={() => void handleDriftStartOver()} disabled={driftPurging}>
              {driftPurging ? t('workspace.artifactDrift.purging') : t('workspace.artifactDrift.startOver')}
            </Button>
          </>
        )}
      >
        <div className="space-y-3">
          {artifactDrift.map((entry) => (
            <div key={entry.phase} className="rounded-control border border-warning-border bg-warning-soft p-3">
              <p className="text-xs font-semibold text-warning">{phaseLabel(entry.phase)}</p>
              <p className="mt-1 font-mono text-xs leading-5 text-warning">{t('workspace.artifactDrift.entryHint', { paths: entry.missingPaths.join(t('common.listSeparator')) })}</p>
            </div>
          ))}
          <label className="flex items-start gap-2 text-xs leading-5 text-fg-secondary">
            <input
              type="checkbox"
              checked={driftResetDownstream}
              onChange={(event) => setDriftResetDownstream(event.target.checked)}
              disabled={driftPurging}
              className="mt-0.5 accent-accent"
            />
            <span>{t('workspace.artifactDrift.resetDownstream')}</span>
          </label>
          <p className="text-xs leading-5 text-muted">{t('workspace.artifactDrift.keepHint')}</p>
          {driftPurging && (
            <p className="text-xs text-accent">{t('workspace.artifactDrift.progress', { index: driftProgress.index, total: driftProgress.total })}</p>
          )}
        </div>
      </Modal>
  )
}
