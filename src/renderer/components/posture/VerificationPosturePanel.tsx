/**
 * 验证态势页 2.0 主页面（1 顶栏 + 3 主视图 + 1 审计抽屉）
 *
 * 顶栏固定回答 30 秒签核结论与三大核心数字卡；
 * 三主视图分别回答「现在验到哪了？」「发现了什么问题？」「哪些角落还没测透？」；
 * 右侧审计抽屉完整收容底层机器签核阻断、指纹、历史指标、风险热力图与原始明细。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RefreshCw, Sparkles } from 'lucide-react'
import { fileRefToEntityUri, formatEntityUri, parseEntityUri } from '@shared/plugin-contract'
import { askAiWithContext } from '../../plugins/askAi'
import type { ChipProject, PostureBlocker, PosturePanelData, PostureView, VerificationRunStatus } from '@shared/types'
import { buildSpecGapClarificationPrompt } from '@shared/spec-gap-clarification'
import {
  normalizeDiagnosticControl,
  normalizeRootCauseRecords,
  normalizeRtlFixAudit,
  normalizeRtlFixInProgress,
  normalizeRtlFixOutcomes,
  normalizeVerifBatchLoop,
  type DiagnosticControlView,
  type RootCauseRecordView,
  type RtlFixAuditView,
  type RtlFixInProgressView,
  type RtlFixOutcomeView,
  type VerifBatchLoopView
} from '@shared/schemas/verif-run'
import { useAppStore } from '../../store/appStore'
import { useVerificationChanged } from '../../hooks/useVerificationChanged'
import { useTranslation } from '../../i18n'
import { usePluginPanelActive } from '../shell/PluginPanelActiveContext'
import { TrailingSingleFlight } from '../../utils/single-flight'
import {
  CLOSED_VERIFICATION_STATUSES,
  deriveTopRisks,
  deriveVerificationActions,
  deriveVerificationSteps,
  type GuidanceRisk
} from '../../verification-guidance'
import { EvidenceDrawer } from './EvidenceDrawer'
import { SpecGapDrawer } from './SpecGapDrawer'
import type { PluginHostBridge } from '../../plugins/hostBridge'
import {
  AuditDrawer,
  BlindSpotsView,
  InteractionGraphView,
  IssuesTriageView,
  ModuleStrategyView,
  PlanProgressView,
  PostureTopBar,
  computeConfigUncoveredCount,
  computeStaleEvidence,
  deriveBlindSpotItems,
  deriveBlindSpotsRadar,
  deriveTriageItems,
  resolveClosureStatus,
  type BlindSpotItem,
  type TriageIssueItem,
  type PostureInteractionGraph,
  type PostureLevel,
  type PostureMainTab,
  type PostureMetricsSummary,
  type PostureScenarioRow,
  type PostureStateSnapshot
} from '../verif-posture'

function asObject(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function parsePostureState(raw: unknown): PostureStateSnapshot | null {
  const obj = asObject(raw)
  return obj ? (obj as unknown as PostureStateSnapshot) : null
}

function parseRiskRegister(raw: unknown): GuidanceRisk[] {
  const obj = asObject(raw)
  if (obj && Array.isArray(obj.risks)) return obj.risks as GuidanceRisk[]
  return Array.isArray(raw) ? (raw as GuidanceRisk[]) : []
}

function parseScenarioRegistry(raw: unknown): PostureScenarioRow[] {
  const obj = asObject(raw)
  if (obj && Array.isArray(obj.scenarios)) return obj.scenarios as PostureScenarioRow[]
  return Array.isArray(raw) ? (raw as PostureScenarioRow[]) : []
}

function parseInteractionGraph(raw: unknown): PostureInteractionGraph | null {
  const obj = asObject(raw)
  if (!obj) return null
  const nodes = Array.isArray(obj.nodes) ? obj.nodes : []
  const edges = Array.isArray(obj.edges) ? obj.edges : []
  return {
    nodes: nodes as PostureInteractionGraph['nodes'],
    edges: edges as PostureInteractionGraph['edges']
  }
}

export interface PosturePanelMappedData {
  view: PostureView | null
  state: PostureStateSnapshot | null
  runStatus: VerificationRunStatus | null
  risks: GuidanceRisk[]
  scenarioRows: PostureScenarioRow[]
  diagnostic: DiagnosticControlView | null
  rootCauses: RootCauseRecordView[]
  fixOutcomes: RtlFixOutcomeView[]
  batchLoop: VerifBatchLoopView | null
  fixInProgress: RtlFixInProgressView | null
}

/** 将主进程聚合返回映射为面板状态（纯函数，便于单测与字段等价校验） */
export function mapPosturePanelData(bundle: PosturePanelData): PosturePanelMappedData {
  const nextState = parsePostureState(bundle.postureJson)
  if (!bundle.view && !nextState && bundle.viewError) throw new Error(bundle.viewError)
  return {
    view: bundle.view,
    state: nextState,
    runStatus: bundle.runStatus,
    risks: parseRiskRegister(bundle.riskJson),
    scenarioRows: parseScenarioRegistry(bundle.scenarioJson),
    diagnostic: normalizeDiagnosticControl(bundle.diagJson),
    rootCauses: normalizeRootCauseRecords(bundle.rcJson),
    fixOutcomes: normalizeRtlFixOutcomes(bundle.fixOutJson),
    batchLoop: normalizeVerifBatchLoop(bundle.batchJson),
    fixInProgress: normalizeRtlFixInProgress(bundle.fixProgJson)
  }
}

