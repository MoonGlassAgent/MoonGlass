import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { fileRefToEntityUri, formatEntityUri } from '@shared/plugin-contract'
import type { ProjectDashboardSnapshot } from '@shared/project-dashboard'
import type { PhaseStatus } from '@shared/types'
import { PhaseActivityPanel } from '../../components/PhaseActivityPanel'
import { gateCheckName, phaseLabel, useTranslation } from '../../i18n'
import type { PluginHostBridge } from '../hostBridge'
import type { PluginPanelProps } from '../types'

function Metric({ label, value, note }: { label: string; value: string | number; note?: string }): React.JSX.Element {
  return <div className="rounded-lg border border-zinc-200 bg-white p-4">
    <p className="text-xs text-zinc-500">{label}</p>
    <strong className="mt-1 block text-2xl font-semibold text-zinc-900">{value}</strong>
    {note && <p className="mt-1 text-xs text-zinc-500">{note}</p>}
  </div>
}

function Section({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }): React.JSX.Element {
  return <section className={`rounded-lg border border-zinc-200 bg-white p-4 ${className}`}>
    <h2 className="mb-3 text-sm font-semibold text-zinc-900">{title}</h2>
    {children}
  </section>
}

function KeyValue({ label, value }: { label: string; value: string | number }): React.JSX.Element {
  return <div className="grid grid-cols-1 gap-1 border-b border-zinc-100 py-2 text-xs last:border-0 sm:grid-cols-[minmax(90px,150px)_minmax(0,1fr)] sm:gap-3">
    <span className="text-zinc-500">{label}</span>
    <span className="break-all text-zinc-800">{value}</span>
  </div>
}

const STATUS_CLASSES: Record<PhaseStatus, string> = {
  locked: 'border-zinc-200 bg-zinc-50 text-zinc-500',
  active: 'border-blue-200 bg-blue-50 text-blue-700',
  completed: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  blocked: 'border-red-200 bg-red-50 text-red-700',
  skipped: 'border-amber-200 bg-amber-50 text-amber-700'
}

export interface ProjectDashboardPanelProps {
  projectId: string
  embedded?: boolean
  maximized?: boolean
  isNarrow?: boolean
  host?: PluginHostBridge
}

export function ProjectDashboardPlugin({ projectId, maximized, isNarrow, host }: PluginPanelProps): React.JSX.Element {
  const { t } = useTranslation()
  if (!projectId) return <div className="p-4 text-xs text-muted">{t('workbenchShell.shell.projectNotFound')}</div>
  return <ProjectDashboardPanel projectId={projectId} embedded maximized={maximized} isNarrow={isNarrow} host={host} />
}

