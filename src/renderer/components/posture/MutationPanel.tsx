import { Fragment, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { PostureView } from '@shared/types'
import { useTranslation, type MessageKey } from '../../i18n'

type MutationAssessment = PostureView['quality']['mutation']
type MutationRecord = MutationAssessment['records'][number]

const STATUS_LABELS: Record<MutationRecord['status'], MessageKey> = {
  KILLED: 'verificationPosture.quality.mutationDetail.statuses.KILLED',
  SURVIVED: 'verificationPosture.quality.mutationDetail.statuses.SURVIVED',
  INVALID: 'verificationPosture.quality.mutationDetail.statuses.INVALID',
  EQUIVALENT: 'verificationPosture.quality.mutationDetail.statuses.EQUIVALENT',
  EQUIVALENCE_UNKNOWN: 'verificationPosture.quality.mutationDetail.statuses.EQUIVALENCE_UNKNOWN'
}

function statusClass(status: MutationRecord['status']): string {
  if (status === 'KILLED') return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (status === 'SURVIVED') return 'border-red-200 bg-red-50 text-red-700'
  if (status === 'EQUIVALENT') return 'border-blue-200 bg-blue-50 text-blue-700'
  if (status === 'EQUIVALENCE_UNKNOWN') return 'border-amber-200 bg-amber-50 text-amber-700'
  return 'border-zinc-200 bg-zinc-50 text-zinc-600'
}

export function MutationPanel({ mutation, onEvidence }: {
  mutation: MutationAssessment
  onEvidence: (title: string, evidence: string[]) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'pending'>('all')
  const records = mutation.records
  const killed = records.filter((record) => record.status === 'KILLED').length
  const survived = records.filter((record) => record.status === 'SURVIVED').length
  const equivalent = records.filter((record) => record.status === 'EQUIVALENT').length
  const unknown = records.filter((record) => record.status === 'EQUIVALENCE_UNKNOWN').length
  const invalidOrStale = new Set(mutation.invalidOrStale).size
  const pending = records.filter((record) =>
    mutation.invalidOrStale.includes(record.id) ||
    (record.status !== 'KILLED' && !record.review?.approved)
  )
  const visibleRecords = filter === 'pending' ? pending : records
  const hasDetails = records.length > 0 || mutation.warnings.length > 0
  const summary = t('verificationPosture.quality.mutationDetail.summary', { total: records.length, killed, equivalent })
  const stats = [
    ['injected', records.length],
    ['killed', killed],
    ['survived', survived],
    ['equivalent', equivalent],
    ['unknown', unknown],
    ['invalidOrStale', invalidOrStale]
  ] as const

  return (
    <section aria-label="Mutation">
      <button
        type="button"
        disabled={!hasDetails}
        aria-expanded={expanded}
        aria-label={t('verificationPosture.quality.mutationDetail.expand', { count: records.length })}
        onClick={() => setExpanded((current) => !current)}
        className="flex w-full items-start justify-between gap-3 text-left disabled:cursor-default"
      >
        <div>
          <p className="text-zinc-700">{mutation.status === 'MISSING'
            ? t('verificationPosture.mutationMissing')
            : t('verificationPosture.quality.mutation', {
                score: mutation.weightedScore === null ? t('verificationPosture.notAvailable') : `${Math.round(mutation.weightedScore * 100)}%`,
                status: mutation.status
              })}</p>
          {records.length > 0 && <p className="mt-1 font-medium text-zinc-800">{summary}</p>}
        </div>
        {hasDetails && <span className="inline-flex shrink-0 items-center gap-1 text-blue-700">
          {t(expanded ? 'verificationPosture.quality.mutationDetail.collapse' : 'verificationPosture.quality.mutationDetail.view')}
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </span>}
      </button>

      {expanded && <>
        <p className="mt-3 text-[11px] text-zinc-500">{t('verificationPosture.quality.mutationDetail.scoreExplanation', {
          valid: mutation.validCount,
          threshold: Math.round(mutation.threshold * 100)
        })}</p>
        <div className="mt-3 grid grid-cols-3 gap-2 md:grid-cols-6">
          {stats.map(([key, value]) => <div key={key} className="rounded border border-zinc-200 bg-zinc-50 px-2 py-2 text-center">
            <strong className={`block text-base ${key === 'survived' && value > 0 ? 'text-red-700' : 'text-zinc-800'}`}>{value}</strong>
            <span className="text-[10px] text-zinc-500">{t(`verificationPosture.quality.mutationDetail.stats.${key}`)}</span>
          </div>)}
        </div>

        {records.length > 0 && <div className="mt-3 flex items-center gap-2">
          <button type="button" onClick={() => setFilter('all')} className={`rounded border px-2 py-1 text-[11px] ${filter === 'all' ? 'border-zinc-700 bg-zinc-800 text-white' : 'border-zinc-300 text-zinc-600'}`}>
            {t('verificationPosture.quality.mutationDetail.all', { count: records.length })}
          </button>
          <button type="button" onClick={() => setFilter('pending')} className={`rounded border px-2 py-1 text-[11px] ${filter === 'pending' ? 'border-amber-600 bg-amber-600 text-white' : 'border-zinc-300 text-zinc-600'}`}>
            {t('verificationPosture.quality.mutationDetail.pending', { count: pending.length })}
          </button>
        </div>}

        {visibleRecords.length > 0 && <div className="mt-2 max-h-[480px] overflow-auto rounded border border-zinc-200">
          <table className="w-full min-w-[680px] text-left text-[11px]">
            <thead className="sticky top-0 bg-zinc-50 text-zinc-500"><tr>
              <th className="px-2 py-2 font-medium">{t('verificationPosture.quality.mutationDetail.mutant')}</th>
              <th className="px-2 py-2 font-medium">{t('verificationPosture.quality.mutationDetail.operator')}</th>
              <th className="w-16 px-2 py-2 text-right font-medium">{t('verificationPosture.quality.mutationDetail.weight')}</th>
              <th className="w-32 px-2 py-2 font-medium">{t('verificationPosture.quality.mutationDetail.result')}</th>
              <th className="w-24 px-2 py-2 font-medium">{t('verificationPosture.quality.mutationDetail.evidence')}</th>
            </tr></thead>
            <tbody>
              {visibleRecords.map((record) => {
                const selected = selectedId === record.id
                const stale = record.rtlHash !== mutation.rtlHash
                return <Fragment key={record.id}>
                  <tr className={`border-t border-zinc-100 ${selected ? 'bg-blue-50/50' : 'hover:bg-zinc-50'}`}>
                    <td className="px-2 py-2">
                      <button type="button" aria-expanded={selected} onClick={() => setSelectedId(selected ? null : record.id)} className="inline-flex items-center gap-1 break-all text-left font-mono font-medium text-blue-700">
                        {selected ? <ChevronDown size={12} className="shrink-0" /> : <ChevronRight size={12} className="shrink-0" />}{record.id}
                      </button>
                      {record.scenarioId && <p className="mt-1 pl-4 text-[10px] text-zinc-400">{record.scenarioId}</p>}
                    </td>
                    <td className="break-all px-2 py-2 font-mono text-zinc-600">{record.operator}</td>
                    <td className="px-2 py-2 text-right font-mono text-zinc-600">{record.weight}</td>
                    <td className="px-2 py-2">
                      <span className={`inline-block rounded border px-1.5 py-0.5 ${statusClass(record.status)}`}>{t(STATUS_LABELS[record.status])}</span>
                      {stale && <span className="ml-1 text-amber-700">{t('verificationPosture.quality.mutationDetail.stale')}</span>}
                    </td>
                    <td className="px-2 py-2"><button type="button" disabled={record.evidence.length === 0} onClick={() => onEvidence(record.id, record.evidence)} className="text-blue-700 hover:underline disabled:text-zinc-300">
                      {t('verificationPosture.openEvidence')}
                    </button></td>
                  </tr>
                  {selected && <tr className="border-t border-zinc-100 bg-blue-50/30"><td colSpan={5} className="px-3 py-3">
                    {record.review
                      ? <div className="space-y-1 text-xs">
                          <p><span className="font-medium text-zinc-700">{t('verificationPosture.quality.mutationDetail.reviewer')}: </span><span className="text-zinc-600">{record.review.reviewer}</span></p>
                          <p><span className="font-medium text-zinc-700">{t('verificationPosture.quality.mutationDetail.rationale')}: </span><span className="text-zinc-600">{record.review.rationale}</span></p>
                          <p className="text-[10px] text-zinc-400">{record.review.reviewedAt} · {record.review.approved ? t('verificationPosture.quality.mutationDetail.approved') : t('verificationPosture.quality.mutationDetail.notApproved')}</p>
                        </div>
                      : <p className="text-xs text-zinc-500">{t('verificationPosture.quality.mutationDetail.noReview')}</p>}
                  </td></tr>}
                </Fragment>
              })}
            </tbody>
          </table>
        </div>}
        {filter === 'pending' && pending.length === 0 && <p className="mt-3 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-700">{t('verificationPosture.quality.mutationDetail.noPending')}</p>}

        {mutation.warnings.length > 0 && <ul className="mt-3 space-y-1 rounded border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800">
          {mutation.warnings.map((warning, index) => <li key={index}>{warning}</li>)}
        </ul>}
      </>}
    </section>
  )
}
