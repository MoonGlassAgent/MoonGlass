/**
 * 验证态势页 2.0 —— 主视图 1：计划与进度（PlanProgressView）
 *
 * 严格回答「现在验到哪了？」：
 * 1. 待你处理（仅在有需人工关注项时渲染）
 * 2. 阶段里程碑进度条（deriveVerificationSteps）
 * 3. 用例全景（支持 全部 / 未通过 / 待执行 / 未规划 筛选，支持展开查看 ScenarioDetailCard 与跳转用例源码）
 * 4. 验证环境与用例执行（VerificationRunStatus + 可折叠 VerifRunPanel + PhaseCapabilityPlanPanel）
 * 5. 规格条款映射进度（复用 TraceTab，将未映射条款置顶）
 * 6. 潜在风险参考（明确非已确认缺陷）与下一步建议行动并排展示
 */

import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Play,
  ShieldAlert,
  Sparkles,
  Wrench
} from 'lucide-react'
import type {
  Phase,
  PostureBlocker,
  PostureTraceRow,
  PostureTraceScenario,
  PostureView,
  VerificationRunStatus
} from '@shared/types'
import { useTranslation, type MessageKey } from '../../i18n'
import { CLOSED_VERIFICATION_STATUSES, type ExplainedRisk, type VerificationAction, type VerificationStep } from '../../verification-guidance'
import { PhaseCapabilityPlanPanel } from '../PhaseCapabilityPlanPanel'
import { ScenarioDetailCard } from '../posture/ScenarioDetailCard'
import { TraceTab } from '../posture/TraceTab'
import { VerifRunPanel } from '../verif-run/VerifRunPanel'
import type {
  DiagnosticControlView,
  RootCauseRecordView,
  RtlFixAuditView,
  RtlFixInProgressView,
  RtlFixOutcomeView,
  VerifBatchLoopView
} from '../verif-run/types'
import type { PostureScenarioRow, PostureStateSnapshot } from './types'

type CaseFilter = 'all' | 'failed' | 'pending' | 'unplanned'

interface UnifiedCaseItem {
  id: string
  title: string
  status: string
  criticality?: number
  reachCount?: number
  failureSummary?: string
  requirementIds: string[]
  rtlObjects: string[]
  evidence: string[]
  isFailed: boolean
  isClosed: boolean
  isUnplanned: boolean
  richScenario?: PostureTraceScenario
}

export interface PlanProgressViewProps {
  projectId: string
  phase: Phase
  state: PostureStateSnapshot | null
  view: PostureView | null
  steps: VerificationStep[]
  scenarioRows: PostureScenarioRow[]
  runStatus: VerificationRunStatus | null
  openTopRisks: ExplainedRisk[]
  actions: VerificationAction[]
  diagnostic: DiagnosticControlView | null
  batchLoop: VerifBatchLoopView | null
  fixOutcomes: RtlFixOutcomeView[]
  fixInProgress: RtlFixInProgressView | null
  rootCauses: RootCauseRecordView[]
  fixAudits?: Record<string, RtlFixAuditView | null>
  onLoadFixAudit?: (rootCauseId: string, auditPath: string) => void
  onHandOff: (prompt: string, title: string) => void
  onOpenEvidence: (title: string, evidence: string[]) => void
  onOpenSpecGaps: () => void
  onClarifySpecGaps: () => void
  onApproveWaiver: (blocker: PostureBlocker) => void
  onJumpIssues: () => void
  onOpenTestcase: (reference: string) => void
}

const STEP_STYLE: Record<VerificationStep['status'], { dot: string; card: string; badge: string }> = {
  completed: {
    dot: 'bg-emerald-500',
    card: 'border-emerald-200 bg-emerald-50/50',
    badge: 'text-emerald-700'
  },
  running: {
    dot: 'bg-blue-500',
    card: 'border-blue-200 bg-blue-50/50',
    badge: 'text-blue-700'
  },
  blocked: {
    dot: 'bg-red-500',
    card: 'border-red-200 bg-red-50/60',
    badge: 'text-red-700'
  },
  pending: {
    dot: 'bg-zinc-400',
    card: 'border-line bg-surface-muted/40',
    badge: 'text-muted'
  }
}

