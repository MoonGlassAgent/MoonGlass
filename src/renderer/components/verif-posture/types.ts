/**
 * 验证态势页 2.0（1 顶栏 + 3 主视图 + 1 审计抽屉）数据模型与纯派生内核。
 *
 * 融合后端统一视图 PostureView 与磁盘落盘的 verification-posture.json / risk-register.json /
 * scenario-registry.json / diagnostic-control.json / root-causes.json / rtl-fix-outcomes.json，
 * 为顶栏、三大主视图和右侧审计抽屉提供单一事实源派生。
 */

import type { PostureBlocker, PostureView, SpecMapping, WaveProgressEntry } from '@shared/types'
import { CLOSED_VERIFICATION_STATUSES, type GuidanceHole, type GuidanceIntent, type GuidanceRisk, type GuidanceState } from '@shared/verification-guidance'
import type { RootCauseRecordView, RtlFixOutcomeView } from '../verif-run/types'
import { t } from '../../i18n'

export type PostureLevel = 'top' | 'module' | 'interaction'
export type PostureMainTab = 'plan' | 'issues' | 'blindSpots'
export type TriageBucket = 'defect' | 'decision' | 'env' | 'stale'
export type BlindSpotGroup = 'stimulus' | 'observation' | 'blocked' | 'unreachable'

export type TriageSourceKind =
  | 'scenario'
  | 'regression'
  | 'formalFail'
  | 'formalError'
  | 'rootCause'
  | 'specGap'
  | 'residualRisk'
  | 'oracleConflict'
  | 'envHole'
  | 'fixOutcome'
  | 'staleEvidence'

export interface PostureScenarioRow {
  id: string
  title: string
  status: string
  method?: 'simulation' | 'formal-candidate' | 'static'
  criticality?: number
  reachCount?: number
  failureSummary?: string
  failureSignature?: string
  requirementIds?: string[]
  rtlObjects?: string[]
  evidence?: string[]
  state?: {
    closure?: string
    freshness?: string
    judgment?: string
  }
}

export interface PostureRegressionRow {
  resultFile: string
  passed: boolean
  testsTotal: number
  coverage: Record<string, number>
}

export interface PostureFormalRow {
  id?: string
  propertyName?: string
  task?: string
  status: string
  outcome?: string
  mode: string
  scenarioId?: string
  rtlHash?: string
  obligation?: 'required' | 'supplemental'
  classification?: string
  message?: string
  resultFile?: string
  propertyFiles?: string[]
  traces?: string[]
}

export interface PostureSpecGapRow {
  id: string
  title: string
  description?: string
  category?: string
  impact?: string
  action: string
  confidence: string
  requirementIds?: string[]
  rtlObjects?: string[]
}

export interface PostureResidualRiskRow {
  id: string
  title: string
  reason?: string
  severity?: string
  approved: boolean
  approvalRequired: boolean
  evidence?: string[]
  approval?: { approver: string; rationale: string; approvedAt: string; approverType?: 'human' | 'auto-policy' | 'external-agent' }
}

export interface PostureConfigCoverpoint {
  name: string
  register?: string
  field?: string
  hitBuckets: number
  bucketCount: number
  hitRate: number
  totalHits: number
  buckets?: Array<{ label: string; hits: number }>
}

export interface PostureConfigCross {
  name: string
  hitBins: number
  binCount: number
  hitRate: number
  totalHits: number
  bins?: Array<{ key: string; hits: number }>
}

export interface PostureConfigCoverage {
  generatedAt?: string
  rtlHash?: string | null
  topModule?: string | null
  stale: boolean
  coverpoints: PostureConfigCoverpoint[]
  crosses: PostureConfigCross[]
}

export interface PostureVerificationSpace {
  candidateCount: number
  positiveCount: number
  negativeCount: number
  coveredCount: number
  uncoveredCount: number
  unobservedCount: number
}

export interface PostureModuleStrategyItem {
  module: string
  level: string
  standaloneTestbench: boolean
  requiredChecks: string[]
  riskScore?: number
}

export interface PostureModuleStrategy {
  topModules: string[]
  modules: PostureModuleStrategyItem[]
}

export interface PostureInteractionNode {
  id: string
  kind?: string
  label?: string
  module?: string
  feature?: string
  riskScore?: number
  source?: { file?: string; line?: number }
}

export interface PostureInteractionEdge {
  id?: string
  from: string
  to: string
  type?: string
  confidence?: string
  weight?: number
  reason?: string
}

