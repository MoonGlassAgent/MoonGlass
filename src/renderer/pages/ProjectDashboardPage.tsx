import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { AlertTriangle, ArrowLeft, Download, RefreshCw } from 'lucide-react'
import type { ProjectDashboardOverview } from '@shared/ipc-contract'
import { PHASE_ORDER, type PhaseStatus } from '@shared/types'
import { phaseLabel, useTranslation, type MessageKey } from '../i18n'

const STATUS_KEYS: Record<PhaseStatus, MessageKey> = {
  locked: 'dashboard.status.locked',
  active: 'dashboard.status.active',
  completed: 'dashboard.status.completed',
  blocked: 'dashboard.status.blocked',
  skipped: 'dashboard.status.skipped'
}
const REVIEW_KEYS: Record<ProjectDashboardOverview['gates'][number]['reviewStatus'], MessageKey> = {
  passed: 'dashboard.review.passed',
  pending: 'dashboard.review.pending',
  'pending-review': 'dashboard.review.pendingReview',
  'not-evaluated': 'dashboard.review.notEvaluated'
}
const SPEC_KEYS: Record<ProjectDashboardOverview['specs'][number]['id'], MessageKey> = {
  process: 'dashboard.spec.process',
  frequency: 'dashboard.spec.frequency',
  area: 'dashboard.spec.area',
  power: 'dashboard.spec.power',
  edaToolchain: 'dashboard.spec.edaToolchain'
}
const COVERAGE_KEYS = {
  lineCoverage: 'dashboard.coverage.lineCoverage',
  branchCoverage: 'dashboard.coverage.branchCoverage',
  toggleCoverage: 'dashboard.coverage.toggleCoverage',
  functionalCoverage: 'dashboard.coverage.functionalCoverage'
} as const
const SYNTHESIS_KEYS = {
  top: 'dashboard.synthesis.top',
  cells: 'dashboard.synthesis.cells',
  area: 'dashboard.synthesis.area',
  delay: 'dashboard.synthesis.delay',
  slack: 'dashboard.synthesis.slack',
  report: 'dashboard.synthesis.report'
} as const

function Metric({ label, value, note }: { label: string; value: string | number; note?: string }): React.JSX.Element {
  return <div className="rounded-lg border border-zinc-200 bg-white p-4"><div className="text-xs text-zinc-500">{label}</div><div className="mt-1 text-2xl font-semibold text-zinc-900">{value}</div>{note && <div className="mt-1 text-[11px] text-zinc-400">{note}</div>}</div>
}