export interface VerificationPosturePanelProps {
  projectId: string
  embedded?: boolean
  maximized?: boolean
  isNarrow?: boolean
  host?: PluginHostBridge
  params?: Record<string, unknown>
}

export function VerificationPosturePanel({
  projectId,
  maximized = false,
  isNarrow = false,
  host,
  params
}: VerificationPosturePanelProps): React.JSX.Element {
  const { t, locale } = useTranslation()
  const projects = useAppStore((s) => s.projects)
  const storeProject = projects.find((item) => item.id === projectId)
  const [fallbackProject, setFallbackProject] = useState<ChipProject | null>(null)
  const project = storeProject ?? fallbackProject

  // 核心数据源
  const [view, setView] = useState<PostureView | null>(null)
  const [state, setState] = useState<PostureStateSnapshot | null>(null)
  const [risks, setRisks] = useState<GuidanceRisk[]>([])
  const [scenarioRows, setScenarioRows] = useState<PostureScenarioRow[]>([])
  const [interactionGraph, setInteractionGraph] = useState<PostureInteractionGraph | null>(null)
  const [interactionLoading, setInteractionLoading] = useState(false)
  const [interactionVersion, setInteractionVersion] = useState(0)
  const interactionLoadedVersionRef = useRef(-1)
  const [runStatus, setRunStatus] = useState<VerificationRunStatus | null>(null)
  const [diagnostic, setDiagnostic] = useState<DiagnosticControlView | null>(null)
  const [rootCauses, setRootCauses] = useState<RootCauseRecordView[]>([])
  const [fixOutcomes, setFixOutcomes] = useState<RtlFixOutcomeView[]>([])
  const [batchLoop, setBatchLoop] = useState<VerifBatchLoopView | null>(null)
  const [fixInProgress, setFixInProgress] = useState<RtlFixInProgressView | null>(null)
  const [fixAudits, setFixAudits] = useState<Record<string, RtlFixAuditView | null>>({})

  // 页面 UI 状态
  const [level, setLevel] = useState<PostureLevel>('top')
  const [activeTab, setActiveTab] = useState<PostureMainTab>('plan')
  const [auditOpen, setAuditOpen] = useState(false)
  const [evidenceDrawer, setEvidenceDrawer] = useState<{ title: string; evidence: string[] } | null>(null)
  const [specGapDrawerOpen, setSpecGapDrawerOpen] = useState(false)

  // 残余风险具名豁免审批弹窗状态
  const [approvalBlocker, setApprovalBlocker] = useState<PostureBlocker | null>(null)
  const [approver, setApprover] = useState('')
  const [rationale, setRationale] = useState('')
  const [approvalBusy, setApprovalBusy] = useState(false)
  const [approvalError, setApprovalError] = useState('')

  // 加载与派发状态
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [dispatching, setDispatching] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const reqSeqRef = useRef(0)
  const isPanelActive = usePluginPanelActive()
  const isActiveRef = useRef(isPanelActive)
  isActiveRef.current = isPanelActive
  const staleRef = useRef(false)

  const readJsonSafe = useCallback(async (relPath: string): Promise<unknown | null> => {
    try {
      return await window.moonglass.fs.readJson(projectId, relPath)
    } catch {
      return null
    }
  }, [projectId])

  const applyMapped = useCallback((data: PosturePanelMappedData): void => {
    setView(data.view)
    setState(data.state)
    setRunStatus(data.runStatus)
    setRisks(data.risks)
    setScenarioRows(data.scenarioRows)
    setDiagnostic(data.diagnostic)
    setRootCauses(data.rootCauses)
    setFixOutcomes(data.fixOutcomes)
    setBatchLoop(data.batchLoop)
    setFixInProgress(data.fixInProgress)
    // 态势刷新后使特征交互图缓存失效，待用户处于特征交互子视图时再按需读取
    setInteractionVersion((v) => v + 1)
  }, [])

  const loadAll = useCallback(async (forceRefresh = false): Promise<void> => {
    const seq = ++reqSeqRef.current
    if (typeof window.moonglass.posture.getPanelData === 'function') {
      const bundle = await window.moonglass.posture.getPanelData(projectId, { refresh: forceRefresh })
      if (seq !== reqSeqRef.current) return
      applyMapped(mapPosturePanelData(bundle))
      return
    }

    // 旧宿主未提供聚合接口时的优雅回退：原 10 接口并发读取
    const results = await Promise.allSettled([
      forceRefresh ? window.moonglass.posture.refresh(projectId) : window.moonglass.posture.view(projectId),
      window.moonglass.fs.verificationStatus(projectId),
      readJsonSafe('verification/intelligence/verification-posture.json'),
      readJsonSafe('verification/intelligence/risk-register.json'),
      readJsonSafe('verification/intelligence/scenario-registry.json'),
      readJsonSafe('verification/results/diagnostic-control.json'),
      readJsonSafe('verification/results/root-causes.json'),
      readJsonSafe('verification/results/rtl-fix-outcomes.json'),
      readJsonSafe('verification/results/verif-batch-loop.json'),
      readJsonSafe('verification/results/rtl-fix-in-progress.json')
    ])

    if (seq !== reqSeqRef.current) return

    const [
      viewRes,
      runStatusRes,
      postureJsonRes,
      riskJsonRes,
      scenarioJsonRes,
      diagJsonRes,
      rcJsonRes,
      fixOutJsonRes,
      batchJsonRes,
      fixProgJsonRes
    ] = results

    const nextView = viewRes.status === 'fulfilled' ? viewRes.value : null
    const nextState = postureJsonRes.status === 'fulfilled' ? parsePostureState(postureJsonRes.value) : null

    if (!nextView && !nextState && viewRes.status === 'rejected') {
      throw viewRes.reason
    }

    applyMapped({
      view: nextView,
      state: nextState,
      runStatus: runStatusRes.status === 'fulfilled' ? runStatusRes.value : null,
      risks: riskJsonRes.status === 'fulfilled' ? parseRiskRegister(riskJsonRes.value) : [],
      scenarioRows: scenarioJsonRes.status === 'fulfilled' ? parseScenarioRegistry(scenarioJsonRes.value) : [],
      diagnostic: diagJsonRes.status === 'fulfilled' ? normalizeDiagnosticControl(diagJsonRes.value) : null,
      rootCauses: rcJsonRes.status === 'fulfilled' ? normalizeRootCauseRecords(rcJsonRes.value) : [],
      fixOutcomes: fixOutJsonRes.status === 'fulfilled' ? normalizeRtlFixOutcomes(fixOutJsonRes.value) : [],
      batchLoop: batchJsonRes.status === 'fulfilled' ? normalizeVerifBatchLoop(batchJsonRes.value) : null,
      fixInProgress: fixProgJsonRes.status === 'fulfilled' ? normalizeRtlFixInProgress(fixProgJsonRes.value) : null
    })
  }, [projectId, readJsonSafe, applyMapped])

  // 切换项目时重置特征交互图缓存
  useEffect(() => {
    setInteractionGraph(null)
    interactionLoadedVersionRef.current = -1
  }, [projectId])

  // 按需懒加载特征交互图（大项目可达数 MB，避免拖慢态势总览首屏）
  useEffect(() => {
    if (level !== 'interaction') return
    if (interactionLoadedVersionRef.current === interactionVersion) return
    let active = true
    setInteractionLoading(true)
    void (async () => {
      const raw = (await readJsonSafe('verification/intelligence/feature-interaction-graph.json'))
        ?? (await readJsonSafe('verification/intelligence/interaction-graph.json'))
      if (!active) return
      setInteractionGraph(parseInteractionGraph(raw))
      interactionLoadedVersionRef.current = interactionVersion
      setInteractionLoading(false)
    })()
    return () => { active = false }
  }, [level, interactionVersion, readJsonSafe])

  // 兜底拉取项目信息（直接通过路由进入态势页时 store 可能为空）
  useEffect(() => {
    if (storeProject) return
    let active = true
    void window.moonglass.project.get(projectId).then((item) => {
      if (active) setFallbackProject(item)
    }).catch(() => undefined)
    return () => { active = false }
  }, [projectId, storeProject])

  const singleFlight = useMemo(() => new TrailingSingleFlight((force) => loadAll(force)), [loadAll])
  useEffect(() => () => {
    reqSeqRef.current += 1
    singleFlight.dispose()
  }, [singleFlight])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    singleFlight.runNow(false).catch((reason) => {
      if (active) setError(reason instanceof Error ? reason.message : String(reason))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [singleFlight])

  // 隐藏保活期间事件仅置 stale；恢复激活瞬间立即补拉一次最新态势
  useEffect(() => {
    if (!isPanelActive) return
    if (staleRef.current) {
      staleRef.current = false
      void singleFlight.runNow(false).catch(() => undefined)
    }
  }, [isPanelActive, singleFlight])

  useVerificationChanged(projectId, () => {
    if (!isActiveRef.current) {
      staleRef.current = true
      return
    }
    singleFlight.schedule(500)
  })

  const handleRefresh = async (): Promise<void> => {
    setRefreshing(true)
    setError('')
    try {
      await singleFlight.runNow(true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setRefreshing(false)
    }
  }

  const handleLoadFixAudit = useCallback((rootCauseId: string, auditPath: string): void => {
    if (!auditPath) return
    void readJsonSafe(auditPath).then((raw) => {
      setFixAudits((prev) => ({ ...prev, [rootCauseId]: normalizeRtlFixAudit(raw) }))
    })
  }, [readJsonSafe])

  const runAction = useCallback(async (prompt: string): Promise<void> => {
    if (dispatching) return
    setDispatching(true)
    setError('')
    try {
      if (host) {
        await host.sendChatPrompt(prompt, { projectId })
        if (maximized) host.toggleMaximize()
      } else {
        await window.moonglass.agent.prompt(projectId, prompt)
      }
      setNotice(t('verification.posture.actions.dispatched'))
    } catch (reason) {
      setError(t('verification.posture.actions.dispatchFailed', {
        error: reason instanceof Error ? reason.message : String(reason)
      }))
    } finally {
      setDispatching(false)
    }
  }, [dispatching, host, maximized, projectId, t])

  const clarifySpecGaps = useCallback(async (): Promise<void> => {
    const activeGaps = view?.specGapActive ?? []
    if (!activeGaps.length) return
    const prompt = buildSpecGapClarificationPrompt(activeGaps)
    await runAction(prompt)
  }, [runAction, view?.specGapActive])

  const handleOpenTestcase = useCallback((reference: string): void => {
    const entityUri = fileRefToEntityUri(reference)
    if (host && entityUri) {
      host.openEntityUri(formatEntityUri(entityUri))
      return
    }
    sessionStorage.setItem('moonglass-pending-project-file', JSON.stringify({ projectId, path: reference }))
  }, [host, projectId])

  const handleOpenEvidencePath = useCallback((path: string): void => {
    void window.moonglass.fs.openExternal(projectId, path)
  }, [projectId])

  const submitApproval = async (): Promise<void> => {
    if (!approvalBlocker || !approver.trim() || !rationale.trim() || approvalBusy) return
    setApprovalBusy(true)
    setApprovalError('')
    try {
      const next = await window.moonglass.posture.approveResidualRisk(projectId, {
        riskId: approvalBlocker.id,
        approver: approver.trim(),
        rationale: rationale.trim()
      })
      setView(next)
      setApprovalBlocker(null)
      setApprover('')
      setRationale('')
      void loadAll(false).catch(() => undefined)
    } catch (reason) {
      setApprovalError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setApprovalBusy(false)
    }
  }

  const [revokingRiskId, setRevokingRiskId] = useState<string | null>(null)
  const [revokeApprovalError, setRevokeApprovalError] = useState('')
  const autoAcceptedResiduals = useMemo(
    () => (state?.residualRiskRegister ?? []).filter((risk) => risk.approved && risk.approval?.approverType === 'auto-policy'),
    [state?.residualRiskRegister]
  )

  const revokeAutoAcceptedRisk = async (riskId: string): Promise<void> => {
    if (revokingRiskId) return
    setRevokingRiskId(riskId)
    setRevokeApprovalError('')
    try {
      if (!window.moonglass.posture.revokeApproval) throw new Error('revokeApproval IPC unavailable')
      const next = await window.moonglass.posture.revokeApproval(projectId, riskId)
      setView(next)
      await loadAll(false)
    } catch (reason) {
      setRevokeApprovalError(t('verificationPosture.revokeApprovalFailed', { error: reason instanceof Error ? reason.message : String(reason) }))
    } finally {
      setRevokingRiskId(null)
    }
  }

  // ==================== 2.0 派生视图模型 ====================

  const steps = useMemo(() => deriveVerificationSteps(state), [state])
  const derivedActions = useMemo(() => (state ? deriveVerificationActions(state) : []), [state])
  const openTopRisks = useMemo(() => (state && risks.length > 0 ? deriveTopRisks(state, risks) : []), [state, risks])

  const triageItems = useMemo(
    () => deriveTriageItems({ state, view, scenarioRows, rootCauses, fixOutcomes }),
    [state, view, scenarioRows, rootCauses, fixOutcomes, locale]
  )

  const blindSpotItems = useMemo(
    () => deriveBlindSpotItems({ state, view }),
    [state, view, locale]
  )

  const radar = useMemo(
    () => deriveBlindSpotsRadar({ state, view }),
    [state, view]
  )

  const metrics = useMemo<PostureMetricsSummary>(() => {
    const closureStatus = resolveClosureStatus(state, view)
    const freshness = computeStaleEvidence(state)
    const intents = state?.verificationIntents ?? []
    const totalIntents = intents.length > 0 ? intents.length : (view?.summary.execution.total ?? 0)
    const closedIntents = intents.length > 0
      ? intents.filter((i) => CLOSED_VERIFICATION_STATUSES.has(i.status)).length
      : (view?.summary.execution.closed ?? 0)
    const closurePercent = totalIntents > 0 ? Math.round((closedIntents * 100) / totalIntents) : 0

    const criticalIntents = intents.filter((i) => i.priority >= 80)
    const criticalTotal = criticalIntents.length > 0
      ? criticalIntents.length
      : (state?.criticalOpen?.length ?? 0)
    const criticalClosed = criticalIntents.length > 0
      ? criticalIntents.filter((i) => CLOSED_VERIFICATION_STATUSES.has(i.status)).length
      : 0

    const specCovered = state?.specMapping?.coveredClause ?? view?.summary.spec.covered ?? 0
    const specTotal = state?.specMapping?.clauseTotal ?? view?.summary.spec.total ?? 0

    const defectsCount = triageItems.filter((i) => i.bucket === 'defect').length
    const decisionsCount = triageItems.filter((i) => i.bucket === 'decision').length
    const envIssuesCount = triageItems.filter((i) => i.bucket === 'env').length
    const staleFixCount = triageItems.filter((i) => i.bucket === 'stale').length
    const blockingBlindSpotsCount = blindSpotItems.filter((i) => i.blocking).length
    const holesCount = (view?.quality.coverageHoles.length ?? state?.coverageHoles?.length ?? 0)
    const configUncoveredCount = computeConfigUncoveredCount(state?.configCoverage)

    const mutationScore = radar.mutationScore
    const mutationText = mutationScore !== null ? `${Math.round(mutationScore * 100)}%` : null

    return {
      closureStatus,
      hasStaleEvidence: freshness.hasStaleEvidence,
      stalePassedCount: freshness.stalePassedCount,
      staleConfig: freshness.staleConfig,
      rtlHash: state?.rtlHash ?? view?.audit.rtlHash ?? '',
      closedIntents,
      totalIntents,
      closurePercent,
      criticalClosed,
      criticalTotal,
      specCovered,
      specTotal,
      defectsCount,
      decisionsCount,
      envIssuesCount,
      staleFixCount,
      blockingBlindSpotsCount,
      totalBlindSpotsCount: blindSpotItems.length,
      holesCount,
      configUncoveredCount,
      mutationText
    }
  }, [state, view, triageItems, blindSpotItems, radar.mutationScore])

  // 顶栏一句话态势头条
  const headline = useMemo(() => {
    if (metrics.closureStatus === 'READY') return t('verification.posture.headlines.ready')
    if (metrics.closureStatus === 'CONDITIONALLY_READY') {
      return t('verification.posture.headlines.conditional', { count: Math.max(1, metrics.decisionsCount) })
    }
    if (metrics.defectsCount > 0) {
      return t('verification.posture.headlines.withDefects', {
        defects: metrics.defectsCount,
        decisions: metrics.decisionsCount
      })
    }
    if (metrics.decisionsCount > 0) {
      return t('verification.posture.headlines.withDecisions', { decisions: metrics.decisionsCount })
    }
    if (metrics.blockingBlindSpotsCount > 0) {
      return t('verification.posture.headlines.withBlindSpots', { blindSpots: metrics.blockingBlindSpotsCount })
    }
    return t('verification.posture.headlines.inProgress', {
      closed: metrics.closedIntents,
      total: metrics.totalIntents,
      percent: metrics.closurePercent
    })
  }, [metrics, t])

  // 顶栏唯一主行动（优先派生主行动，次选后端 signoff primaryAction）
  const primaryActionLabel = derivedActions[0]?.title
    ?? view?.summary.signoff.primaryAction.label
    ?? t('verification.posture.actions.primaryFallback')

  const handlePrimaryAction = (): void => {
    const topAction = derivedActions[0]
    if (topAction) {
      void runAction(topAction.prompt)
      return
    }
    const signoffAction = view?.summary.signoff.primaryAction
    if (signoffAction?.kind === 'export-signoff') {
      void window.moonglass.fs.openExternal(projectId, 'verification/intelligence/verification-signoff-package.md')
      return
    }
    if (metrics.defectsCount > 0 || metrics.decisionsCount > 0) {
      setActiveTab('issues')
    } else if (metrics.blockingBlindSpotsCount > 0) {
      setActiveTab('blindSpots')
    } else {
      setActiveTab('plan')
    }
  }

  const [highlightedEntityId, setHighlightedEntityId] = useState<string | null>(null)
  const [deepLinkLabel, setDeepLinkLabel] = useState<string | null>(null)
  const handledParamRef = useRef('')

  useEffect(() => {
    if (!params) return
    const entityParam = typeof params.entityUri === 'string' ? parseEntityUri(params.entityUri) : null
    const blockerId = typeof params.blockerId === 'string' && params.blockerId
      ? params.blockerId
      : entityParam?.kind === 'verif-blocker' ? entityParam.path : undefined
    const caseId = typeof params.caseId === 'string' && params.caseId
      ? params.caseId
      : entityParam?.kind === 'verif-case' ? entityParam.path : undefined
    const tabParam = typeof params.tab === 'string' && ['plan', 'issues', 'blindSpots'].includes(params.tab)
      ? params.tab as PostureMainTab
      : undefined
    const signature = `${blockerId ?? ''}|${caseId ?? ''}|${tabParam ?? ''}|${String(params.revealNonce ?? 0)}`
    if (handledParamRef.current === signature) return
    handledParamRef.current = signature

    if (tabParam) {
      setLevel('top')
      setActiveTab(tabParam)
    }
    const targetId = blockerId ?? caseId
    if (!targetId) return

    const issue = triageItems.find((item) => item.id === targetId || item.approvableBlocker?.id === targetId)
    if (issue) {
      setLevel('top')
      setActiveTab('issues')
      setHighlightedEntityId(issue.id)
      setDeepLinkLabel(issue.title)
      window.setTimeout(() => {
        document.getElementById(`verif-item-${issue.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 120)
      return
    }
    const blindSpot = blindSpotItems.find((item) => item.id === targetId)
    if (blindSpot) {
      setLevel('top')
      setActiveTab('blindSpots')
      setHighlightedEntityId(blindSpot.id)
      setDeepLinkLabel(blindSpot.title)
      window.setTimeout(() => {
        document.getElementById(`verif-item-${blindSpot.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 120)
      return
    }
    const scenario = scenarioRows.find((row) => row.id === targetId)
    if (scenario) {
      setLevel('top')
      setActiveTab('plan')
      setDeepLinkLabel(scenario.title || scenario.id)
      return
    }
    if (view?.blockers.some((blocker) => blocker.id === targetId)) {
      setAuditOpen(true)
      setDeepLinkLabel(targetId)
    }
  }, [params?.entityUri, params?.blockerId, params?.caseId, params?.tab, params?.revealNonce, triageItems, blindSpotItems, scenarioRows, view])

  const handleAskAiIssue = useCallback((item: TriageIssueItem): void => {
    askAiWithContext(host, {
      kind: 'verif-blocker',
      label: item.title,
      entityUri: formatEntityUri({ kind: 'verif-blocker', path: item.approvableBlocker?.id ?? item.id }),
      snippet: item.summary,
      metadata: { itemId: item.id, bucket: item.bucket, ...(item.location ? { location: item.location } : {}) }
    })
  }, [host])

  const handleAskAiBlindSpot = useCallback((item: BlindSpotItem): void => {
    const kind = item.approvableBlocker ? 'verif-blocker' : 'verif-case'
    askAiWithContext(host, {
      kind,
      label: item.title,
      entityUri: formatEntityUri({ kind, path: item.approvableBlocker?.id ?? item.id }),
      snippet: item.detail,
      metadata: { itemId: item.id, group: item.group, blocking: item.blocking }
    })
  }, [host])

  if (loading) {
    return <p className="p-5 text-sm text-muted">{t('common.loading')}</p>
  }

  return (
    <div className={`h-full overflow-y-auto bg-canvas ${isNarrow ? 'p-2.5' : 'p-4'}`} data-embedded={projectId}>
      {/* 顶部层级切换条 */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {project?.name ? (
          <span className="min-w-0 truncate text-xs font-semibold text-fg-secondary">{project.name}</span>
        ) : <span />}

        <div className="inline-flex rounded-lg border border-line bg-surface p-0.5 text-xs">
          {(['top', 'module', 'interaction'] as PostureLevel[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setLevel(item)}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                level === item
                  ? 'bg-accent text-white'
                  : 'text-fg-secondary hover:bg-surface-muted'
              }`}
            >
              {t(`verification.posture.levels.${item}`)}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
          <span>{notice}</span>
          {maximized && host && (
            <button
              type="button"
              onClick={() => host.toggleMaximize()}
              className="font-semibold text-emerald-900 underline"
            >
              {t('workbenchShell.canvas.restore')}
            </button>
          )}
        </div>
      )}

      {deepLinkLabel && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-xs text-accent">
          <span className="min-w-0 flex-1 truncate font-medium">{deepLinkLabel}</span>
          <button
            type="button"
            onClick={() => askAiWithContext(host, {
              kind: 'verif-blocker',
              label: deepLinkLabel,
              entityUri: formatEntityUri({ kind: 'verif-blocker', path: highlightedEntityId ?? deepLinkLabel }),
              snippet: deepLinkLabel
            })}
            className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-1 text-[11px] font-medium text-accent hover:bg-hover"
          >
            <Sparkles size={11} />
            {t('stage4.askAi.analyze')}
          </button>
          <button type="button" onClick={() => { setDeepLinkLabel(null); setHighlightedEntityId(null) }} className="text-muted hover:text-fg">✕</button>
        </div>
      )}

      {/* 无态势数据空态 */}
      {!state && !view ? (
        <section className="mx-auto mt-10 max-w-lg rounded-xl border border-line bg-surface p-6 text-center shadow-sm">
          <h2 className="text-base font-bold text-fg">{t('verification.posture.empty.title')}</h2>
          <p className="mt-2 text-xs leading-5 text-muted">{t('verification.posture.empty.detail')}</p>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            {t('verification.posture.empty.refreshAction')}
          </button>
        </section>
      ) : level === 'module' ? (
        <ModuleStrategyView state={state} />
      ) : level === 'interaction' ? (
        <InteractionGraphView graph={interactionGraph} loading={interactionLoading} />
      ) : (
        <>
          {/* 1 顶栏：30 秒态势总览 */}
          <PostureTopBar
            metrics={metrics}
            headline={headline}
            primaryActionLabel={primaryActionLabel}
            activeTab={activeTab}
            refreshing={refreshing}
            dispatching={dispatching}
            onTabChange={setActiveTab}
            onPrimaryAction={handlePrimaryAction}
            onOpenAudit={() => setAuditOpen(true)}
            onRefresh={() => void handleRefresh()}
            onExport={() => void window.moonglass.fs.openExternal(projectId, 'verification/intelligence/verification-signoff-package.md')}
          />
          {view && view.summary.spec.deferredToSynth > 0 && (
            <div className="rounded-md border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs text-purple-700">
              {t('verificationPosture.deferredToSynthSummary', { count: view.summary.spec.deferredToSynth })}
            </div>
          )}
          {autoAcceptedResiduals.length > 0 && (
            <section className="rounded-md border border-emerald-200 bg-emerald-50/60 px-3 py-2">
              <div className="text-xs font-medium text-emerald-800">
                {t('verificationPosture.autoAcceptedSectionTitle', { count: autoAcceptedResiduals.length })}
              </div>
              <ul className="mt-1.5 space-y-1">
                {autoAcceptedResiduals.map((risk) => (
                  <li key={risk.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-surface px-2 py-1 text-xs">
                    <span className="min-w-0 flex-1 text-fg">
                      {risk.title}
                      <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">{t('verificationPosture.autoAcceptedBadge')}</span>
                    </span>
                    <button
                      type="button"
                      disabled={revokingRiskId === risk.id}
                      onClick={() => void revokeAutoAcceptedRisk(risk.id)}
                      className="shrink-0 rounded border border-line px-2 py-0.5 text-[11px] text-fg-secondary hover:bg-hover disabled:opacity-50"
                    >
                      {t('verificationPosture.revokeApprovalAction')}
                    </button>
                  </li>
                ))}
              </ul>
              {revokeApprovalError && <p className="mt-1 text-[11px] text-danger">{revokeApprovalError}</p>}
            </section>
          )}

          {/* 3 主视图 */}
          {activeTab === 'plan' && (
            <PlanProgressView
              projectId={projectId}
              phase={project?.currentPhase ?? 'VERIF'}
              state={state}
              view={view}
              steps={steps}
              scenarioRows={scenarioRows}
              runStatus={runStatus}
              openTopRisks={openTopRisks}
              actions={derivedActions}
              diagnostic={diagnostic}
              batchLoop={batchLoop}
              fixOutcomes={fixOutcomes}
              fixInProgress={fixInProgress}
              rootCauses={rootCauses}
              fixAudits={fixAudits}
              onLoadFixAudit={handleLoadFixAudit}
              onHandOff={(prompt) => void runAction(prompt)}
              onOpenEvidence={(title, evidence) => setEvidenceDrawer({ title, evidence })}
              onOpenSpecGaps={() => setSpecGapDrawerOpen(true)}
              onClarifySpecGaps={() => void clarifySpecGaps()}
              onApproveWaiver={setApprovalBlocker}
              onJumpIssues={() => setActiveTab('issues')}
              onOpenTestcase={handleOpenTestcase}
            />
          )}

          {activeTab === 'issues' && (
            <IssuesTriageView
              items={triageItems}
              diagnostic={diagnostic}
              utEscalations={state?.utEscalations}
              rootCauses={rootCauses}
              fixOutcomes={fixOutcomes}
              onHandOff={(prompt) => void runAction(prompt)}
              onOpenEvidence={(title, evidence) => setEvidenceDrawer({ title, evidence })}
              onOpenEvidencePath={handleOpenEvidencePath}
              onOpenSpecGaps={() => setSpecGapDrawerOpen(true)}
              onApproveWaiver={setApprovalBlocker}
              highlightedId={highlightedEntityId}
              onAskAi={handleAskAiIssue}
            />
          )}

          {activeTab === 'blindSpots' && (
            <BlindSpotsView
              projectId={projectId}
              state={state}
              view={view}
              radar={radar}
              items={blindSpotItems}
              onHandOff={(prompt) => void runAction(prompt)}
              onOpenEvidence={(title, evidence) => setEvidenceDrawer({ title, evidence })}
              onApproveWaiver={setApprovalBlocker}
              highlightedId={highlightedEntityId}
              onAskAi={handleAskAiBlindSpot}
            />
          )}
        </>
      )}

      {/* 1 审计抽屉 */}
      <AuditDrawer
        open={auditOpen}
        state={state}
        view={view}
        risks={risks}
        onClose={() => setAuditOpen(false)}
        onOpenEvidence={(title, evidence) => setEvidenceDrawer({ title, evidence })}
      />

      {/* 原始证据侧抽屉 */}
      {evidenceDrawer && (
        <EvidenceDrawer
          projectId={projectId}
          title={evidenceDrawer.title}
          evidence={evidenceDrawer.evidence}
          onClose={() => setEvidenceDrawer(null)}
        />
      )}

      {/* 规格缺口明细侧抽屉 */}
      {specGapDrawerOpen && view && (
        <SpecGapDrawer
          projectId={projectId}
          gaps={view.specGapActive}
          onClose={() => setSpecGapDrawerOpen(false)}
        />
      )}

      {/* 残余风险具名豁免审批弹窗 */}
      {approvalBlocker && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t('verificationPosture.approvalTitle')}
            className="w-full max-w-lg rounded-xl border border-line bg-surface p-4 shadow-xl"
          >
            <h2 className="text-sm font-semibold text-fg">
              {t('verificationPosture.approvalTitle')} · {approvalBlocker.title}
            </h2>
            <label className="mt-4 block text-xs font-medium text-fg-secondary">
              {t('verificationPosture.approver')}
            </label>
            <input
              value={approver}
              onChange={(event) => setApprover(event.target.value)}
              placeholder={t('verificationPosture.approverPlaceholder')}
              className="mt-1 w-full rounded border border-line bg-surface px-3 py-2 text-sm text-fg"
            />
            <label className="mt-3 block text-xs font-medium text-fg-secondary">
              {t('verificationPosture.rationale')}
            </label>
            <textarea
              value={rationale}
              onChange={(event) => setRationale(event.target.value)}
              placeholder={t('verificationPosture.rationalePlaceholder')}
              rows={5}
              className="mt-1 w-full rounded border border-line bg-surface px-3 py-2 text-sm leading-5 text-fg"
            />
            {approvalError && <p className="mt-2 text-xs text-red-600">{approvalError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApprovalBlocker(null)}
                className="rounded border border-line px-3 py-1.5 text-xs text-fg-secondary hover:bg-surface-muted"
              >
                {t('verificationPosture.close')}
              </button>
              <button
                type="button"
                disabled={approvalBusy || !approver.trim() || !rationale.trim()}
                onClick={() => void submitApproval()}
                className="rounded bg-amber-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
              >
                {t('verificationPosture.submitApproval')}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