export interface PostureInteractionGraph {
  nodes: PostureInteractionNode[]
  edges: PostureInteractionEdge[]
}

/** 从 verification-posture.json 与辅助 JSON 归一化得到的扩展态势快照 */
export interface PostureStateSnapshot extends GuidanceState {
  generatedAt?: string
  rtlHash?: string
  scenarioCount?: number
  criticalOpen?: string[]
  waveProgress?: WaveProgressEntry[]
  specMapping?: SpecMapping
  verificationIntents?: GuidanceIntent[]
  specGaps?: PostureSpecGapRow[]
  coverageHoles?: GuidanceHole[]
  regressions?: PostureRegressionRow[]
  formalResults?: PostureFormalRow[]
  closureAssessment?: {
    status: string
    blockers: string[]
    warnings: string[]
    residualRisks: string[]
    nextActions: string[]
    metrics: { impactUnknown: number }
  }
  verificationSpace?: PostureVerificationSpace
  explorationHistory?: {
    saturation: {
      status: string
      completedRounds: number
      noProgressStreak: number
      explanation: string
    }
  }
  multiOracle?: {
    criticalInsufficient: string[]
    conflicts: string[]
  }
  mutationAssessment?: {
    status: string
    weightedScore: number | null
    threshold: number
    validCount?: number
    killedCount?: number
    blockingSurvivors: string[]
    invalidOrStale?: string[]
  }
  residualRiskRegister?: PostureResidualRiskRow[]
  moduleVerificationStrategy?: PostureModuleStrategy
  configCoverage?: PostureConfigCoverage
  utEscalations?: Array<{
    id: string
    module: string
    reason: string
    createdAt: string
    status: 'active' | 'retired'
    rootCauseId?: string | null
  }>
}

export interface TriageIssueItem {
  id: string
  bucket: TriageBucket
  source: TriageSourceKind
  title: string
  summary: string
  location?: string
  evidence: string[]
  prompt: string
  actionTitle: string
  /** 若对应可审批的残余风险阻断项，则携带该 blocker 供直接拉起具名豁免弹窗 */
  approvableBlocker?: PostureBlocker
  /** 是否关联规格缺口抽屉 */
  isSpecGap?: boolean
}

export interface BlindSpotItem {
  id: string
  group: BlindSpotGroup
  title: string
  detail: string
  target?: string
  blocking: boolean
  evidence: string[]
  prompt: string
  actionTitle: string
  approvableBlocker?: PostureBlocker
}

export interface BlindSpotsRadarSummary {
  codeMetrics: Array<{ key: string; value: number }>
  regressionCount: number
  configAvailable: boolean
  configStale: boolean
  configHitRate: number | null
  configCpHit: number
  configCpTotal: number
  configCrossHit: number
  configCrossTotal: number
  configUncoveredCount: number
  spacePositive: number
  spaceCandidate: number
  spaceNegative: number
  saturationStatus: string
  mutationScore: number | null
  mutationStatus: string
  weakOraclesCount: number
  oracleConflictsCount: number
  antiFakeTone: 'good' | 'warn' | 'danger'
}

export interface PostureMetricsSummary {
  closureStatus: 'READY' | 'CONDITIONALLY_READY' | 'NOT_READY' | 'UNKNOWN'
  hasStaleEvidence: boolean
  stalePassedCount: number
  staleConfig: boolean
  rtlHash: string
  closedIntents: number
  totalIntents: number
  closurePercent: number
  criticalClosed: number
  criticalTotal: number
  specCovered: number
  specTotal: number
  defectsCount: number
  decisionsCount: number
  envIssuesCount: number
  staleFixCount: number
  blockingBlindSpotsCount: number
  totalBlindSpotsCount: number
  holesCount: number
  configUncoveredCount: number
  mutationText: string | null
}

