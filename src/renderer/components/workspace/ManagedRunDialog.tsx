import { PHASE_ORDER, type Phase } from '@shared/types'
import { Button, Field, Modal, Select } from '../../components/ui'
import { phaseLabel } from '../../i18n'

import type { ProjectWorkflowReadyController } from './useProjectWorkflow.ts'
export function ManagedRunDialog({ c }: { c: ProjectWorkflowReadyController }): React.JSX.Element {
const { t, project, managedDialogOpen, setManagedDialogOpen, managedEndPhase, setManagedEndPhase, startManagedRun } = c
  return (
      <Modal
        open={managedDialogOpen}
        onClose={() => setManagedDialogOpen(false)}
        title={t('workspace.managedDialog.title')}
        description={t('workspace.managedDialog.description')}
        size="md"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setManagedDialogOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={() => void startManagedRun()}>{t('workspace.managedDialog.start')}</Button>
          </>
        )}
      >
        <div className="space-y-4">
          <Field label={t('workspace.managedDialog.endPhase')} htmlFor="managed-end-phase">
            <Select
              id="managed-end-phase"
              value={managedEndPhase}
              onChange={(event) => setManagedEndPhase(event.target.value as Phase)}
            >
              {PHASE_ORDER.slice(PHASE_ORDER.indexOf(project.currentPhase)).map((phase) => (
                <option key={phase} value={phase}>{phase} · {phaseLabel(phase)}</option>
              ))}
            </Select>
          </Field>
          <div className="rounded-control border border-warning-border bg-warning-soft p-3 text-xs leading-5 text-warning">
            {t('workspace.managedDialog.hint')}
          </div>
        </div>
      </Modal>
  )
}
