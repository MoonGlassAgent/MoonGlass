/**
 * 验证态势页 2.0 —— 主视图 2：发现问题情况（IssuesTriageView）
 *
 * 严格四分桶 2×2 卡片网格，彻底隔离问题性质：
 * - defect   芯片真缺陷（RTL Bug）
 * - decision 待人裁决（规格冲突 / 豁免审批）
 * - env      测试 / 环境故障（非 RTL 缺陷）
 * - stale    已修复待回归
 *
 * 下方挂载诊断账本时间线（保留 #verif-diagnostic-timeline 锚点与 UT 例外叠加）
 * 与根因假设演化链（RootCauseChainSection）。
 */

import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, FileText, RefreshCw, Scale, ShieldAlert, Sparkles, Wrench } from 'lucide-react'
import type { PostureBlocker } from '@shared/types'
import { useTranslation } from '../../i18n'
import { DiagnosticTimelineSection, type UtEscalationTimelineEvent } from '../verif-run/DiagnosticTimelineSection'
import { RootCauseChainSection } from '../verif-run/RootCauseChainSection'
import type { DiagnosticControlView, RootCauseRecordView, RtlFixOutcomeView } from '../verif-run/types'
import type { TriageBucket, TriageIssueItem } from './types'

export interface IssuesTriageViewProps {
  items: TriageIssueItem[]
  diagnostic: DiagnosticControlView | null
  utEscalations?: UtEscalationTimelineEvent[]
  rootCauses: RootCauseRecordView[]
  fixOutcomes: RtlFixOutcomeView[]
  onHandOff: (prompt: string, title: string) => void
  onOpenEvidence: (title: string, evidence: string[]) => void
  onOpenEvidencePath: (path: string) => void
  onOpenSpecGaps: () => void
  onApproveWaiver: (blocker: PostureBlocker) => void
  highlightedId?: string | null
  onAskAi?: (item: TriageIssueItem) => void
}

const BUCKET_ORDER: readonly TriageBucket[] = ['defect', 'decision', 'env', 'stale']

const BUCKET_STYLE: Record<TriageBucket, {
  border: string
  headerBg: string
  badge: string
  titleCls: string
  icon: React.JSX.Element
}> = {
  defect: {
    border: 'border-red-200',
    headerBg: 'bg-red-50/70',
    badge: 'bg-red-100 text-red-700',
    titleCls: 'text-red-900',
    icon: <ShieldAlert size={15} className="text-red-600" />
  },
  decision: {
    border: 'border-amber-200',
    headerBg: 'bg-amber-50/70',
    badge: 'bg-amber-100 text-amber-800',
    titleCls: 'text-amber-900',
    icon: <Scale size={15} className="text-amber-600" />
  },
  env: {
    border: 'border-sky-200',
    headerBg: 'bg-sky-50/70',
    badge: 'bg-sky-100 text-sky-800',
    titleCls: 'text-sky-900',
    icon: <Wrench size={15} className="text-sky-600" />
  },
  stale: {
    border: 'border-violet-200',
    headerBg: 'bg-violet-50/70',
    badge: 'bg-violet-100 text-violet-800',
    titleCls: 'text-violet-900',
    icon: <RefreshCw size={15} className="text-violet-600" />
  }
}

export const TRIAGE_BATCH_SIZE = 50

/** 计算当前实际挂载条数：默认前 50 条，highlightedId 位于后续批次时先展开到目标所在位置 */
export function resolveBucketRenderCount(visibleCount: number, listLength: number, highlightedIndex: number): number {
  const base = Math.min(Math.max(0, visibleCount), listLength)
  if (highlightedIndex >= 0) return Math.max(base, Math.min(listLength, highlightedIndex + 1))
  return base
}