/** 过滤无意义噪声规格缺口（过短片段或已被后端折叠的项优先排除） */
export function filterValidSpecGaps(
  stateGaps: PostureSpecGapRow[] | undefined,
  viewActiveGaps: PostureView['specGapActive'] | undefined
): PostureSpecGapRow[] {
  if (viewActiveGaps && viewActiveGaps.length > 0) {
    return viewActiveGaps.map((gap) => ({
      id: gap.id,
      title: gap.title,
      description: gap.description,
      category: gap.category,
      impact: gap.impact,
      action: gap.action,
      confidence: gap.confidence,
      requirementIds: gap.requirementIds,
      rtlObjects: gap.rtlObjects
    }))
  }
  return (stateGaps ?? []).filter((gap) => {
    const title = (gap.title ?? '').trim()
    if (title.length < 4) return false
    if (/^[`*_#\-\s]+$/.test(title)) return false
    return true
  })
}

/** 严格计算是否存在过期证据（条款陈旧通过或配置覆盖过期） */
export function computeStaleEvidence(state: PostureStateSnapshot | null): {
  hasStaleEvidence: boolean
  stalePassedCount: number
  staleConfig: boolean
} {
  const stalePassedCount = state?.specMapping?.stalePassedCount ?? 0
  const staleConfig = state?.configCoverage?.stale === true
  return {
    hasStaleEvidence: stalePassedCount > 0 || staleConfig,
    stalePassedCount,
    staleConfig
  }
}

/** 计算配置空间未命中桶/交叉总数 */
export function computeConfigUncoveredCount(config: PostureConfigCoverage | undefined): number {
  if (!config) return 0
  let uncovered = 0
  for (const cp of config.coverpoints ?? []) {
    uncovered += Math.max(0, (cp.bucketCount ?? 0) - (cp.hitBuckets ?? 0))
  }
  for (const cross of config.crosses ?? []) {
    uncovered += Math.max(0, (cross.binCount ?? 0) - (cross.hitBins ?? 0))
  }
  return uncovered
}

/** 严格判定签核三态（严禁零阻断无评估判绿） */
export function resolveClosureStatus(
  state: PostureStateSnapshot | null,
  view: PostureView | null
): PostureMetricsSummary['closureStatus'] {
  const raw = state?.closureAssessment?.status ?? view?.summary.signoff.closureStatus
  if (raw === 'READY') return 'READY'
  if (raw === 'CONDITIONALLY_READY') return 'CONDITIONALLY_READY'
  if (raw === 'NOT_READY') return 'NOT_READY'
  return 'UNKNOWN'
}

/** 发现问题情况四分桶派生（严格隔离真缺陷 / 待裁决 / 环境故障 / 已修待回归） */
export function deriveTriageItems(params: {
  state: PostureStateSnapshot | null
  view: PostureView | null
  scenarioRows: PostureScenarioRow[]
  rootCauses: RootCauseRecordView[]
  fixOutcomes: RtlFixOutcomeView[]
}): TriageIssueItem[] {
  const { state, view, scenarioRows, rootCauses, fixOutcomes } = params
  const items: TriageIssueItem[] = []
  const seen = new Set<string>()
  const push = (item: TriageIssueItem): void => {
    const key = `${item.bucket}:${item.id}`
    if (seen.has(key)) return
    seen.add(key)
    items.push(item)
  }

  const residualBlockerById = new Map<string, PostureBlocker>()
  for (const blocker of view?.blockers ?? []) {
    if (blocker.kind === 'formal-residual-risk' || blocker.action?.kind === 'approve-waiver') residualBlockerById.set(blocker.id, blocker)
  }

  // ---- 分桶 1：芯片真缺陷（RTL Bug，仅收录当前未闭环/待修的缺陷） ----
  const failedScenarioIds = new Set<string>()
  const closedScenarioIds = new Set<string>()
  const knownScenarioIds = new Set<string>()
  for (const sc of scenarioRows) {
    knownScenarioIds.add(sc.id)
    const isFailed = sc.status === 'FAILED' || sc.state?.closure === 'FAILED' || sc.state?.judgment === 'FAIL'
    const isClosed = (sc.status && CLOSED_VERIFICATION_STATUSES.has(sc.status))
      || (sc.state?.closure && CLOSED_VERIFICATION_STATUSES.has(sc.state.closure))
      || sc.state?.judgment === 'PASS'
    if (isFailed) {
      failedScenarioIds.add(sc.id)
      const location = sc.rtlObjects?.slice(0, 3).join(', ')
      push({
        id: sc.id,
        bucket: 'defect',
        source: 'scenario',
        title: sc.title || sc.id,
        summary: sc.failureSummary || sc.title || sc.id,
        location,
        evidence: sc.evidence ?? [],
        actionTitle: t('verificationPosture.derived.investigateScenario', { id: sc.id }),
        prompt: `请排查失败场景 ${sc.id}（${sc.title || sc.id}）：${sc.failureSummary ?? '请读取日志与波形定位根因'}。先检查原始证据与关联 RTL（${location || '见场景定义'}），做最小增量修复后在 TOP 环境回归确认并更新态势。`
      })
    } else if (isClosed) {
      closedScenarioIds.add(sc.id)
    }
  }
  for (const row of view?.traceRows ?? []) {
    for (const sc of row.scenarios) {
      knownScenarioIds.add(sc.id)
      const isFailed = sc.status === 'FAILED' || sc.judgment === 'FAIL'
      const isClosed = CLOSED_VERIFICATION_STATUSES.has(sc.status) || sc.judgment === 'PASS'
      if (isFailed && !failedScenarioIds.has(sc.id)) {
        failedScenarioIds.add(sc.id)
        closedScenarioIds.delete(sc.id)
        const location = sc.rtlObjects.slice(0, 3).join(', ')
        push({
          id: sc.id,
          bucket: 'defect',
          source: 'scenario',
          title: sc.title || sc.id,
          summary: sc.failureSummary || sc.objective || sc.title,
          location,
          evidence: sc.evidence,
          actionTitle: t('verificationPosture.derived.investigateScenario', { id: sc.id }),
          prompt: `请排查失败场景 ${sc.id}（${sc.title}）：${sc.failureSummary ?? sc.objective}。先定位 RTL/Checker 根因，最小增量修复后在 TOP 环境回归确认。`
        })
      } else if (isClosed && !failedScenarioIds.has(sc.id)) {
        closedScenarioIds.add(sc.id)
      }
    }
  }
  for (const reg of state?.regressions ?? []) {
    if (!reg.passed) {
      push({
        id: reg.resultFile,
        bucket: 'defect',
        source: 'regression',
        title: reg.resultFile.split('/').slice(-2).join('/') || reg.resultFile,
        summary: t('verificationPosture.derived.regressionFailedSummary', { count: reg.testsTotal }),
        location: reg.resultFile,
        evidence: [reg.resultFile],
        actionTitle: t('verificationPosture.derived.fixFailingRegression', { file: reg.resultFile }),
        prompt: `请读取失败回归证据 ${reg.resultFile} 及对应仿真日志/波形，定位根因并做最小增量修复后重跑 TOP 回归验证。`
      })
    }
  }
  const formalList: PostureFormalRow[] = (view?.quality.formalResults.length ? view.quality.formalResults : state?.formalResults) ?? []
  for (const formal of formalList) {
    const label = formal.propertyName || formal.task || formal.scenarioId || formal.id || 'formal'
    const evidence = [formal.resultFile, ...(formal.propertyFiles ?? []), ...(formal.traces ?? [])].filter((p): p is string => Boolean(p))
    if (formal.status === 'FAIL' || formal.outcome === 'COUNTEREXAMPLE') {
      push({
        id: `formal-fail-${label}`,
        bucket: 'defect',
        source: 'formalFail',
        title: label,
        summary: formal.message || t('verificationPosture.derived.formalCounterexample', { mode: formal.mode }),
        location: formal.resultFile,
        evidence,
        actionTitle: t('verificationPosture.derived.fixFormalCounterexample', { label }),
        prompt: `请分析 Formal 反例 ${label}（证据：${evidence.join('、') || '见 formal-result.json'}），确认 RTL 缺陷根因并最小增量修复后重新运行 Formal 与 TOP 回归。`
      })
    } else if (formal.status === 'ERROR' || formal.outcome === 'TOOL_ERROR') {
      // ---- 分桶 3：环境故障（Formal 工具报错） ----
      push({
        id: `formal-err-${label}`,
        bucket: 'env',
        source: 'formalError',
        title: label,
        summary: formal.message || t('verificationPosture.derived.formalToolError', { mode: formal.mode }),
        location: formal.resultFile,
        evidence,
        actionTitle: t('verificationPosture.derived.fixFormalToolError', { label }),
        prompt: `请排查 Formal 工具执行错误 ${label}（${formal.message ?? '检查 sby/求解器语法兼容或工具链路径'}），修复环境或属性脚本兼容性后重新运行 Formal，切勿将其误判为 RTL 缺陷。`
      })
    }
  }
  // 统计已取代（被后续根因推翻）的根因 ID，以及每条根因最近一次修复判定结果
  const supersededRcIds = new Set<string>()
  for (const rc of rootCauses) {
    for (const ref of rc.refutedHypotheses ?? []) {
      if (ref) supersededRcIds.add(ref)
    }
  }
  const latestFixByRcId = new Map<string, RtlFixOutcomeView>()
  for (const outcome of fixOutcomes) {
    const prev = latestFixByRcId.get(outcome.rootCauseId)
    const prevTs = prev ? (prev.settledAt || prev.startedAt || '') : ''
    const curTs = outcome.settledAt || outcome.startedAt || ''
    if (!prev || curTs >= prevTs) latestFixByRcId.set(outcome.rootCauseId, outcome)
  }
  for (const rc of rootCauses) {
    if (rc.verdict !== 'confirmed') continue
    // 已被后续根因推翻取代的旧根因不再作为待修缺陷展示
    if (supersededRcIds.has(rc.id)) continue
    // 最近一次修复审计已明确判定 FIXED 的历史根因不再归入待修缺陷
    if (latestFixByRcId.get(rc.id)?.judgment === 'FIXED') continue
    // 对应场景在当前态势下已闭环/通过回归，属于历史已修复根因
    if (rc.scenarioId && closedScenarioIds.has(rc.scenarioId)) continue
    // 当前场景表存在且该历史场景已退役/替换，且该根因已带修复结论，属于历史归档记录
    if (knownScenarioIds.size > 0 && rc.scenarioId && !knownScenarioIds.has(rc.scenarioId) && Boolean(rc.fix?.trim())) continue
    push({
      id: rc.id,
      bucket: 'defect',
      source: 'rootCause',
      title: `${rc.id} · ${rc.scenarioId}`,
      summary: [rc.rootCause || rc.hypothesis, rc.fix ? t('verificationPosture.derived.fixDirection', { fix: rc.fix }) : ''].filter(Boolean).join(t('common.sentenceSeparator')),
      location: rc.scenarioId,
      evidence: rc.evidence,
      actionTitle: t('verificationPosture.derived.fixConfirmedRootCause', { id: rc.id }),
      prompt: `请针对已确认根因 ${rc.id}（场景 ${rc.scenarioId}）：${rc.rootCause || rc.hypothesis}。${rc.fix ? `建议修复：${rc.fix}。` : ''}请完成最小增量修复并在 TOP 环境回归闭环。`
    })
  }

  // ---- 分桶 2：待人裁决（规格冲突 / 豁免审批） ----
  const validSpecGaps = filterValidSpecGaps(state?.specGaps, view?.specGapActive)
  for (const gap of validSpecGaps) {
    if (gap.confidence === 'high') {
      push({
        id: gap.id,
        bucket: 'decision',
        source: 'specGap',
        title: gap.title,
        summary: gap.impact || gap.action || gap.description || gap.title,
        location: [...(gap.requirementIds ?? []), ...(gap.rtlObjects ?? [])].slice(0, 3).join(', ') || undefined,
        evidence: [],
        isSpecGap: true,
        actionTitle: t('verificationPosture.derived.adjudicateSpecGap', { id: gap.id }),
        prompt: `请用芯片 IP 行为语言整理规格缺口 ${gap.id}（${gap.title}）：先拿现有 PASS 证据核对，再列出冲突点与可行选项，通过 request_user_decision 提交人工拍板。`
      })
    }
  }
  const seenResidual = new Set<string>()
  for (const risk of state?.residualRiskRegister ?? []) {
    if (risk.approvalRequired && !risk.approved) {
      seenResidual.add(risk.id)
      push({
        id: risk.id,
        bucket: 'decision',
        source: 'residualRisk',
        title: risk.title,
        summary: risk.reason || risk.title,
        evidence: risk.evidence ?? [],
        approvableBlocker: residualBlockerById.get(risk.id),
        actionTitle: t('verificationPosture.derived.adjudicateResidualRisk', { id: risk.id }),
        prompt: `请核对残余风险 ${risk.id}（${risk.title}）的原始证据，用 IP 行为语言向工程师说明风险影响、兜底证据与建议处理方案，由工程师决定继续补证还是具名豁免。`
      })
    }
  }
  for (const blocker of view?.blockers ?? []) {
    if (blocker.kind === 'formal-residual-risk' && !seenResidual.has(blocker.id)) {
      push({
        id: blocker.id,
        bucket: 'decision',
        source: 'residualRisk',
        title: blocker.title,
        summary: blocker.detail,
        evidence: blocker.evidence,
        approvableBlocker: blocker,
        actionTitle: t('verificationPosture.derived.handleResidualRisk', { id: blocker.id }),
        prompt: `请核对残余风险 ${blocker.id}（${blocker.title}）：${blocker.detail}。建议动作：${blocker.nextAction}。先核查原始证据，可补证则补证，需豁免则向工程师提供清晰行为影响说明。`
      })
    }
  }
  const conflicts = view?.quality.multiOracle.conflicts ?? state?.multiOracle?.conflicts ?? []
  for (const conflictId of conflicts) {
    push({
      id: `oracle-conflict-${conflictId}`,
      bucket: 'decision',
      source: 'oracleConflict',
      title: conflictId,
      summary: t('verificationPosture.derived.oracleConflictSummary', { id: conflictId }),
      location: conflictId,
      evidence: ['verification/intelligence/oracle-evaluation.json'],
      actionTitle: t('verificationPosture.derived.adjudicateConflict', { id: conflictId }),
      prompt: `请读取 verification/intelligence/oracle-evaluation.json 及场景 ${conflictId} 的所有冲突检查器证据，用 IP 行为语言列出双方分歧点与规格依据，供工程师裁决哪一方为真。`
    })
  }

  // ---- 分桶 3：测试 / 环境故障（覆盖缺口中受工具或约束卡住） ----
  const holes = (view?.quality.coverageHoles.length ? view.quality.coverageHoles : state?.coverageHoles) ?? []
  for (const hole of holes) {
    if (hole.classification === 'C2_CONSTRAINT_BLOCKED' || hole.classification === 'C6_TOOL_INSTRUMENTATION') {
      push({
        id: `env-hole-${hole.scenarioId}-${hole.classification}`,
        bucket: 'env',
        source: 'envHole',
        title: hole.scenarioTitle || hole.scenarioId,
        summary: hole.reason || hole.recommendedAction,
        location: hole.missingTarget || hole.scenarioId,
        evidence: hole.closureEvidence ?? [],
        actionTitle: t('verificationPosture.derived.investigateEnvIssue', { id: hole.scenarioId }),
        prompt: `请排查测试环境或约束问题（场景 ${hole.scenarioId}）：${hole.reason}。建议动作：${hole.recommendedAction}。先检查工具兼容、插桩配置或过度约束，修复后重跑回归。`
      })
    }
  }

  // ---- 分桶 4：已修复待回归（按 rootCauseId 仅保留最新记录，并排除已通过/已取代的历史记录） ----
  for (const outcome of latestFixByRcId.values()) {
    if (outcome.judgment === 'FIXED') continue
    if (supersededRcIds.has(outcome.rootCauseId)) continue
    if (outcome.scenarioId && closedScenarioIds.has(outcome.scenarioId)) continue
    if (knownScenarioIds.size > 0 && outcome.scenarioId && !knownScenarioIds.has(outcome.scenarioId)) continue
    push({
      id: `fix-${outcome.rootCauseId}-${outcome.settledAt || outcome.startedAt}`,
      bucket: 'stale',
      source: 'fixOutcome',
      title: `${outcome.rootCauseId} · ${outcome.scenarioId}`,
      summary: outcome.reason || t('verificationPosture.derived.fixOutcomeSummary', { judgment: outcome.judgment }),
      location: outcome.scenarioId,
      evidence: outcome.auditPath ? [outcome.auditPath] : [],
      actionTitle: t('verificationPosture.derived.rerunRegression', { id: outcome.rootCauseId }),
      prompt: `请针对修复记录 ${outcome.rootCauseId}（场景 ${outcome.scenarioId}，当前判定 ${outcome.judgment}：${outcome.reason}）在 TOP 环境下重新运行受影响回归并刷新闭环证据。`
    })
  }
  const stalePassed = state?.specMapping?.stalePassedCount ?? 0
  if (stalePassed > 0) {
    push({
      id: 'stale-spec-evidence',
      bucket: 'stale',
      source: 'staleEvidence',
      title: t('verificationPosture.derived.stalePassedTitle', { count: stalePassed }),
      summary: t('verificationPosture.derived.stalePassedSummary'),
      evidence: ['verification/intelligence/verification-posture.json'],
      actionTitle: t('verificationPosture.derived.refreshStaleEvidence'),
      prompt: `当前有 ${stalePassed} 条规格条款的通过证据因 RTL 变更过期。请按当前阶段能力路由在 TOP 环境下执行受影响回归，刷新当前 RTL 指纹下的闭环证据。`
    })
  }

  return items
}

/** 覆盖盲点四组聚类派生（组内 blocking=true 强制置顶） */
export function deriveBlindSpotItems(params: {
  state: PostureStateSnapshot | null
  view: PostureView | null
}): BlindSpotItem[] {
  const { state, view } = params
  const items: BlindSpotItem[] = []
  const seen = new Set<string>()
  const push = (item: BlindSpotItem): void => {
    const key = `${item.group}:${item.id}`
    if (seen.has(key)) return
    seen.add(key)
    items.push(item)
  }

  const residualBlockerById = new Map<string, PostureBlocker>()
  for (const blocker of view?.blockers ?? []) {
    if (blocker.kind === 'formal-residual-risk' || blocker.action?.kind === 'approve-waiver') residualBlockerById.set(blocker.id, blocker)
  }

  const holes = (view?.quality.coverageHoles.length ? view.quality.coverageHoles : state?.coverageHoles) ?? []
  for (const hole of holes) {
    const title = hole.scenarioTitle || hole.scenarioId
    const detail = hole.reason || hole.recommendedAction
    const target = hole.missingTarget || hole.scenarioId
    const evidence = hole.closureEvidence ?? []
    if (hole.classification === 'C3_STIMULUS_MISSING') {
      push({
        id: `${hole.scenarioId}-stimulus`,
        group: 'stimulus',
        title,
        detail,
        target,
        blocking: hole.blocking,
        evidence,
        actionTitle: t('verificationPosture.derived.generateStimulus', { id: hole.scenarioId }),
        prompt: `请为未命中目标“${title}”（目标：${target}）补充定向激励与测试用例并执行真实回归：${hole.recommendedAction}。`
      })
    } else if (hole.classification === 'C4_OBSERVATION_MISSING') {
      push({
        id: `${hole.scenarioId}-obs`,
        group: 'observation',
        title,
        detail,
        target,
        blocking: hole.blocking,
        evidence,
        actionTitle: t('verificationPosture.derived.strengthenChecker', { id: hole.scenarioId }),
        prompt: `请为场景“${title}”（目标：${target}）补充独立 Checker / Scoreboard / 断言并重跑回归：${hole.recommendedAction}。`
      })
    } else if (
      hole.classification === 'C2_CONSTRAINT_BLOCKED'
      || hole.classification === 'C5_SPEC_UNDEFINED'
      || hole.classification === 'C6_TOOL_INSTRUMENTATION'
    ) {
      push({
        id: `${hole.scenarioId}-${hole.classification}`,
        group: 'blocked',
        title,
        detail,
        target,
        blocking: hole.blocking,
        evidence,
        actionTitle: t('verificationPosture.derived.investigateBlockedHole', { id: hole.scenarioId }),
        prompt: `请排查受阻验证目标“${title}”（目标：${target}，原因：${detail}）：${hole.recommendedAction}。`
      })
    } else if (hole.classification === 'C1_UNREACHABLE') {
      push({
        id: `${hole.scenarioId}-unreachable`,
        group: 'unreachable',
        title,
        detail,
        target,
        blocking: hole.blocking,
        evidence,
        actionTitle: t('verificationPosture.derived.confirmUnreachable', { id: hole.scenarioId }),
        prompt: `请核实目标“${title}”（${target}）是否因设计结构确实不可达：提供结构/形式化依据，若需豁免请整理行为说明供人工具名审批。`
      })
    }
  }

  // Multi-Oracle 弱检查器场景归入 observation 且强制 blocking=true
  const weakOracles = view?.quality.multiOracle.criticalInsufficient ?? state?.multiOracle?.criticalInsufficient ?? []
  for (const scenarioId of weakOracles) {
    push({
      id: `weak-oracle-${scenarioId}`,
      group: 'observation',
      title: scenarioId,
      detail: t('verificationPosture.derived.weakOracleDetail'),
      target: scenarioId,
      blocking: true,
      evidence: ['verification/intelligence/oracle-evaluation.json'],
      actionTitle: t('verificationPosture.derived.strengthenOracle', { id: scenarioId }),
      prompt: `请为关键场景 ${scenarioId} 补充不同独立域的有效检查器（Scoreboard、架构断言、协议检查器或 Formal）并重跑回归，确保不再依赖单一弱判定。`
    })
  }

  // 未审批残余风险归入 unreachable / 需风险豁免
  const seenResidual = new Set<string>()
  for (const risk of state?.residualRiskRegister ?? []) {
    if (!risk.approved) {
      seenResidual.add(risk.id)
      push({
        id: `residual-${risk.id}`,
        group: 'unreachable',
        title: risk.title,
        detail: risk.reason || t('verificationPosture.derived.unapprovedRiskDetail'),
        target: risk.id,
        blocking: risk.approvalRequired,
        evidence: risk.evidence ?? [],
        approvableBlocker: residualBlockerById.get(risk.id),
        actionTitle: t('verificationPosture.derived.handleResidualRisk', { id: risk.id }),
        prompt: `请核对残余风险 ${risk.id}（${risk.title}）：优先补充关闭证据，若确需接受请说明风险边界供人工具名豁免。`
      })
    }
  }
  for (const blocker of view?.blockers ?? []) {
    if (blocker.kind === 'formal-residual-risk' && !seenResidual.has(blocker.id)) {
      push({
        id: `residual-${blocker.id}`,
        group: 'unreachable',
        title: blocker.title,
        detail: blocker.detail,
        target: blocker.id,
        blocking: true,
        evidence: blocker.evidence,
        approvableBlocker: blocker,
        actionTitle: t('verificationPosture.derived.handleResidualRisk', { id: blocker.id }),
        prompt: `请处理残余风险 ${blocker.id}（${blocker.title}）：${blocker.nextAction}。`
      })
    }
  }

  // 组内 blocking=true 强制置顶
  return items.sort((a, b) => Number(b.blocking) - Number(a.blocking))
}

/** 覆盖盲点顶部「四维防伪总览雷达」派生 */
export function deriveBlindSpotsRadar(params: {
  state: PostureStateSnapshot | null
  view: PostureView | null
}): BlindSpotsRadarSummary {
  const { state, view } = params
  const regressions = state?.regressions ?? []
  const firstCov = regressions.find((reg) => reg.coverage && Object.keys(reg.coverage).length > 0)?.coverage
  let codeMetrics: Array<{ key: string; value: number }> = []
  if (firstCov) {
    codeMetrics = Object.entries(firstCov)
      .filter(([, v]) => typeof v === 'number' && Number.isFinite(v))
      .slice(0, 3)
      .map(([key, value]) => ({ key, value: Math.round(value * 10) / 10 }))
  } else if (view?.summary.coverage) {
    const cov = view.summary.coverage
    const entries: Array<[string, number | null]> = [
      ['line', cov.line],
      ['branch', cov.branch],
      ['func', cov.func],
      ['expression', cov.expression],
      ['toggle', cov.toggle]
    ]
    codeMetrics = entries
      .filter((entry): entry is [string, number] => entry[1] !== null)
      .slice(0, 3)
      .map(([key, value]) => ({ key, value }))
  }

  const config = state?.configCoverage
  const configCpHit = (config?.coverpoints ?? []).reduce((sum, item) => sum + (item.hitBuckets ?? 0), 0)
  const configCpTotal = (config?.coverpoints ?? []).reduce((sum, item) => sum + (item.bucketCount ?? 0), 0)
  const configCrossHit = (config?.crosses ?? []).reduce((sum, item) => sum + (item.hitBins ?? 0), 0)
  const configCrossTotal = (config?.crosses ?? []).reduce((sum, item) => sum + (item.binCount ?? 0), 0)
  const configDenominator = configCpTotal + configCrossTotal
  const configHitRate = configDenominator > 0 ? Math.round(((configCpHit + configCrossHit) * 100) / configDenominator) : null

  const space = state?.verificationSpace
  const saturationStatus = state?.explorationHistory?.saturation.status
    ?? view?.audit.explorationHistory.saturation.status
    ?? 'INITIAL'

  const mutationScore = view?.quality.mutation.weightedScore ?? state?.mutationAssessment?.weightedScore ?? null
  const mutationStatus = view?.quality.mutation.status ?? state?.mutationAssessment?.status ?? 'MISSING'
  const weakOraclesCount = (view?.quality.multiOracle.criticalInsufficient ?? state?.multiOracle?.criticalInsufficient ?? []).length
  const oracleConflictsCount = (view?.quality.multiOracle.conflicts ?? state?.multiOracle?.conflicts ?? []).length

  const mutationFailed = mutationStatus === 'FAIL' || mutationStatus === 'BLOCKED_BY_SURVIVOR'
  const antiFakeTone: BlindSpotsRadarSummary['antiFakeTone'] =
    mutationFailed || oracleConflictsCount > 0
      ? 'danger'
      : mutationStatus !== 'PASS' || weakOraclesCount > 0
        ? 'warn'
        : 'good'

  return {
    codeMetrics,
    regressionCount: Math.max(regressions.length, view?.summary.quality.regression.total ?? 0),
    configAvailable: Boolean(config),
    configStale: config?.stale === true,
    configHitRate,
    configCpHit,
    configCpTotal,
    configCrossHit,
    configCrossTotal,
    configUncoveredCount: computeConfigUncoveredCount(config),
    spacePositive: space?.positiveCount ?? 0,
    spaceCandidate: space?.candidateCount ?? 0,
    spaceNegative: space?.negativeCount ?? 0,
    saturationStatus,
    mutationScore,
    mutationStatus,
    weakOraclesCount,
    oracleConflictsCount,
    antiFakeTone
  }
}
