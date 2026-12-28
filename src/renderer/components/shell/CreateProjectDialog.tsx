import { useEffect, useState } from 'react'
import { FolderOpen, ScanSearch } from 'lucide-react'
import { PHASE_ORDER, type Phase, type ProjectImportAssessment } from '@shared/types'
import { DEFAULT_WORKFLOW_PACK_ID, createBuiltinWorkflowPacks, type WorkflowPackDefinition } from '@shared/workflow-pack'
import { phaseLabel, useTranslation } from '../../i18n'
import { useAppStore } from '../../store/appStore'
import { Button, Field, Input, Modal, Select } from '../ui'
import { toast } from '../../store/toastStore'
import { resolvePluginTitle } from './shell-utils'
import { useWorkbenchShell } from './workbenchShellContext'

export function CreateProjectDialog(): React.JSX.Element {
  const { t } = useTranslation()
  const { createProjectDialog, setCreateProjectDialog, openProject } = useWorkbenchShell()
  const refreshProjects = useAppStore((state) => state.refreshProjects)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [workspacePath, setWorkspacePath] = useState('')
  const [assessment, setAssessment] = useState<ProjectImportAssessment | null>(null)
  const [assessmentPath, setAssessmentPath] = useState('')
  const [initialPhase, setInitialPhase] = useState<Phase>('REQ_SPEC')
  const [workflowPacks, setWorkflowPacks] = useState<WorkflowPackDefinition[]>(() => createBuiltinWorkflowPacks())
  const [workflowPackId, setWorkflowPackId] = useState<string>(DEFAULT_WORKFLOW_PACK_ID)
  const [analyzing, setAnalyzing] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!createProjectDialog.open) return
    setName('')
    setDescription('')
    setWorkspacePath('')
    setAssessment(null)
    setAssessmentPath('')
    setInitialPhase('REQ_SPEC')
    setWorkflowPackId(DEFAULT_WORKFLOW_PACK_ID)
    setError('')
    setCreating(false)
    let active = true
    const api = window.moonglass?.plugin
    if (api && typeof api.listWorkflowPacks === 'function') {
      void api.listWorkflowPacks().then((packs) => {
        if (active && Array.isArray(packs) && packs.length > 0) setWorkflowPacks(packs)
      }).catch(() => undefined)
    }
    return () => { active = false }
  }, [createProjectDialog.open, createProjectDialog.mode])

  const close = (): void => {
    if (!creating) setCreateProjectDialog({ open: false, mode: createProjectDialog.mode })
  }

  const analyzeDirectory = async (path: string): Promise<ProjectImportAssessment> => {
    setAnalyzing(true)
    setError('')
    try {
      const result = await window.moonglass.project.analyzeDirectory(path)
      setAssessment(result)
      setAssessmentPath(path)
      setInitialPhase(result.suggestedPhase)
      return result
    } catch (reason) {
      setAssessment(null)
      setAssessmentPath('')
      throw reason
    } finally {
      setAnalyzing(false)
    }
  }

  const handleChooseDirectory = async (): Promise<void> => {
    const selected = await window.moonglass.project.chooseDirectory()
    if (!selected) return
    setWorkspacePath(selected)
    if (!name.trim()) {
      const folderName = selected.replace(/[\\/]+$/, '').split(/[\\/]/).pop()
      if (folderName) setName(folderName)
    }
    try {
      await analyzeDirectory(selected)
    } catch (reason) {
      setError(t('projects.scanFailed', { error: reason instanceof Error ? reason.message : String(reason) }))
    }
  }

  const handleCreate = async (): Promise<void> => {
    if (!name.trim() || creating) return
    setError('')
    setCreating(true)
    try {
      let currentAssessment = assessmentPath === workspacePath.trim() ? assessment : null
      if (workspacePath.trim() && !currentAssessment) currentAssessment = await analyzeDirectory(workspacePath.trim())
      const created = await window.moonglass.project.create({
        name: name.trim(),
        description: description.trim() || undefined,
        workspacePath: workspacePath.trim() || undefined,
        initialPhase: currentAssessment?.isExistingProject ? initialPhase : undefined,
        workflowPackId
      })
      await refreshProjects()
      close()
      openProject(created.id)
      if (currentAssessment?.isExistingProject) {
        toast.success(t('projects.importedMessage', { phase: initialPhase, phaseLabel: phaseLabel(initialPhase) }))
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
      setCreating(false)
    }
  }

  return (
    <Modal
      open={createProjectDialog.open}
      onClose={close}
      dismissible={!creating}
      title={createProjectDialog.mode === 'import' ? t('workbenchShell.rail.importProject') : t('projects.newProject')}
      description={t('projects.directoryHint')}
      size="lg"
      footer={(
        <>
          <Button variant="secondary" onClick={close} disabled={creating}>{t('common.cancel')}</Button>
          <Button onClick={() => void handleCreate()} disabled={!name.trim() || creating || analyzing}>
            {creating ? t('workbenchShell.welcome.creating') : assessment?.isExistingProject ? t('projects.importAndRestore') : t('common.create')}
          </Button>
        </>
      )}
    >
      <div className="space-y-3">
        <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t('projects.namePlaceholder')} autoFocus={createProjectDialog.mode === 'create'} />
        <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder={t('projects.descriptionPlaceholder')} />
        <Field label={t('projects.workflowPackLabel')}>
          <div className="space-y-1.5" role="radiogroup" aria-label={t('projects.workflowPackLabel')} data-testid="workflow-pack-selector">
            {workflowPacks.map((pack) => {
              const selected = pack.id === workflowPackId
              const descriptionText = pack.descriptionKey
                ? resolvePluginTitle(pack.descriptionKey, pack.fallbackDescription)
                : (pack.fallbackDescription ?? '')
              return (
                <label
                  key={pack.id}
                  data-testid={`workflow-pack-option-${pack.id}`}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                    selected ? 'border-accent-border bg-accent-soft/60' : 'border-line bg-canvas hover:bg-hover'
                  }`}
                >
                  <input
                    type="radio"
                    name="workflowPackId"
                    value={pack.id}
                    checked={selected}
                    onChange={() => setWorkflowPackId(pack.id)}
                    className="mt-0.5 accent-[var(--mg-accent)]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-fg">{resolvePluginTitle(pack.nameKey, pack.fallbackName)}</span>
                      <span className="font-mono text-[10px] text-faint">{pack.phases.join(' → ')}</span>
                    </div>
                    {descriptionText && <p className="mt-0.5 leading-5 text-muted">{descriptionText}</p>}
                  </div>
                </label>
              )
            })}
          </div>
          <p className="mt-1 text-[11px] leading-4 text-muted">{t('projects.workflowPackHint')}</p>
        </Field>
        <Field label={t('projects.directoryLabel')}>
          <div className="flex items-center gap-2">
            <Input
              value={workspacePath}
              onChange={(event) => { setWorkspacePath(event.target.value); setAssessment(null); setAssessmentPath('') }}
              placeholder={t('projects.directoryPlaceholder')}
              className="min-w-0 flex-1"
              autoFocus={createProjectDialog.mode === 'import'}
            />
            <Button variant="secondary" onClick={() => void handleChooseDirectory()} icon={<FolderOpen size={15} />}>
              {t('projects.chooseDirectory')}
            </Button>
            <button
              type="button"
              onClick={() => void analyzeDirectory(workspacePath.trim()).catch((reason) => setError(t('projects.scanFailed', { error: reason instanceof Error ? reason.message : String(reason) })))}
              disabled={!workspacePath.trim() || analyzing}
              title={t('projects.scanPhases')}
              aria-label={t('projects.scanPhases')}
              className="flex size-9 shrink-0 items-center justify-center rounded-control border border-line text-muted hover:bg-hover disabled:opacity-40"
            >
              <ScanSearch size={16} className={analyzing ? 'animate-pulse' : ''} />
            </button>
          </div>
        </Field>
        {analyzing && <div className="rounded-xl border border-accent-border bg-accent-soft px-3 py-2 text-xs text-accent">{t('projects.analyzing')}</div>}
        {assessment?.isExistingProject && (
          <section className="rounded-xl border border-accent-border bg-accent-soft/50 p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-accent">
              <strong>{t('projects.existingProjectDetected')}</strong>
              <span>{t('projects.fileCount', { count: assessment.fileCount })}</span>
              <span>{t('projects.suggested', { phase: phaseLabel(assessment.suggestedPhase) })}</span>
              <span>{t('projects.confidence', { value: assessment.confidence })}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PHASE_ORDER.map((phase) => (
                <span key={phase} className={`rounded px-2 py-0.5 text-[11px] ${assessment.evidence[phase].score > 0 ? 'bg-surface text-fg' : 'bg-surface/50 text-faint'}`}>
                  {phase}
                </span>
              ))}
            </div>
            <label className="mt-3 block text-xs font-medium text-fg-secondary">
              {t('projects.initialPhaseLabel')}
              <Select value={initialPhase} onChange={(event) => setInitialPhase(event.target.value as Phase)} className="mt-1">
                {PHASE_ORDER.map((phase) => <option key={phase} value={phase}>{phase} · {phaseLabel(phase)}</option>)}
              </Select>
            </label>
          </section>
        )}
        {assessment && !assessment.isExistingProject && (
          <div className="rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-muted">{t('projects.emptyDirectory')}</div>
        )}
        {error && <div className="rounded-xl border border-danger-border bg-danger-soft px-3 py-2 text-xs text-danger">{error}</div>}
      </div>
    </Modal>
  )
}