export function ProjectDashboardPanel({ projectId, isNarrow = false, host }: ProjectDashboardPanelProps): React.JSX.Element {
  const { t } = useTranslation()
  const [snapshot, setSnapshot] = useState<ProjectDashboardSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError('')
    try {
      setSnapshot(await window.moonglass.project.dashboardSnapshot(projectId))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => { void load() }, [load])
  const openFile = useCallback((reference: string): void => {
    if (host) {
      host.openPluginPanel({ pluginId: 'builtin.files', projectId, params: { path: reference }, maximized: false })
      const entity = fileRefToEntityUri(reference)
      if (entity) host.openEntityUri(formatEntityUri(entity))
      return
    }
    void window.moonglass.fs.openExternal(projectId, reference)
  }, [host, projectId])

  const overview = snapshot?.overview
  const coverageText = (value: number | undefined): string => value === undefined ? t('projectDashboard.verification.unavailable') : `${value}%`
  const displayValue = (value: string): string => value === '暂无'
    ? t('projectDashboard.verification.unavailable')
    : value === '未定义'
      ? t('common.notDefined')
      : value === '未记录'
        ? t('common.notRecorded')
        : value

  return <div className="h-full overflow-x-hidden overflow-y-auto bg-zinc-50 text-zinc-900">
    <header className={`sticky top-0 z-10 flex min-h-14 flex-wrap items-center gap-3 border-b border-zinc-200 bg-white py-2.5 ${isNarrow ? 'px-3' : 'px-5'}`}>
      <div className="min-w-0">
        <h1 className="truncate text-base font-semibold">{t('projectDashboard.title')}</h1>
        <p className="truncate text-xs text-zinc-500">{overview?.project.name ?? projectId} · {t('projectDashboard.subtitle')}</p>
      </div>
      <button type="button" disabled={loading} onClick={() => void load()} className="ml-auto flex shrink-0 items-center gap-1.5 rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-700 hover:border-emerald-500 hover:text-emerald-700 disabled:opacity-50">
        <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />{t('projectDashboard.refresh')}
      </button>
    </header>

    <main className={`mx-auto max-w-[1500px] space-y-4 ${isNarrow ? 'p-3' : 'p-5'}`}>
      {error && <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{t('projectDashboard.loadFailed')}：{error}</p>}
      {overview && <>
        <section className="rounded-lg border border-zinc-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold">{overview.project.name} · {t('projectDashboard.overview')}</h2>
              <p className="mt-1 text-sm text-zinc-500">{overview.project.description || t('projectDashboard.noDescription')} · {overview.progress.completed ? t('projectDashboard.completed') : t('projectDashboard.inProgress')}</p>
            </div>
            {snapshot && <span className="text-xs text-zinc-400">{t('projectDashboard.generatedAt', { time: new Date(snapshot.generatedAt).toLocaleString() })}</span>}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-500">
            <span>{t('projectDashboard.projectId')}：{overview.project.id}</span>
            <span>{t('projectDashboard.currentPhase')}：{phaseLabel(overview.project.currentPhase)}</span>
            <span className="break-all">{t('projectDashboard.workspace')}：{overview.workspaceDir}</span>
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label={t('projectDashboard.metrics.progress')} value={`${overview.progress.resolved}/${overview.progress.total}`} note={overview.progress.completed ? t('projectDashboard.metrics.complete') : t('projectDashboard.metrics.current', { phase: overview.project.currentPhase })} />
          <Metric label={t('projectDashboard.metrics.rtl')} value={t('projectDashboard.metrics.lines', { count: overview.rtl.lineCount.toLocaleString() })} note={t('projectDashboard.metrics.rtlNote', { files: overview.rtl.fileCount, modules: overview.rtl.modules.length })} />
          <Metric label={t('projectDashboard.metrics.verification')} value={overview.verification.resultCount} note={t('projectDashboard.metrics.verificationNote', { passed: overview.verification.passed, failed: overview.verification.failed })} />
          <Metric label={t('projectDashboard.metrics.synthesis')} value={displayValue(overview.synthesis.cells)} note={overview.synthesis.area === '暂无' ? t('projectDashboard.metrics.noArea') : t('projectDashboard.metrics.area', { value: displayValue(overview.synthesis.area) })} />
        </div>

        <Section title={t('projectDashboard.phases.title')}>
          <div className={`grid gap-2 ${isNarrow ? 'grid-cols-2' : 'sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6'}`}>
            {overview.phases.map(({ phase, status }) => <div key={phase} className={`rounded border p-3 text-center ${STATUS_CLASSES[status]}`}>
              <strong className="block text-xs">{phaseLabel(phase)}</strong>
              <span className="mt-1 block text-[11px]">{t(`projectDashboard.phases.${status}`)}</span>
            </div>)}
          </div>
        </Section>

        <PhaseActivityPanel projectId={projectId} onOpenFile={openFile} />

        <Section title={t('projectDashboard.attention.title')}>
          <p className="text-xs text-zinc-600">{t('projectDashboard.attention.summary', { resolved: overview.progress.resolved, total: overview.progress.total, rtlFiles: overview.rtl.fileCount, runs: overview.verification.resultCount, documents: overview.documents.length })}</p>
          {overview.failedGates.length > 0 || overview.changeNoticePhases.length > 0 || overview.skippedPhases.length > 0 ? <div className="mt-3 border-l-2 border-amber-500 bg-amber-50 p-3">
            <strong className="text-xs text-amber-800">{t('projectDashboard.attention.required')}</strong>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-800">
              {overview.failedGates.map(({ phase, gate }) => <li key={`${phase}-${gate.checkId}`}>{t('projectDashboard.attention.gateFailed', { phase: phaseLabel(phase), gate: gateCheckName(gate.checkId, gate.checkName), detail: gate.message ? ` - ${gate.message}` : '' })}</li>)}
              {overview.changeNoticePhases.map((phase) => <li key={`change-${phase}`}>{t('projectDashboard.attention.changePending', { phase: phaseLabel(phase) })}</li>)}
              {overview.skippedPhases.map((phase) => <li key={`skipped-${phase}`}>{t('projectDashboard.attention.skipped', { phase: phaseLabel(phase) })}</li>)}
            </ul>
          </div> : <p className="mt-3 text-xs text-emerald-700">{t('projectDashboard.attention.clear')}</p>}
        </Section>

        <div className={`grid gap-4 ${isNarrow ? 'grid-cols-1' : 'xl:grid-cols-2'}`}>
          <Section title={t('projectDashboard.specifications.title')}>
            <KeyValue label={t('projectDashboard.specifications.process')} value={displayValue(overview.specifications.process)} />
            <KeyValue label={t('projectDashboard.specifications.frequency')} value={displayValue(overview.specifications.frequency)} />
            <KeyValue label={t('projectDashboard.specifications.area')} value={displayValue(overview.specifications.area)} />
            <KeyValue label={t('projectDashboard.specifications.power')} value={displayValue(overview.specifications.power)} />
            <KeyValue label={t('projectDashboard.specifications.edaToolchain')} value={overview.specifications.edaToolchain} />
          </Section>
          <Section title={t('projectDashboard.scale.title')}>
            <div className="grid grid-cols-2 gap-2">
              <Metric label={t('projectDashboard.scale.files')} value={overview.rtl.fileCount} />
              <Metric label={t('projectDashboard.scale.modules')} value={overview.rtl.modules.length} />
              <Metric label={t('projectDashboard.scale.lines')} value={overview.rtl.lineCount.toLocaleString()} />
              <Metric label={t('projectDashboard.scale.top')} value={displayValue(overview.synthesis.top)} />
            </div>
            <p className="mt-3 break-all text-xs text-zinc-500">{t('projectDashboard.scale.moduleList', { modules: overview.rtl.modules.join(t('common.listSeparator')) || t('projectDashboard.scale.noModules') })}</p>
          </Section>
        </div>

        <Section title={t('projectDashboard.verification.title')}>
          <div className={`grid gap-3 ${isNarrow ? 'grid-cols-1' : 'sm:grid-cols-2 xl:grid-cols-4'}`}>
            <Metric label={t('projectDashboard.verification.results')} value={overview.verification.resultCount} />
            <Metric label={t('projectDashboard.verification.passed')} value={overview.verification.passed} />
            <Metric label={t('projectDashboard.verification.failed')} value={overview.verification.failed} />
            <Metric label={t('projectDashboard.verification.waveforms')} value={overview.verification.waveformCount} />
          </div>
          <div className={`mt-4 grid gap-x-6 ${isNarrow ? 'grid-cols-1' : 'md:grid-cols-2'}`}>
            <KeyValue label={t('projectDashboard.verification.lineCoverage')} value={coverageText(overview.verification.coverage.line)} />
            <KeyValue label={t('projectDashboard.verification.branchCoverage')} value={coverageText(overview.verification.coverage.branch)} />
            <KeyValue label={t('projectDashboard.verification.toggleCoverage')} value={coverageText(overview.verification.coverage.toggle)} />
            <KeyValue label={t('projectDashboard.verification.functionalCoverage')} value={coverageText(overview.verification.coverage.functional)} />
            <KeyValue label={t('projectDashboard.verification.phaseStatus')} value={t(`projectDashboard.phases.${overview.project.phases.VERIF.status}`)} />
          </div>
          {overview.project.phases.VERIF.status === 'skipped' && <p className="mt-3 bg-amber-50 p-2 text-xs text-amber-800">{t('projectDashboard.verification.skippedNotice')}</p>}
        </Section>

        <Section title={t('projectDashboard.verification.runsTitle')}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead><tr className="border-b border-zinc-200 text-zinc-500"><th className="py-2 pr-4">{t('projectDashboard.verification.result')}</th><th className="py-2 pr-4">{t('projectDashboard.verification.tests')}</th><th className="py-2 pr-4">{t('projectDashboard.verification.simulator')}</th><th className="py-2">{t('projectDashboard.verification.evidence')}</th></tr></thead>
              <tbody>{overview.verification.runs.length > 0 ? overview.verification.runs.map((run) => <tr key={run.path} className="border-b border-zinc-100 last:border-0">
                <td className={`py-2 pr-4 ${run.passed ? 'text-emerald-700' : 'text-red-700'}`}>{run.passed ? t('projectDashboard.verification.passed') : t('projectDashboard.verification.failed')}</td>
                <td className="py-2 pr-4">{run.tests}</td><td className="py-2 pr-4">{displayValue(run.simulator)}</td>
                <td className="py-2"><button type="button" onClick={() => openFile(run.path)} className="break-all text-left text-blue-700 hover:underline">{run.path}</button></td>
              </tr>) : <tr><td colSpan={4} className="py-3 text-zinc-400">{t('projectDashboard.verification.empty')}</td></tr>}</tbody>
            </table>
          </div>
        </Section>

        <Section title={t('projectDashboard.gates.title')}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead><tr className="border-b border-zinc-200 text-zinc-500"><th className="py-2 pr-4">{t('projectDashboard.gates.phase')}</th><th className="py-2 pr-4">{t('projectDashboard.gates.status')}</th><th className="py-2 pr-4">{t('projectDashboard.gates.review')}</th><th className="py-2 pr-4">{t('projectDashboard.gates.gate')}</th><th className="py-2">{t('projectDashboard.gates.deliverables')}</th></tr></thead>
              <tbody>{overview.phases.map(({ phase, status, reviewStatus, gates, deliverables }) => <tr key={phase} className="border-b border-zinc-100 align-top last:border-0">
                <td className="py-2 pr-4">{phaseLabel(phase)}</td><td className="py-2 pr-4">{t(`projectDashboard.phases.${status}`)}</td>
                <td className="py-2 pr-4">{t(`projectDashboard.gates.reviewStatus.${reviewStatus}`)}</td>
                <td className="py-2 pr-4">{gates.length > 0 ? gates.map((gate) => `${gate.passed ? '✓' : '✗'} ${gateCheckName(gate.checkId, gate.checkName)}`).join(t('common.sentenceSeparator')) : t('projectDashboard.gates.notRun')}</td>
                <td className="py-2">{deliverables.length > 0 ? deliverables.join(t('common.sentenceSeparator')) : t('projectDashboard.gates.notRegistered')}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </Section>

        <Section title={t('projectDashboard.synthesis.title')}>
          <div className={`grid gap-x-6 ${isNarrow ? 'grid-cols-1' : 'md:grid-cols-2'}`}>
            <KeyValue label={t('projectDashboard.synthesis.top')} value={displayValue(overview.synthesis.top)} />
            <KeyValue label={t('projectDashboard.synthesis.cells')} value={displayValue(overview.synthesis.cells)} />
            <KeyValue label={t('projectDashboard.synthesis.area')} value={displayValue(overview.synthesis.area)} />
            <KeyValue label={t('projectDashboard.synthesis.delay')} value={displayValue(overview.synthesis.delay)} />
            <KeyValue label={t('projectDashboard.synthesis.slack')} value={displayValue(overview.synthesis.slack)} />
            <KeyValue label={t('projectDashboard.synthesis.report')} value={displayValue(overview.synthesis.report)} />
          </div>
        </Section>

        <Section title={t('projectDashboard.documents.title')}>
          <div className={`grid gap-3 ${isNarrow ? 'grid-cols-1' : 'sm:grid-cols-2 xl:grid-cols-4'}`}>
            <Metric label={t('projectDashboard.documents.documents')} value={overview.documents.length} />
            <Metric label={t('projectDashboard.documents.reports')} value={overview.reports.length} />
            <Metric label={t('projectDashboard.documents.waveforms')} value={overview.verification.waveformCount} />
            <Metric label={t('projectDashboard.documents.risks')} value={overview.failedGates.length + overview.changeNoticePhases.length} />
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            {([['main', overview.documents, 'noDocuments'], ['evidence', overview.reports, 'noReports']] as const).map(([key, files, emptyKey]) => <div key={key}>
              <h3 className="text-xs font-semibold text-zinc-700">{t(`projectDashboard.documents.${key}`)}</h3>
              {files.length > 0 ? <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">{files.map((file) => <li key={file}><button type="button" onClick={() => openFile(file)} className="break-all text-left text-xs text-blue-700 hover:underline">{file}</button></li>)}</ul> : <p className="mt-2 text-xs text-zinc-400">{t(`projectDashboard.documents.${emptyKey}`)}</p>}
            </div>)}
          </div>
        </Section>

        <Section title={t('projectDashboard.conclusion.title')}>
          <p className="text-xs leading-6 text-zinc-700">{overview.progress.completed && overview.failedGates.length === 0 && overview.changeNoticePhases.length === 0 ? t('projectDashboard.conclusion.ready') : t('projectDashboard.conclusion.pending')}</p>
          <p className="mt-2 text-xs text-zinc-500">{t('projectDashboard.conclusion.disclaimer')}</p>
        </Section>
      </>}
    </main>
  </div>
}