function Section({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  return <section className="rounded-lg border border-zinc-200 bg-white"><h2 className="border-b border-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-800">{title}</h2><div className="p-4">{children}</div></section>
}

export function ProjectDashboardPage(): React.JSX.Element {
  const { projectId } = useParams({ from: '/dashboard/$projectId' })
  const { t } = useTranslation()
  const [overview, setOverview] = useState<ProjectDashboardOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [exportPath, setExportPath] = useState('')

  const load = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError('')
    try {
      setOverview(await window.moonglass.project.dashboard(projectId))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => { void load() }, [load])

  const exportHtml = async (): Promise<void> => {
    setExporting(true)
    setError('')
    try {
      const result = await window.moonglass.project.generateDashboard(projectId)
      setExportPath(result.path)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setExporting(false)
    }
  }

  if (loading && !overview) return <div className="flex h-full items-center justify-center text-sm text-zinc-500">{t('dashboard.loading')}</div>
  if (!overview) return <div className="flex h-full flex-col items-center justify-center gap-3 p-8"><AlertTriangle className="text-red-500" /><p className="text-sm text-red-600">{error || t('dashboard.unavailable')}</p><button onClick={() => void load()} className="rounded border border-zinc-300 px-3 py-1.5 text-xs">{t('dashboard.retry')}</button></div>

  const { project, rtl, verification, gates, synthesis, documents, risks } = overview
  const failedGates = gates.flatMap((gate) => gate.results.filter((result) => !result.passed).map((result) => ({ phase: gate.phase, result })))
  return <div className="h-full overflow-auto bg-zinc-50">
    <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-zinc-200 bg-white px-5 py-3">
      <Link to="/workspace/$projectId" params={{ projectId }} className="flex items-center gap-1 rounded border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-600 hover:border-emerald-500 hover:text-emerald-700"><ArrowLeft size={14} />{t('dashboard.back')}</Link>
      <div className="min-w-0"><h1 className="truncate text-base font-semibold text-zinc-900">{project.name} · {t('dashboard.title')}</h1><p className="text-[11px] text-zinc-500">{t('dashboard.generatedAt', { time: new Date(overview.generatedAt).toLocaleString() })}</p></div>
      <div className="ml-auto flex gap-2">
        <button onClick={() => void load()} disabled={loading} className="flex items-center gap-1 rounded border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-600 disabled:opacity-50"><RefreshCw size={13} className={loading ? 'animate-spin' : ''} />{t('dashboard.refresh')}</button>
        <button onClick={() => void exportHtml()} disabled={exporting} className="flex items-center gap-1 rounded border border-blue-300 bg-blue-50 px-2.5 py-1.5 text-xs text-blue-700 disabled:opacity-50"><Download size={13} />{exporting ? t('dashboard.exporting') : t('dashboard.export')}</button>
      </div>
    </header>
    <main className="mx-auto max-w-7xl space-y-4 p-5">
      {error && <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
      {exportPath && <div className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 font-mono text-[11px] text-emerald-700">{t('dashboard.exported', { path: exportPath })}</div>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label={t('dashboard.metric.progress')} value={`${project.resolvedPhases}/${project.totalPhases}`} note={project.currentPhase} />
        <Metric label={t('dashboard.metric.rtl')} value={`${rtl.lineCount.toLocaleString()} ${t('dashboard.metric.lines')}`} note={t('dashboard.metric.rtlNote', { files: rtl.fileCount, modules: rtl.moduleCount })} />
        <Metric label={t('dashboard.metric.verification')} value={verification.resultCount} note={t('dashboard.metric.verificationNote', { passed: verification.passedCount, failed: verification.failedCount })} />
        <Metric label={t('dashboard.metric.synthesis')} value={synthesis.cells || '—'} note={synthesis.area || t('dashboard.metric.noArea')} />
      </div>

      {(failedGates.length > 0 || risks.changeNotices.length > 0 || risks.skippedPhases.length > 0) && <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
        <div className="flex items-center gap-2 font-semibold"><AlertTriangle size={15} />{t('dashboard.risks.title')}</div>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {failedGates.map(({ phase, result }) => <li key={`${phase}-${result.checkId}`}>{phaseLabel(phase)} · {result.checkName}：{result.message}</li>)}
          {risks.changeNotices.map((notice) => <li key={notice}>{notice}</li>)}
          {risks.skippedPhases.map((phase) => <li key={phase}>{t('dashboard.risks.skipped', { phase: phaseLabel(phase) })}</li>)}
        </ul>
      </div>}

      <Section title={t('dashboard.phases.title')}>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="text-zinc-500"><tr><th className="py-2">{t('dashboard.phases.phase')}</th><th>{t('dashboard.phases.status')}</th><th>{t('dashboard.phases.review')}</th><th>{t('dashboard.phases.gates')}</th><th>{t('dashboard.phases.deliverables')}</th></tr></thead><tbody>
          {gates.filter((gate) => PHASE_ORDER.includes(gate.phase)).map((gate) => <tr key={gate.phase} className="border-t border-zinc-100 align-top"><td className="py-2 font-medium">{phaseLabel(gate.phase)}</td><td>{t(STATUS_KEYS[gate.status as PhaseStatus])}</td><td>{t(REVIEW_KEYS[gate.reviewStatus])}</td><td className="max-w-md">{gate.results.length ? gate.results.map((result) => <div key={result.checkId} className={result.passed ? 'text-emerald-700' : 'text-red-600'}>{result.passed ? '✓' : '✗'} {result.checkName}</div>) : '—'}</td><td className="max-w-xs">{gate.deliverables.join('；') || '—'}</td></tr>)}
        </tbody></table></div>
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={t('dashboard.spec.title')}><dl className="space-y-2 text-xs">{overview.specs.map((spec) => <div key={spec.id} className="flex justify-between gap-4 border-b border-zinc-100 pb-2 last:border-0"><dt className="text-zinc-500">{t(SPEC_KEYS[spec.id])}</dt><dd className="text-right font-medium text-zinc-800">{spec.value || '—'}</dd></div>)}</dl></Section>
        <Section title={t('dashboard.rtl.title')}><div className="grid grid-cols-3 gap-2 text-center text-xs"><Metric label={t('dashboard.rtl.files')} value={rtl.fileCount} /><Metric label={t('dashboard.rtl.modules')} value={rtl.moduleCount} /><Metric label={t('dashboard.rtl.lines')} value={rtl.lineCount.toLocaleString()} /></div><p className="mt-3 text-[11px] leading-5 text-zinc-500">{rtl.moduleNames.join('、') || '—'}</p></Section>
      </div>

      <Section title={t('dashboard.verification.title')}>
        <div className="grid gap-3 sm:grid-cols-4"><Metric label={t('dashboard.verification.passed')} value={verification.passedCount} /><Metric label={t('dashboard.verification.failed')} value={verification.failedCount} /><Metric label={t('dashboard.verification.waveforms')} value={verification.waveformCount} /><Metric label={t('dashboard.verification.phase')} value={t(STATUS_KEYS[gates.find((gate) => gate.phase === 'VERIF')?.status as PhaseStatus] ?? 'dashboard.unavailable')} /></div>
        <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-4">{([['lineCoverage', verification.lineCoverage], ['branchCoverage', verification.branchCoverage], ['toggleCoverage', verification.toggleCoverage], ['functionalCoverage', verification.functionalCoverage]] as const).map(([key, value]) => <div key={key}><dt className="text-zinc-500">{t(COVERAGE_KEYS[key])}</dt><dd className="mt-0.5 font-medium">{value === undefined ? '—' : `${value}%`}</dd></div>)}</dl>
        <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-xs"><thead className="text-zinc-500"><tr><th className="py-2">{t('dashboard.verification.result')}</th><th>{t('dashboard.verification.tests')}</th><th>{t('dashboard.verification.simulator')}</th><th>{t('dashboard.verification.evidence')}</th></tr></thead><tbody>{verification.runs.length ? verification.runs.map((run) => <tr key={run.path} className="border-t border-zinc-100"><td className={`py-2 ${run.passed ? 'text-emerald-700' : 'text-red-600'}`}>{run.passed ? t('dashboard.verification.pass') : t('dashboard.verification.fail')}</td><td>{run.tests}</td><td>{run.simulator || '—'}</td><td className="font-mono text-[11px]">{run.path}</td></tr>) : <tr><td colSpan={4} className="py-3 text-zinc-400">{t('dashboard.verification.empty')}</td></tr>}</tbody></table></div>
      </Section>

      <Section title={t('dashboard.synthesis.title')}><dl className="grid gap-3 text-xs sm:grid-cols-3">{([['top', synthesis.top], ['cells', synthesis.cells], ['area', synthesis.area], ['delay', synthesis.delay], ['slack', synthesis.slack], ['report', synthesis.report]] as const).map(([key, value]) => <div key={key}><dt className="text-zinc-500">{t(SYNTHESIS_KEYS[key])}</dt><dd className="mt-0.5 break-all font-medium">{value || '—'}</dd></div>)}</dl></Section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={t('dashboard.documents.title', { count: documents.documentCount })}><ul className="max-h-72 space-y-1 overflow-auto font-mono text-[11px] text-zinc-600">{documents.mainDocuments.length ? documents.mainDocuments.map((path) => <li key={path}>{path}</li>) : <li>{t('dashboard.documents.empty')}</li>}</ul></Section>
        <Section title={t('dashboard.reports.title', { count: documents.reportCount })}><ul className="max-h-72 space-y-1 overflow-auto font-mono text-[11px] text-zinc-600">{documents.reportFiles.length ? documents.reportFiles.map((path) => <li key={path}>{path}</li>) : <li>{t('dashboard.reports.empty')}</li>}</ul></Section>
      </div>

      <section className={`rounded-lg border p-4 text-xs leading-6 ${overview.conclusion.ready ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}><h2 className="text-sm font-semibold">{t('dashboard.conclusion.title')}</h2><p className="mt-2">{overview.conclusion.ready ? t('dashboard.conclusion.ready') : t('dashboard.conclusion.notReady')}</p><p className="mt-2 opacity-75">{t('dashboard.conclusion.disclaimer')}</p></section>
    </main>
  </div>
}
