import { PHASE_ORDER, type Phase } from '@shared/types'
import { Button, Field, Modal, Select, Textarea } from '../../components/ui'
import { phaseLabel } from '../../i18n'

import type { ProjectWorkflowReadyController } from './useProjectWorkflow.ts'
export function ChangeRequestModal({ c }: { c: ProjectWorkflowReadyController }): React.JSX.Element {
const { t, changeDialogOpen, setChangeDialogOpen, changeType, setChangeType, changeSourcePhase, setChangeSourcePhase, changeDescription, setChangeDescription, createChangeRequest } = c
  return (
      <Modal
        open={changeDialogOpen}
        onClose={() => setChangeDialogOpen(false)}
        title={t('workspace.changeDialog.title')}
        description={t('workspace.changeDialog.description')}
        size="lg"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setChangeDialogOpen(false)}>{t('common.cancel')}</Button>
            <Button disabled={!changeDescription.trim()} onClick={() => void createChangeRequest()}>
              {t('workspace.changeDialog.submit')}
            </Button>
          </>
        )}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={t('workspace.changeDialog.typeLabel')} htmlFor="change-type">
            <Select
              id="change-type"
              value={changeType}
              onChange={(event) => setChangeType(event.target.value as typeof changeType)}
            >
              <option value="requirement">{t('workspace.changeDialog.typeRequirement')}</option>
              <option value="specification">{t('workspace.changeDialog.typeSpecification')}</option>
              <option value="bug">{t('workspace.changeDialog.typeBug')}</option>
            </Select>
          </Field>
          <Field label={t('workspace.changeDialog.sourcePhase')} htmlFor="change-source-phase">
            <Select
              id="change-source-phase"
              value={changeSourcePhase}
              onChange={(event) => setChangeSourcePhase(event.target.value as Phase)}
            >
              {PHASE_ORDER.map((phase) => <option key={phase} value={phase}>{phase} · {phaseLabel(phase)}</option>)}
            </Select>
          </Field>
          <Field
            className="sm:col-span-2"
            label={t('workspace.changeDialog.descriptionLabel')}
            htmlFor="change-description"
          >
            <Textarea
              id="change-description"
              value={changeDescription}
              onChange={(event) => setChangeDescription(event.target.value)}
              rows={5}
              placeholder={t('workspace.changeDialog.descriptionPlaceholder')}
            />
          </Field>
          <p className="sm:col-span-2 rounded border border-info-border bg-info-soft px-3 py-2 text-xs text-info">
            {t('workspace.changeDialog.guardHint')}
          </p>
        </div>
      </Modal>
  )
}
