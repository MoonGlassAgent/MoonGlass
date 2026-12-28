import { Download, RefreshCw } from 'lucide-react'
import type { PostureView } from '@shared/types'
import { useTranslation } from '../../i18n'

export type PostureTabId = 'blockers' | 'trace' | 'quality' | 'audit'

interface PostureTopBarProps {
  view: PostureView
  refreshing: boolean
  onRefresh: () => void
  onExport: () => void
  onPrimaryAction: () => void
  onKpi: (tab: PostureTabId) => void
}

export function PostureTopBar({ view, refreshing, onRefresh, onExport, onPrimaryAction, onKpi }: PostureTopBarProps): React.JSX.Element {
  const { t } = useTranslation()
  const notReady = view.summary.signoff.closureStatus === 'NOT_READY'
  const coverage = view.summary.coverage
  const metric = (value: number | null): string => value === null ? t('verificationPosture.notAvailable') : `${value}%`
  const kpis: Array<{ tab: PostureTabId; label: string; value: string; detail: string; warning?: boolean }> = [
    {
      tab: 'trace',
      label: t('verificationPosture.specKpi'),
      value: `${view.summary.spec.covered} / ${view.summary.spec.total}`,
      detail: t('verificationPosture.deferredToSynth', { count: view.summary.spec.deferredToSynth })
    },
    {
      tab: 'quality',
      label: t('verificationPosture.qualityKpi'),
      value: `${view.summary.quality.regression.passed}/${view.summary.quality.regression.total} PASS`,
      detail: t('verificationPosture.regressionSummary', {
        passed: view.summary.quality.regression.passed,
        total: view.summary.quality.regression.total,
        mutation: view.summary.quality.mutation.score === null ? t('verificationPosture.notAvailable') : `${Math.round(view.summary.quality.mutation.score * 100)}%`,
        proved: view.summary.quality.formal.proved,
        pending: view.summary.quality.formal.pendingApproval
      })
    },
    {
      tab: 'quality',
      label: t('verificationPosture.coverageKpi'),
      value: `Func ${metric(coverage.func)} · Line ${metric(coverage.line)}`,
      detail: t('verificationPosture.coverageSummary', {
        func: metric(coverage.func), line: metric(coverage.line), branch: metric(coverage.branch), toggle: metric(coverage.toggle)
      }),
      warning: coverage.toggle !== null && coverage.toggle < 80
    },
    {
      tab: 'blockers',
      label: t('verificationPosture.pendingKpi'),
      value: t('verificationPosture.pendingSummary', { count: view.summary.pendingCount }),
      detail: view.summary.signoff.closureStatus,
      warning: view.summary.pendingCount > 0
    }
  ]
  return (
    <section className="mb-3 rounded-lg border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900">{t('verificationPosture.title')}</h1>
          <p className={`mt-1 text-sm font-medium ${notReady ? 'text-red-700' : 'text-emerald-700'}`}>
            {t('verificationPosture.signoffStatus', { status: view.summary.signoff.closureStatus })} · {t('verificationPosture.executionClosed', {
              closed: view.summary.execution.closed,
              total: view.summary.execution.total
            })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {view.summary.pendingCount > 0 && (
            <button type="button" onClick={onPrimaryAction} className="rounded bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500">
              {t('verificationPosture.pendingAction', { count: view.summary.pendingCount })}
            </button>
          )}
          <button type="button" onClick={onExport} className="flex items-center gap-1 rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-700 hover:bg-zinc-50">
            <Download size={13} />{t('verificationPosture.export')}
          </button>
          <button type="button" disabled={refreshing} onClick={onRefresh} className="flex items-center gap-1 rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />{t('verificationPosture.refresh')}
          </button>
        </div>
      </div>
      <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, index) => (
          <button
            type="button"
            key={`${kpi.tab}-${index}`}
            onClick={() => onKpi(kpi.tab)}
            className={`rounded-md border px-3 py-2 text-left transition-colors ${kpi.warning ? 'border-amber-300 bg-amber-50 hover:bg-amber-100' : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100'}`}
          >
            <span className="block text-[11px] font-medium text-zinc-500">{kpi.label}</span>
            <strong className="mt-1 block text-sm text-zinc-900">{kpi.value}</strong>
            <span className="mt-1 block text-[11px] leading-4 text-zinc-500">{kpi.detail}</span>
          </button>
        ))}
      </div>
      <div className="mt-2 grid gap-2 md:grid-cols-2">
        {(['V-ARCH', 'V-IMPL'] as const).map((domain) => {
          const summary = view.summary.domains?.[domain]
          if (!summary) return null
          return (
            <div key={domain} className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2">
              <span className="block text-[11px] font-medium text-zinc-500">{t(domain === 'V-ARCH' ? 'verificationPosture.archKpi' : 'verificationPosture.implKpi')}</span>
              <strong className="mt-1 block text-sm text-zinc-900">{summary.execution.closed} / {summary.execution.total}</strong>
              <span className="mt-1 block text-[11px] text-zinc-500">
                {t('verificationPosture.domainSpecSummary', { covered: summary.spec.covered, total: summary.spec.total, closed: summary.execution.closed, totalScenarios: summary.execution.total })}
              </span>
            </div>
          )
        })}
      </div>
      <p className="mt-2 text-[11px] text-zinc-500">{t('verificationPosture.signoffIncludesAll')}</p>
    </section>
  )
}