const RISK_LEVEL_CLS: Record<ExplainedRisk['level'], string> = {
  confirmed: 'border-red-200 bg-red-50 text-red-700',
  highRisk: 'border-amber-200 bg-amber-50 text-amber-800',
  infraGap: 'border-blue-200 bg-blue-50 text-blue-700',
  specGap: 'border-violet-200 bg-violet-50 text-violet-700',
  accepted: 'border-emerald-200 bg-emerald-50 text-emerald-700'
}

const PRIORITY_CLS: Record<VerificationAction['priority'], string> = {
  P0: 'bg-red-100 text-red-700',
  P1: 'bg-amber-100 text-amber-800',
  P2: 'bg-blue-100 text-blue-700'
}

const SCENARIO_STATUS_KEYS: Record<string, MessageKey> = {
  DISCOVERED: 'verificationPosture.scenarioStatuses.DISCOVERED',
  PLANNED: 'verificationPosture.scenarioStatuses.PLANNED',
  IMPLEMENTED: 'verificationPosture.scenarioStatuses.IMPLEMENTED',
  NOT_REACHED: 'verificationPosture.scenarioStatuses.NOT_REACHED',
  REACHED: 'verificationPosture.scenarioStatuses.REACHED',
  VERIFIED: 'verificationPosture.scenarioStatuses.VERIFIED',
  FAILED: 'verificationPosture.scenarioStatuses.FAILED',
  PARTIAL: 'verificationPosture.scenarioStatuses.PARTIAL',
  WAIVED: 'verificationPosture.scenarioStatuses.WAIVED',
  BLOCKED_BY_SPEC: 'verificationPosture.scenarioStatuses.BLOCKED_BY_SPEC',
  FORMAL_PROVED: 'verificationPosture.scenarioStatuses.FORMAL_PROVED',
  FORMAL_UNREACHABLE: 'verificationPosture.scenarioStatuses.FORMAL_UNREACHABLE'
}

