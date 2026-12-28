import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { PostureCoverageMetric, PostureView } from '@shared/types'
import { useTranslation, type MessageKey } from '../../i18n'
import { CoverageDetailPanel, type CoverageKind } from '../CoverageDetailPanel'
import { EvidenceDrawer } from './EvidenceDrawer'
import { MutationPanel } from './MutationPanel'

const THRESHOLDS: Record<PostureCoverageMetric, number> = { func: 80, line: 90, branch: 85, expression: 85, toggle: 80 }
const METRIC_LABELS: Record<PostureCoverageMetric, MessageKey> = {
  func: 'verificationPosture.metrics.func',
  line: 'verificationPosture.metrics.line',
  branch: 'verificationPosture.metrics.branch',
  expression: 'verificationPosture.metrics.expression',
  toggle: 'verificationPosture.metrics.toggle'
}
const DETAIL_KINDS: Record<PostureCoverageMetric, CoverageKind> = {
  func: 'functional', line: 'line', branch: 'branch', expression: 'expr', toggle: 'toggle'
}
const HOLE_LABELS: Record<string, MessageKey> = {
  C1_UNREACHABLE: 'verificationPosture.holeCategories.C1_UNREACHABLE',
  C2_CONSTRAINT_BLOCKED: 'verificationPosture.holeCategories.C2_CONSTRAINT_BLOCKED',
  C3_STIMULUS_MISSING: 'verificationPosture.holeCategories.C3_STIMULUS_MISSING',
  C4_OBSERVATION_MISSING: 'verificationPosture.holeCategories.C4_OBSERVATION_MISSING',
  C5_SPEC_UNDEFINED: 'verificationPosture.holeCategories.C5_SPEC_UNDEFINED',
  C6_TOOL_INSTRUMENTATION: 'verificationPosture.holeCategories.C6_TOOL_INSTRUMENTATION'
}

