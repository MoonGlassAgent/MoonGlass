import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import type { PostureTraceRow } from '@shared/types'
import { useTranslation } from '../../i18n'
import { EvidenceDrawer } from './EvidenceDrawer'
import { ScenarioDetailCard } from './ScenarioDetailCard'

type TraceFilter = 'all' | 'open' | 'failed' | 'waived' | 'deferred'

export function TraceTab({ projectId, rows }: { projectId: string; rows: PostureTraceRow[] }): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<TraceFilter>('all')
  const [query, setQuery] = useState('')
  const [drawer, setDrawer] = useState<PostureTraceRow | null>(null)
  const filtered = useMemo(() => rows.filter((row) => {
    if (filter === 'open' && (row.status === 'PASSED' || row.status === 'WAIVED' || row.acceptancePhase === 'SYNTH')) return false
    if (filter === 'failed' && row.status !== 'FAILED') return false
    if (filter === 'waived' && row.status !== 'WAIVED') return false
    if (filter === 'deferred' && row.acceptancePhase !== 'SYNTH') return false
    const text = `${row.clauseId} ${row.parentText ?? ''} ${row.text} ${row.scenarioIds.join(' ')} ${row.intentIds.join(' ')} ${row.scenarios.map((item) => item.title).join(' ')}`.toLowerCase()
    return text.includes(query.trim().toLowerCase())
  }), [rows, filter, query])
  const openTestcase = (reference: string): void => {
    sessionStorage.setItem('moonglass-pending-project-file', JSON.stringify({ projectId, path: reference }))
    void navigate({ to: '/workspace/$projectId', params: { projectId } })
  }

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-3">
      <div className="mb-3 flex flex-wrap gap-2">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('verificationPosture.trace.search')} className="min-w-56 flex-1 rounded border border-zinc-300 px-3 py-1.5 text-xs" />
        <select value={filter} onChange={(event) => setFilter(event.target.value as TraceFilter)} className="rounded border border-zinc-300 px-2 py-1.5 text-xs">
          <option value="all">{t('verificationPosture.trace.allStatuses')}</option>
          <option value="open">{t('verificationPosture.trace.openStatuses')}</option>
          <option value="failed">{t('verificationPosture.trace.failed')}</option>
          <option value="waived">{t('verificationPosture.trace.waived')}</option>
          <option value="deferred">{t('verificationPosture.trace.deferred')}</option>
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-zinc-200 text-zinc-500">
            <tr>
              <th className="px-2 py-2 font-medium">{t('verificationPosture.trace.clause')}</th>
              <th className="px-2 py-2 font-medium">{t('verificationPosture.trace.status')}</th>
              <th className="px-2 py-2 font-medium">{t('verificationPosture.trace.scenarios')}</th>
              <th className="px-2 py-2 font-medium">{t('verificationPosture.trace.evidence')}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => {
              const passed = row.scenarios.filter((item) => item.judgment === 'PASS').length
              const failed = row.scenarios.filter((item) => item.judgment === 'FAIL').length
              const pending = row.scenarios.length - passed - failed
              return (
                <tr key={row.clauseId} className="border-b border-zinc-100 align-top">
                  <td className="max-w-md px-2 py-2">
                    <button type="button" onClick={() => setDrawer(row)} className="text-left font-medium text-blue-700 hover:underline">{row.clauseId}</button>
                    {row.parentText && <p className="mt-0.5 line-clamp-2 font-medium text-zinc-700">【{row.parentText}】</p>}
                    <p className="mt-0.5 line-clamp-2 text-zinc-500">{row.text}</p>
                  </td>
                  <td className="px-2 py-2">
                    <span className={`rounded px-1.5 py-0.5 ${row.status === 'PASSED' ? 'bg-emerald-50 text-emerald-700' : row.status === 'FAILED' ? 'bg-red-50 text-red-700' : 'bg-zinc-100 text-zinc-600'}`}>
                      {t(`verificationPosture.statuses.${row.status}`)}
                    </span>
                    {row.signoffDomain && <span className="ml-1 rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">{row.signoffDomain}</span>}
                    {row.acceptancePhase === 'SYNTH' && <span className="ml-1 rounded bg-purple-50 px-1.5 py-0.5 text-purple-700">{t('verificationPosture.deferredToSynthBadge')}</span>}
                  </td>
                  <td className="max-w-sm px-2 py-2 text-zinc-600">
                    {row.scenarios.length === 0 ? (
                      <span className="text-zinc-400">{t('verificationPosture.noScenarios')}</span>
                    ) : (
                      <>
                        <p className="font-medium">{t('verificationPosture.scenarioProgress', { total: row.scenarios.length, passed, failed, pending })}</p>
                        <ul className="mt-1 space-y-0.5 text-zinc-500">
                          {row.scenarios.slice(0, 2).map((scenario) => <li key={scenario.id} className="line-clamp-2">{scenario.title}</li>)}
                        </ul>
                        {row.scenarios.length > 2 && <p className="mt-0.5 text-zinc-400">{t('verificationPosture.moreScenarios', { count: row.scenarios.length - 2 })}</p>}
                      </>
                    )}
                  </td>
                  <td className="px-2 py-2">
                    {row.evidence.length > 0
                      ? <button type="button" onClick={() => setDrawer(row)} className="text-blue-700 hover:underline">{t('verificationPosture.openEvidence')}</button>
                      : <span className="text-zinc-400">{t('verificationPosture.noEvidence')}</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {filtered.length === 0 && <p className="py-8 text-center text-xs text-zinc-400">{t('verificationPosture.trace.noRows')}</p>}
      {drawer && (
        <EvidenceDrawer
          projectId={projectId}
          title={`${t('verificationPosture.trace.detail')} · ${drawer.clauseId}`}
          evidence={drawer.evidence}
          onClose={() => setDrawer(null)}
        >
          <div className="mb-4 space-y-2">
            {drawer.parentText && <p className="rounded bg-zinc-50 p-2 text-xs font-medium text-zinc-700">【{drawer.parentText}】</p>}
            <p className="text-xs text-zinc-600">{drawer.text}</p>
            <div className="space-y-2">
              {drawer.scenarios.map((scenario, index) => (
                <ScenarioDetailCard key={scenario.id} scenario={scenario} defaultOpen={index === 0} onOpenTestcase={openTestcase} />
              ))}
            </div>
          </div>
        </EvidenceDrawer>
      )}
    </section>
  )
}