function TriageBucketList({
  bucket,
  list,
  style,
  highlightedId,
  onHandOff,
  onOpenEvidence,
  onOpenSpecGaps,
  onApproveWaiver,
  onAskAi,
  t
}: {
  bucket: TriageBucket
  list: TriageIssueItem[]
  style: (typeof BUCKET_STYLE)[TriageBucket]
  highlightedId?: string | null
  onHandOff: (prompt: string, title: string) => void
  onOpenEvidence: (title: string, evidence: string[]) => void
  onOpenSpecGaps: () => void
  onApproveWaiver: (blocker: PostureBlocker) => void
  onAskAi?: (item: TriageIssueItem) => void
  t: ReturnType<typeof useTranslation>['t']
}): React.JSX.Element {
  const [visibleCount, setVisibleCount] = useState(TRIAGE_BATCH_SIZE)
  const highlightIndex = highlightedId ? list.findIndex((item) => item.id === highlightedId) : -1
  const renderCount = resolveBucketRenderCount(visibleCount, list.length, highlightIndex)
  const remaining = Math.max(0, list.length - renderCount)

  // 跨批目标已随本次渲染挂载后再执行 scrollIntoView
  useEffect(() => {
    if (!highlightedId || highlightIndex < 0 || typeof document === 'undefined') return
    document.getElementById(`verif-item-${highlightedId}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }, [highlightedId, highlightIndex, renderCount])

  const loadNextBatch = (): void => {
    setVisibleCount((count) => Math.min(list.length, Math.max(count, renderCount) + TRIAGE_BATCH_SIZE))
  }

  return (
    <div>
      <ul
        className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1"
        onScroll={(event) => {
          const el = event.currentTarget
          if (el.scrollHeight - el.scrollTop - el.clientHeight < 120) loadNextBatch()
        }}
      >
        {list.slice(0, renderCount).map((item) => (
          <li
            key={`${item.bucket}-${item.id}`}
            id={`verif-item-${item.id}`}
            className={`rounded-lg border p-3 text-xs transition-shadow ${
              item.id === highlightedId
                ? 'border-accent bg-accent-soft/25 ring-2 ring-accent/50'
                : 'border-line bg-surface-muted/35'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${style.badge}`}>
                    {t(`verification.posture.issues.sources.${item.source}`)}
                  </span>
                  <span className="font-mono text-[11px] text-muted">{item.id}</span>
                </div>
                <strong className="mt-1 block text-xs leading-5 text-fg">{item.title}</strong>
              </div>
            </div>

            <p className="mt-1.5 leading-5 text-fg-secondary">{item.summary}</p>
            {item.location && (
              <p className="mt-1 flex items-center gap-1 break-all font-mono text-[11px] text-muted">
                <AlertCircle size={11} className="shrink-0" />
                <span>{item.location}</span>
              </p>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {onAskAi && (
                <button
                  type="button"
                  onClick={() => onAskAi(item)}
                  title={t('stage4.askAi.blockerTooltip')}
                  className="inline-flex items-center gap-1 rounded border border-accent/30 bg-accent-soft px-2 py-1 text-[11px] font-medium text-accent hover:border-accent"
                >
                  <Sparkles size={11} />
                  {t('stage4.askAi.analyze')}
                </button>
              )}
              {item.approvableBlocker && (
                <button
                  type="button"
                  onClick={() => onApproveWaiver(item.approvableBlocker!)}
                  className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                >
                  {t('verification.posture.issues.approveAction')}
                </button>
              )}
              {item.isSpecGap && (
                <button
                  type="button"
                  onClick={onOpenSpecGaps}
                  className="rounded border border-amber-300 bg-surface px-2.5 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-50"
                >
                  {t('verification.posture.issues.openSpecGaps')}
                </button>
              )}
              <button
                type="button"
                onClick={() => onHandOff(item.prompt, item.actionTitle)}
                className="rounded bg-accent px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90"
              >
                {t(`verification.posture.issues.buckets.${bucket}.action`)}
              </button>
              {item.evidence.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenEvidence(item.title, item.evidence)}
                  className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-1 text-[11px] text-fg-secondary hover:bg-surface-muted"
                >
                  <FileText size={11} />
                  {t('verification.posture.issues.viewEvidence')}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {remaining > 0 && (
        <div className="mt-2 flex justify-center">
          <button
            type="button"
            onClick={loadNextBatch}
            className="rounded border border-line bg-surface px-3 py-1 text-xs text-fg-secondary hover:bg-surface-muted"
          >
            {t('common.loadMore', { count: remaining })}
          </button>
        </div>
      )}
    </div>
  )
}

export function IssuesTriageView({
  items,
  diagnostic,
  utEscalations,
  rootCauses,
  fixOutcomes,
  onHandOff,
  onOpenEvidence,
  onOpenEvidencePath,
  onOpenSpecGaps,
  onApproveWaiver,
  highlightedId,
  onAskAi
}: IssuesTriageViewProps): React.JSX.Element {
  const { t } = useTranslation()

  const grouped = useMemo(() => {
    const map: Record<TriageBucket, TriageIssueItem[]> = {
      defect: [],
      decision: [],
      env: [],
      stale: []
    }
    for (const item of items) map[item.bucket].push(item)
    return map
  }, [items])

  return (
    <div className="space-y-4">
      {items.length === 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
          <span>{t('verification.posture.issues.summaryClean')}</span>
        </div>
      )}

      {/* 四分桶 2×2 卡片网格 */}
      <section className="grid gap-4 lg:grid-cols-2">
        {BUCKET_ORDER.map((bucket) => {
          const list = grouped[bucket]
          const style = BUCKET_STYLE[bucket]
          return (
            <div key={bucket} className={`flex flex-col overflow-hidden rounded-xl border bg-surface ${style.border}`}>
              <div className={`border-b px-4 py-3 ${style.border} ${style.headerBg}`}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className={`flex items-center gap-1.5 text-sm font-semibold ${style.titleCls}`}>
                    {style.icon}
                    <span>{t(`verification.posture.issues.buckets.${bucket}.title`)}</span>
                  </h2>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${style.badge}`}>
                    {list.length}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-5 text-muted">
                  {t(`verification.posture.issues.buckets.${bucket}.desc`)}
                </p>
              </div>

              <div className="flex-1 p-3.5">
                {list.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-line py-6 text-center text-xs text-muted">
                    {t(`verification.posture.issues.buckets.${bucket}.empty`)}
                  </p>
                ) : (
                  <TriageBucketList
                    bucket={bucket}
                    list={list}
                    style={style}
                    highlightedId={highlightedId}
                    onHandOff={onHandOff}
                    onOpenEvidence={onOpenEvidence}
                    onOpenSpecGaps={onOpenSpecGaps}
                    onApproveWaiver={onApproveWaiver}
                    onAskAi={onAskAi}
                    t={t}
                  />
                )}
              </div>
            </div>
          )
        })}
      </section>

      {/* 诊断账本时间线（保留 #verif-diagnostic-timeline 锚点） */}
      {diagnostic && (
        <div id="verif-diagnostic-timeline">
          <DiagnosticTimelineSection
            diagnostic={diagnostic}
            utEscalations={utEscalations}
            onOpenEvidence={onOpenEvidencePath}
          />
        </div>
      )}

      {/* 根因假设演化链 */}
      {(rootCauses.length > 0 || fixOutcomes.length > 0) && (
        <RootCauseChainSection records={rootCauses} fixOutcomes={fixOutcomes} />
      )}
    </div>
  )
}