export function QualityTab({ projectId, view }: { projectId: string; view: PostureView }): React.JSX.Element {
  const { t } = useTranslation()
  const [drawer, setDrawer] = useState<{ title: string; evidence: string[] } | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [coverageMetric, setCoverageMetric] = useState<PostureCoverageMetric | null>(null)
  const oracle = view.quality.multiOracle
  const mutation = view.quality.mutation
  const formalToolErrors = view.quality.formalResults.filter((result) => result.outcome === 'TOOL_ERROR').length
  const groups = new Map<string, PostureView['quality']['coverageHoles']>()
  for (const hole of view.quality.coverageHoles) {
    const key = `${hole.classification}::${hole.reason}`
    const group = groups.get(key) ?? []
    group.push(hole)
    groups.set(key, group)
  }

  return (
    <div className="space-y-3">
      <section className="grid gap-2 md:grid-cols-5">
        {(Object.keys(THRESHOLDS) as PostureCoverageMetric[]).map((metric) => {
          const value = view.summary.coverage[metric]
          const threshold = THRESHOLDS[metric]
          const warning = value !== null && value < threshold
          const open = coverageMetric === metric
          return (
            <button
              type="button"
              key={metric}
              aria-expanded={open}
              aria-label={t('verificationPosture.quality.coverageDetails', { metric: t(METRIC_LABELS[metric]) })}
              onClick={() => setCoverageMetric(open ? null : metric)}
              className={`rounded border p-3 text-left transition hover:border-blue-400 ${open ? 'border-blue-400 ring-1 ring-blue-200' : warning ? 'border-amber-300 bg-amber-50' : 'border-zinc-200 bg-white'}`}
            >
              <span className="flex items-center justify-between text-xs font-medium text-zinc-500">
                {t(METRIC_LABELS[metric])}{open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </span>
              <strong className={`mt-1 block text-lg ${warning ? 'text-amber-700' : 'text-emerald-700'}`}>{value === null ? t('verificationPosture.noRegression') : `${value}%`}</strong>
              <p className="mt-1 text-[11px] text-zinc-400">{t('verificationPosture.quality.coverageThreshold', { value: value ?? '—', threshold })}</p>
              <span className="mt-2 block h-1.5 overflow-hidden rounded bg-zinc-200">
                <span className={`block h-full ${warning ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, value ?? 0)}%` }} />
              </span>
              <span className="mt-2 block text-[10px] text-blue-600">{t(open ? 'verificationPosture.quality.collapseCoverage' : 'verificationPosture.quality.expandCoverage')}</span>
            </button>
          )
        })}
      </section>

      {coverageMetric && <CoverageDetailPanel
        key={coverageMetric}
        projectId={projectId}
        regressions={[]}
        initialKind={DETAIL_KINDS[coverageMetric]}
      />}

      <section className="rounded-md border border-zinc-200 bg-white p-3">
        <h3 className="text-sm font-semibold text-zinc-800">{t('verificationPosture.quality.formalProperties')}</h3>
        {view.quality.formalResults.length === 0
          ? <div role="alert" className="mt-2 rounded border border-amber-300 bg-amber-50 p-3">
              <strong className="block text-xs text-amber-900">{t('verificationPosture.quality.formalEmptyTitle')}</strong>
              <p className="mt-1 text-xs leading-5 text-amber-800">{t('verificationPosture.quality.formalEmptyDetail')}</p>
              <p className="mt-1 font-mono text-[10px] text-amber-700">verification/formal/results/&lt;task&gt;/formal-result.json</p>
            </div>
          : <>
              {formalToolErrors > 0 && <div role="alert" className="mt-2 rounded border border-red-200 bg-red-50 p-3">
                <strong className="block text-xs text-red-800">{t('verificationPosture.quality.formalToolErrorTitle', { count: formalToolErrors })}</strong>
                <p className="mt-1 text-xs text-red-700">{t('verificationPosture.quality.formalToolErrorDetail')}</p>
              </div>}
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="border-b border-zinc-200 text-zinc-500"><tr><th className="py-2">{t('verificationPosture.quality.property')}</th><th>{t('verificationPosture.quality.outcome')}</th><th>{t('verificationPosture.quality.mode')}</th><th>{t('verificationPosture.quality.variants')}</th><th>{t('verificationPosture.evidence')}</th></tr></thead>
                  <tbody>
                    {view.quality.formalResults.map((result) => (
                      <tr key={result.propertyName} className="border-b border-zinc-100">
                        <td className="py-2 font-medium text-zinc-800">{result.propertyName}</td>
                        <td className={result.outcome === 'PROVEN' || result.outcome === 'COVERED' ? 'text-emerald-700' : result.outcome === 'TOOL_ERROR' || result.outcome === 'COUNTEREXAMPLE' ? 'font-semibold text-red-700' : 'text-amber-700'}>{result.outcome}</td>
                        <td>{result.mode}</td>
                        <td className="text-zinc-500">{result.variantTasks.join(t('common.listSeparator'))}</td>
                        <td><button type="button" onClick={() => setDrawer({ title: result.propertyName, evidence: [result.resultFile, ...result.propertyFiles, ...result.traces] })} className="text-blue-700 hover:underline">{t('verificationPosture.openEvidence')}</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>}
      </section>

      <section className="rounded-md border border-zinc-200 bg-white p-3 text-xs">
        <MutationPanel mutation={mutation} onEvidence={(title, evidence) => setDrawer({ title, evidence })} />
        <p className="mt-3 border-t border-zinc-100 pt-3 text-zinc-500">{oracle.criticalInsufficient.length > 0
          ? t('verificationPosture.oracleInsufficient', { count: oracle.criticalInsufficient.length })
          : t('verificationPosture.quality.multiOracle', { conflicts: oracle.conflicts.length, insufficient: oracle.criticalInsufficient.length })}</p>
      </section>

      <section className="rounded-md border border-zinc-200 bg-white p-3">
        <h3 className="text-sm font-semibold text-zinc-800">{t('verificationPosture.quality.coverageHoles', { count: view.quality.coverageHoles.length })}</h3>
        {view.quality.coverageHoles.length === 0 && <p className="mt-2 text-xs text-zinc-400">{t('verificationPosture.quality.noHoles')}</p>}
        <div className="mt-2 space-y-2">
          {[...groups.entries()].map(([key, holes]) => {
            const first = holes[0]!
            const open = expanded.has(key)
            return (
              <article key={key} className="rounded border border-amber-200 bg-amber-50 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-amber-800">{t('verificationPosture.holeRootTitle', {
                      label: t(HOLE_LABELS[first.classification] ?? HOLE_LABELS.C6_TOOL_INSTRUMENTATION),
                      count: holes.length
                    })}</h4>
                    <p className="mt-1 text-xs text-amber-700">{first.recommendedAction}</p>
                  </div>
                  <button type="button" onClick={() => setExpanded((current) => {
                    const next = new Set(current)
                    if (open) next.delete(key)
                    else next.add(key)
                    return next
                  })} className="rounded border border-amber-300 bg-white px-2 py-1 text-xs text-amber-700">
                    {open ? t('verificationPosture.holeCollapse') : t('verificationPosture.holeExpand')}
                  </button>
                </div>
                {open && (
                  <ul className="mt-3 space-y-2">
                    {holes.slice(0, 30).map((hole) => (
                      <li key={hole.id} className="rounded border border-amber-100 bg-white p-2 text-xs">
                        <strong className="text-zinc-800">{hole.scenarioTitle || hole.scenarioId}</strong>
                        <p className="mt-1 text-zinc-600"><span className="font-medium">{t('verificationPosture.holeMissing')}: </span>{hole.missingTarget}</p>
                        <p className="mt-0.5 text-zinc-600"><span className="font-medium">{t('verificationPosture.holeWhy')}: </span>{hole.reason}</p>
                        <p className="mt-0.5 text-emerald-700"><span className="font-medium">{t('verificationPosture.holeFix')}: </span>{hole.recommendedAction}</p>
                        {hole.evidence.length > 0 && (
                          <button type="button" onClick={() => setDrawer({ title: hole.scenarioTitle || hole.scenarioId, evidence: hole.evidence })} className="mt-1 text-blue-700 hover:underline">
                            {t('verificationPosture.openEvidence')}
                          </button>
                        )}
                      </li>
                    ))}
                    {holes.length > 30 && <li className="text-xs text-zinc-500">{t('verificationPosture.moreScenarios', { count: holes.length - 30 })}</li>}
                  </ul>
                )}
              </article>
            )
          })}
        </div>
      </section>
      {drawer && <EvidenceDrawer projectId={projectId} title={drawer.title} evidence={drawer.evidence} onClose={() => setDrawer(null)} />}
    </div>
  )
}