export function PlanProgressView({
  projectId,
  phase,
  state,
  view,
  steps,
  scenarioRows,
  runStatus,
  openTopRisks,
  actions,
  diagnostic,
  batchLoop,
  fixOutcomes,
  fixInProgress,
  rootCauses,
  fixAudits,
  onLoadFixAudit,
  onHandOff,
  onOpenEvidence,
  onOpenSpecGaps,
  onClarifySpecGaps,
  onApproveWaiver,
  onJumpIssues,
  onOpenTestcase
}: PlanProgressViewProps): React.JSX.Element {
  const { t } = useTranslation()
  const [caseFilter, setCaseFilter] = useState<CaseFilter>('all')
  const [showBatchDetails, setShowBatchDetails] = useState(false)

  // 合并 scenario-registry.json 与 PostureView.traceRows 中的场景，保留最丰富的可读明细
  const unifiedCases = useMemo<UnifiedCaseItem[]>(() => {
    const richById = new Map<string, PostureTraceScenario>()
    for (const row of view?.traceRows ?? []) {
      for (const sc of row.scenarios) {
        if (!richById.has(sc.id)) richById.set(sc.id, sc)
      }
    }

    const byId = new Map<string, UnifiedCaseItem>()
    for (const sc of scenarioRows) {
      const rich = richById.get(sc.id)
      const status = rich?.status ?? sc.status
      const isFailed = status === 'FAILED' || sc.state?.closure === 'FAILED' || sc.state?.judgment === 'FAIL' || rich?.judgment === 'FAIL'
      const isClosed = CLOSED_VERIFICATION_STATUSES.has(status) || rich?.judgment === 'PASS'
      const isUnplanned = status === 'DISCOVERED' || (!rich && (sc.reachCount ?? 0) === 0 && status === 'PLANNED')
      byId.set(sc.id, {
        id: sc.id,
        title: rich?.title || sc.title || sc.id,
        status,
        criticality: sc.criticality,
        reachCount: sc.reachCount,
        failureSummary: rich?.failureSummary || sc.failureSummary,
        requirementIds: sc.requirementIds ?? [],
        rtlObjects: rich?.rtlObjects ?? sc.rtlObjects ?? [],
        evidence: rich?.evidence ?? sc.evidence ?? [],
        isFailed,
        isClosed,
        isUnplanned,
        richScenario: rich
      })
    }
    for (const [id, rich] of richById.entries()) {
      if (byId.has(id)) continue
      const isFailed = rich.status === 'FAILED' || rich.judgment === 'FAIL'
      const isClosed = CLOSED_VERIFICATION_STATUSES.has(rich.status) || rich.judgment === 'PASS'
      const isUnplanned = rich.status === 'DISCOVERED'
      byId.set(id, {
        id,
        title: rich.title || id,
        status: rich.status,
        failureSummary: rich.failureSummary,
        requirementIds: [],
        rtlObjects: rich.rtlObjects,
        evidence: rich.evidence,
        isFailed,
        isClosed,
        isUnplanned,
        richScenario: rich
      })
    }

    // 失败场景置顶，其余按严重度与 ID 排序
    return [...byId.values()].sort((a, b) => {
      if (a.isFailed !== b.isFailed) return a.isFailed ? -1 : 1
      if (a.isClosed !== b.isClosed) return a.isClosed ? 1 : -1
      return (b.criticality ?? 0) - (a.criticality ?? 0) || a.id.localeCompare(b.id)
    })
  }, [scenarioRows, view?.traceRows])

  const caseCounts = useMemo(() => ({
    all: unifiedCases.length,
    failed: unifiedCases.filter((item) => item.isFailed).length,
    pending: unifiedCases.filter((item) => !item.isClosed && !item.isFailed).length,
    unplanned: unifiedCases.filter((item) => item.isUnplanned).length
  }), [unifiedCases])

  const visibleCases = useMemo(() => {
    if (caseFilter === 'failed') return unifiedCases.filter((item) => item.isFailed)
    if (caseFilter === 'pending') return unifiedCases.filter((item) => !item.isClosed && !item.isFailed)
    if (caseFilter === 'unplanned') return unifiedCases.filter((item) => item.isUnplanned)
    return unifiedCases
  }, [unifiedCases, caseFilter])

  // 规格条款按「未映射 UNMAPPED 置顶 → 失败 → 其他」排序后交给 TraceTab
  const sortedTraceRows = useMemo<PostureTraceRow[]>(() => {
    const rank = (status: string): number => {
      if (status === 'UNMAPPED') return 0
      if (status === 'FAILED') return 1
      if (status === 'STALE_PASSED') return 2
      if (status === 'MAPPED_PENDING' || status === 'PENDING') return 3
      if (status === 'WAIVED') return 4
      return 5
    }
    return [...(view?.traceRows ?? [])].sort((a, b) => rank(a.status) - rank(b.status))
  }, [view?.traceRows])

  // 「待你处理」聚合：仅在存在需要人工介入或紧急关注项时渲染
  const formalResidualBlockers = useMemo(
    () => (view?.blockers ?? []).filter((b) => b.kind === 'formal-residual-risk'),
    [view?.blockers]
  )
  const otherBlockers = useMemo(
    () => (view?.blockers ?? []).filter((b) => b.kind !== 'formal-residual-risk'),
    [view?.blockers]
  )
  const activeSpecGapCount = view?.specGapActive.length ?? 0
  const unconvergedFixCount = fixOutcomes.filter((o) => o.judgment !== 'FIXED').length
  const diagnosticStalled = diagnostic?.mode === 'DIAGNOSTIC_ENHANCEMENT'
  const pendingAttentionCount =
    formalResidualBlockers.length
    + (activeSpecGapCount > 0 ? 1 : 0)
    + (unconvergedFixCount > 0 ? 1 : 0)
    + (diagnosticStalled ? 1 : 0)
    + otherBlockers.length

  const specCovered = state?.specMapping?.coveredClause ?? view?.summary.spec.covered ?? 0
  const specTotal = state?.specMapping?.clauseTotal ?? view?.summary.spec.total ?? 0
  const stalePassed = state?.specMapping?.stalePassedCount ?? 0

  return (
    <div className="space-y-4">
      {/* 1. 待你处理（有项才渲染） */}
      {pendingAttentionCount > 0 && (
        <section className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
              <AlertTriangle size={15} className="text-amber-600" />
              {t('verification.posture.plan.pendingBarTitle', { count: pendingAttentionCount })}
            </h2>
            <button
              type="button"
              onClick={onJumpIssues}
              className="text-xs font-medium text-amber-800 hover:underline"
            >
              {t('verification.posture.tabs.issues')} →
            </button>
          </div>
          <div className="space-y-2">
            {formalResidualBlockers.map((blocker) => (
              <div
                key={blocker.id}
                id={`blocker-${blocker.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-surface px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <strong className="text-fg">{blocker.title}</strong>
                  <p className="mt-0.5 text-muted">{blocker.detail}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onApproveWaiver(blocker)}
                    className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                  >
                    {t('verification.posture.issues.approveAction')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onHandOff(
                      `请为 Formal 残余风险 ${blocker.title} 补充决定性证明或反例。先读取 ${blocker.evidence.join('、') || '相关 Formal 结果'}，保持当前 RTL 与验证逻辑不变，使用真实 Formal 工具执行并落盘新证据；不要仅把状态改成通过。`,
                      blocker.title
                    )}
                    className="rounded border border-blue-300 bg-surface px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                  >
                    {t('verificationPosture.formalProof')}
                  </button>
                  {blocker.evidence.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenEvidence(blocker.title, blocker.evidence)}
                      className="rounded border border-line bg-surface px-2 py-1 text-xs text-fg-secondary hover:bg-surface-muted"
                    >
                      {t('verification.posture.issues.viewEvidence')}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {activeSpecGapCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-surface px-3 py-2 text-xs">
                <div className="min-w-0 flex-1">
                  <strong className="text-fg">{t('verificationPosture.specGaps.entryTitle', { count: activeSpecGapCount })}</strong>
                  <p className="mt-0.5 text-muted">{t('verificationPosture.specGaps.entryDetail')}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={onOpenSpecGaps}
                    className="rounded border border-amber-300 bg-surface px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-50"
                  >
                    {t('verificationPosture.specGaps.open')}
                  </button>
                  <button
                    type="button"
                    onClick={onClarifySpecGaps}
                    className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
                  >
                    {t('verificationPosture.specGaps.clarify')}
                  </button>
                </div>
              </div>
            )}

            {diagnosticStalled && diagnostic && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs">
                <div className="min-w-0 flex-1">
                  <strong className="text-violet-900">{t('verifRun.diagnostic.title')} · {diagnostic.activeCase}</strong>
                  <p className="mt-0.5 text-violet-700">{diagnostic.recommendation}</p>
                </div>
                <button
                  type="button"
                  onClick={onJumpIssues}
                  className="rounded border border-violet-300 bg-surface px-2.5 py-1 text-xs font-medium text-violet-800 hover:bg-violet-100"
                >
                  {t('verification.posture.tabs.issues')}
                </button>
              </div>
            )}

            {unconvergedFixCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs">
                <span className="font-medium text-red-800">
                  {t('verification.posture.issues.buckets.stale.title')}（{unconvergedFixCount}）
                </span>
                <button
                  type="button"
                  onClick={onJumpIssues}
                  className="rounded border border-red-300 bg-surface px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                >
                  {t('verification.posture.issues.buckets.stale.action')}
                </button>
              </div>
            )}

            {otherBlockers.slice(0, 3).map((blocker) => (
              <div
                key={blocker.id}
                id={`blocker-${blocker.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-surface px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <strong className="text-red-800">{blocker.title}</strong>
                  <p className="mt-0.5 text-muted">{blocker.detail}</p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onHandOff(
                      `请处理当前签核阻断项：${blocker.title}。建议动作：${blocker.nextAction}。先读取相关原始证据，给出最小可验证修复并实际运行受影响回归；不要只写总结。`,
                      blocker.title
                    )}
                    className="rounded border border-blue-300 bg-surface px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                  >
                    {t('verificationPosture.agentHandle')}
                  </button>
                  {blocker.evidence.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenEvidence(blocker.title, blocker.evidence)}
                      className="rounded border border-line bg-surface px-2 py-1 text-xs text-fg-secondary hover:bg-surface-muted"
                    >
                      {t('verification.posture.issues.viewEvidence')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. 阶段里程碑进度条 */}
      {steps.length > 0 && (
        <section className="rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-3 text-sm font-semibold text-fg">{t('verification.posture.plan.milestonesTitle')}</h2>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {steps.map((step) => {
              const style = STEP_STYLE[step.status]
              return (
                <div
                  key={step.id}
                  title={step.title ?? step.detail}
                  className={`rounded-lg border px-3 py-2.5 ${style.card}`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                    <strong className="truncate text-xs font-semibold text-fg">{step.label}</strong>
                  </div>
                  <p className={`mt-1 line-clamp-2 text-[11px] leading-4 ${style.badge}`}>{step.detail}</p>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* 3. 用例全景 */}
      <section className="rounded-xl border border-line bg-surface p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-fg">{t('verification.posture.plan.casePanoramaTitle')}</h2>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'failed', 'pending', 'unplanned'] as CaseFilter[]).map((key) => {
              const active = caseFilter === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCaseFilter(key)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-accent bg-accent text-white'
                      : 'border-line bg-surface-muted text-fg-secondary hover:bg-surface-hover'
                  }`}
                >
                  {t(`verification.posture.plan.caseFilters.${key}`, { count: caseCounts[key] })}
                </button>
              )
            })}
          </div>
        </div>

        {visibleCases.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line py-6 text-center text-xs text-muted">
            {t('verification.posture.plan.caseEmpty')}
          </p>
        ) : (
          <div className="max-h-[440px] space-y-2 overflow-y-auto pr-1">
            {visibleCases.slice(0, 60).map((item) => {
              if (item.richScenario) {
                return (
                  <ScenarioDetailCard
                    key={item.id}
                    scenario={item.richScenario}
                    defaultOpen={item.isFailed}
                    onOpenTestcase={onOpenTestcase}
                  />
                )
              }
              const statusKey = SCENARIO_STATUS_KEYS[item.status]
              return (
                <div
                  key={item.id}
                  className={`rounded-lg border px-3 py-2.5 text-xs ${
                    item.isFailed
                      ? 'border-red-200 bg-red-50/40'
                      : item.isClosed
                        ? 'border-emerald-200 bg-emerald-50/30'
                        : 'border-line bg-surface-muted/30'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <strong className="text-fg">{item.title}</strong>
                      <span className="ml-2 font-mono text-[11px] text-muted">{item.id}</span>
                      {item.failureSummary && (
                        <p className="mt-1 text-red-700">{item.failureSummary}</p>
                      )}
                      {item.rtlObjects.length > 0 && (
                        <p className="mt-1 font-mono text-[11px] text-muted">{item.rtlObjects.slice(0, 4).join(', ')}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        item.isFailed
                          ? 'bg-red-100 text-red-700'
                          : item.isClosed
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-surface-muted text-fg-secondary'
                      }`}>
                        {statusKey ? t(statusKey) : item.status}
                      </span>
                      {item.evidence.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenEvidence(item.title, item.evidence)}
                          className="text-accent hover:underline"
                        >
                          {t('verification.posture.issues.viewEvidence')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
            {visibleCases.length > 60 && (
              <p className="pt-1 text-center text-xs text-muted">
                {t('verificationPosture.moreScenarios', { count: visibleCases.length - 60 })}
              </p>
            )}
          </div>
        )}
      </section>

      {/* 4. 验证环境与用例执行 */}
      <section className="space-y-3 rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-fg">{t('verification.posture.plan.runStatusTitle')}</h2>
            {runStatus && (
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                runStatus.environment.ready
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800'
              }`}>
                {runStatus.environment.ready ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                {t(runStatus.environment.ready ? 'verification.posture.plan.envReady' : 'verification.posture.plan.envNotReady')}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowBatchDetails((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-line bg-surface-muted px-2.5 py-1 text-xs text-fg-secondary hover:bg-surface-hover"
          >
            {showBatchDetails ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            {t(showBatchDetails ? 'verification.posture.plan.hideBatchDetails' : 'verification.posture.plan.showBatchDetails')}
          </button>
        </div>

        {runStatus && (
          <div className="space-y-1.5 text-xs">
            <p className="font-medium text-fg-secondary">
              {t('verification.posture.plan.runSummary', {
                planned: runStatus.summary.planned,
                executed: runStatus.summary.executed,
                passed: runStatus.summary.passed,
                failed: runStatus.summary.failed,
                notRun: runStatus.summary.notRun
              })}
            </p>
            {runStatus.environment.testbenches.length > 0 && (
              <p className="font-mono text-[11px] text-muted">
                {runStatus.environment.testbenches.join(' · ')}
              </p>
            )}
            {runStatus.environment.missing.length > 0 && (
              <p className="text-[11px] text-amber-700">{runStatus.environment.missing.join(' · ')}</p>
            )}
            {runStatus.headerWarning && (
              <p className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                {runStatus.headerWarning}
              </p>
            )}
          </div>
        )}

        {showBatchDetails && (
          <div className="pt-1">
            <VerifRunPanel
              batchLoop={batchLoop}
              fixOutcomes={fixOutcomes}
              fixInProgress={fixInProgress}
              rootCauses={rootCauses}
              fixAudits={fixAudits}
              onLoadFixAudit={onLoadFixAudit}
              onContinueInChat={(breaker) => onHandOff(
                `验证批次循环触发熔断（原因：${breaker.reason}；详情：${breaker.detail}）。请先核查落盘证据，修复阻断根因并重新跑通受影响场景。`,
                breaker.reason || t('verificationPosture.derived.continueBreakerTitle')
              )}
              onContinueDiagnosis={(outcome) => onHandOff(
                `请针对修复未收敛记录 ${outcome.rootCauseId}（场景 ${outcome.scenarioId}，判定 ${outcome.judgment}）重新开假设链并补充更高诊断等级的证据。`,
                t('verificationPosture.derived.continueDiagnosisTitle', { id: outcome.rootCauseId })
              )}
              onRerunRegression={(outcome) => onHandOff(
                `请针对修复记录 ${outcome.rootCauseId}（场景 ${outcome.scenarioId}）在 TOP 环境重跑受影响回归并刷新闭环证据。`,
                t('verificationPosture.derived.rerunRegressionTitle', { id: outcome.rootCauseId })
              )}
            />
          </div>
        )}

        <PhaseCapabilityPlanPanel projectId={projectId} phase={phase} />
      </section>

      {/* 5. 规格条款映射进度（未映射置顶） */}
      <section className="space-y-2 rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-fg">{t('verification.posture.plan.specMappingTitle')}</h2>
          <span className="text-xs text-muted">
            {t('verification.posture.plan.specMappingSub', { covered: specCovered, total: specTotal })}
            {stalePassed > 0 ? ` · ${t('verification.posture.freshness.stale', { count: stalePassed })}` : ''}
          </span>
        </div>
        <TraceTab projectId={projectId} rows={sortedTraceRows} />
      </section>

      {/* 6. 潜在风险参考（非已确认缺陷） + 下一步建议行动 并排 */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="flex items-center gap-1.5">
            <ShieldAlert size={15} className="text-amber-600" />
            <h2 className="text-sm font-semibold text-fg">{t('verification.posture.plan.risksTitle')}</h2>
          </div>
          <p className="mt-1 text-xs leading-5 text-muted">{t('verification.posture.plan.risksHint')}</p>
          {openTopRisks.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-line py-5 text-center text-xs text-muted">
              {t('verification.posture.plan.risksEmpty')}
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {openTopRisks.slice(0, 8).map((item) => (
                <li key={item.risk.id} className="rounded-lg border border-line bg-surface-muted/40 p-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${RISK_LEVEL_CLS[item.level]}`}>
                        {t(`verification.riskLevels.${item.level}`)}
                      </span>
                      <strong className="ml-1.5 text-fg">{item.risk.title}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => onHandOff(item.prompt, item.risk.title)}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-line bg-surface px-2 py-1 text-[11px] font-medium text-accent hover:border-accent"
                    >
                      <Wrench size={11} />
                      {t('verification.posture.plan.handOff')}
                    </button>
                  </div>
                  <p className="mt-1.5 text-fg-secondary">{item.impact}</p>
                  <p className="mt-1 text-muted">{item.recommendation}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="flex items-center gap-1.5">
            <Sparkles size={15} className="text-accent" />
            <h2 className="text-sm font-semibold text-fg">{t('verification.posture.plan.nextActionsTitle')}</h2>
          </div>
          {actions.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-line py-5 text-center text-xs text-muted">
              {t('verification.posture.plan.nextActionsEmpty')}
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {actions.slice(0, 8).map((action) => (
                <li key={action.id} className="rounded-lg border border-line bg-surface-muted/40 p-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${PRIORITY_CLS[action.priority]}`}>
                        {action.priority}
                      </span>
                      <strong className="ml-1.5 text-fg">{action.title}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => onHandOff(action.prompt, action.title)}
                      className="inline-flex shrink-0 items-center gap-1 rounded bg-accent px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90"
                    >
                      <Play size={11} />
                      {t('verification.posture.plan.handOff')}
                    </button>
                  </div>
                  <p className="mt-1.5 leading-5 text-muted">{action.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
