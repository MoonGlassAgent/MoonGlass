import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from '@tanstack/react-router'
import { PHASE_LABELS, PHASE_ORDER, type ArtifactDriftEntry, type ChipProject, type GateCheckResult, type ImageAttachment, type Phase, type VerifRunLoopStartOptions } from '@shared/types'
import { LEGACY_WORKFLOW_PACK_ID, createBuiltinWorkflowPacks, nextPhaseInPack } from '@shared/workflow-pack'
import type { ChangeTransaction } from '@shared/change-transaction'
import { type GatePanelData } from '../../components/PhaseBoard'
import { normalizeDecisionLedger, normalizeRootCauseRecords, normalizeRtlFixAudit, normalizeRtlFixInProgress, normalizeRtlFixOutcomes, normalizeRunLoopLedger, normalizeUtSessions, normalizeVerifBatchLoop } from '../../components/verif-run'
import { useChatStore } from '../../store/chatStore'
import { useManagedStore } from '../../store/managedStore'
import { consumePendingNotificationTarget, NOTIFICATION_NAVIGATE_EVENT } from '../../store/notificationNavigation'
import { toast } from '../../store/toastStore'
import type { NotificationTarget } from '@shared/notification'
import { useTranslation, phaseLabel, gateCheckName } from '../../i18n'
import { useVerificationChanged } from '../../hooks/useVerificationChanged'

import { artifactDriftAckKey, buildChangeResponsePrompt, parseFileLocation, shouldOpenExternally } from './workspace-utils.ts'
import { useConfirmDialog } from '../ui'
import { RUN_LOOP_ACTIVE_STATES, type MainTab, type ManagedStep, type OpenFile, type VerifRunData } from './workspace-types.ts'
export function useProjectWorkflow(explicitProjectId?: string | null) {
  const routeParams = useParams({ strict: false }) as { projectId?: string }
  const projectId = explicitProjectId !== undefined ? (explicitProjectId ?? '') : (routeParams.projectId ?? '')
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const [project, setProject] = useState<ChipProject | null>(null)
  const [projectLoaded, setProjectLoaded] = useState(false)
  const [gate, setGate] = useState<GatePanelData | null>(null)
  const [designReviewStarting, setDesignReviewStarting] = useState(false)
  const [designReviewAccepting, setDesignReviewAccepting] = useState(false)

  // 分栏布局状态（px）
  const [sidebarW, setSidebarW] = useState(200)

  const [mainTab, setMainTab] = useState<MainTab>('chat')
  // 「验证运行」只在 VERIF 阶段存在：非该阶段隐藏页签，并把选中回退到对话，
  // 避免在其它阶段停留在一个空的验证运行面板上（阶段切换不清空 openFiles 等其它页签）。
  const showVerifRun = project?.currentPhase === 'VERIF'
  const visibleMainTab = mainTab === 'verifrun' && !showVerifRun ? 'chat' : mainTab
  useEffect(() => {
    if (project && !showVerifRun) setMainTab((tab) => (tab === 'verifrun' ? 'chat' : tab))
  }, [project, showVerifRun])
  const [openFiles, setOpenFiles] = useState<OpenFile[]>([])
  const [treeTick, setTreeTick] = useState(0)
  const [managedDialogOpen, setManagedDialogOpen] = useState(false)
  const [managedEndPhase, setManagedEndPhase] = useState<Phase>('SYNTH')
  const [managedRunning, setManagedRunning] = useState(false)
  const [managedSteps, setManagedSteps] = useState<ManagedStep[]>([])
  const [managedReportPath, setManagedReportPath] = useState('')
  useEffect(() => {
    if (!projectId) {
      setManagedRunning(false)
      setManagedSteps([])
      setManagedReportPath('')
      return
    }
    const apply = (snapshot: import('@shared/managed-run').ManagedRunSnapshot): void => {
      setManagedRunning(snapshot.running)
      setManagedSteps(snapshot.steps)
      setManagedReportPath(snapshot.reportPath ?? '')
    }
    void window.moonglass.managedRun.status(projectId).then((snapshot) => { if (snapshot) apply(snapshot) })
    return window.moonglass.managedRun.onEvent((payload) => {
      if (payload.snapshot.projectId === projectId) apply(payload.snapshot)
    })
  }, [projectId])
  const openingFilesRef = useRef(new Set<string>())
  const [changeDialogOpen, setChangeDialogOpen] = useState(false)
  const [changeType, setChangeType] = useState<'requirement' | 'specification' | 'bug'>('bug')
  const [changeSourcePhase, setChangeSourcePhase] = useState<Phase>('RTL')
  const [changeDescription, setChangeDescription] = useState('')
  const [changeTransaction, setChangeTransaction] = useState<ChangeTransaction | null>(null)
  const [changeActionBusy, setChangeActionBusy] = useState(false)
  useEffect(() => {
    if (!projectId) {
      setChangeTransaction(null)
      return
    }
    void window.moonglass.changeTransaction.get(projectId).then(setChangeTransaction).catch(() => setChangeTransaction(null))
    return window.moonglass.changeTransaction.onEvent((payload) => {
      if (payload.projectId === projectId) setChangeTransaction(payload.transaction)
    })
  }, [projectId])
  // 阶段产物漂移对账：项目加载后检查一次，漂移未确认过才弹模态
  const driftCheckedRef = useRef('')
  const [artifactDrift, setArtifactDrift] = useState<ArtifactDriftEntry[]>([])
  const [driftDialogOpen, setDriftDialogOpen] = useState(false)
  const [driftResetDownstream, setDriftResetDownstream] = useState(true)
  const [driftPurging, setDriftPurging] = useState(false)
  const [driftProgress, setDriftProgress] = useState({ index: 0, total: 0 })
  const [wordWrap, setWordWrap] = useState(() => localStorage.getItem('moonglass:viewer-word-wrap') === 'true')
  const [findRequestKey, setFindRequestKey] = useState(0)
  const [viewerFontSize, setViewerFontSize] = useState(() => Number(localStorage.getItem('moonglass:viewer-font-size')) || 13)
  const [markdownPreview, setMarkdownPreview] = useState(true)
  // 验证运行数据（方案 C）：四份落盘 JSON 归一化视图，驱动修复窗口横幅
  const [verifRunData, setVerifRunData] = useState<VerifRunData | null>(null)
  const [verificationRevision, setVerificationRevision] = useState(0)
  const agentStreaming = useChatStore((s) => s.streaming)
  // 切走后仍在后台执行的阶段（阶段栏据此显示运行标记）
  const backgroundRunningPhases = useChatStore((s) => s.sessionInfo?.backgroundRunningPhases)
  const sendAndWait = useChatStore((s) => s.sendAndWait)
  const ensureAgent = useChatStore((s) => s.ensure)
  const clearAfterPhasePurge = useChatStore((s) => s.clearAfterPhasePurge)
  const sendAgentPrompt = useCallback(
    (text: string, images?: ImageAttachment[]) => sendAndWait(text, images, projectId),
    [sendAndWait, projectId]
  )
  const clearAgentAfterPhasePurge = useCallback(
    () => clearAfterPhasePurge(projectId),
    [clearAfterPhasePurge, projectId]
  )

  const reload = useCallback(async () => {
    if (!projectId) {
      setProject(null)
      setProjectLoaded(true)
      return
    }
    try {
      const next = await window.moonglass.project.get(projectId)
      setProject((current) => JSON.stringify(current) === JSON.stringify(next) ? current : next)
    } finally {
      setProjectLoaded(true)
    }
  }, [projectId])

  // 发起模块 UT（MODULE-UT-UI-HANDOFF §1）：契约 agent:start-module-ut 已落地，错误直接透传卡片红条
  const handleStartModuleUt = useCallback(async (moduleName: string): Promise<void> => {
    await window.moonglass.agent.startModuleUt(projectId, moduleName)
  }, [projectId])

  // 验证运行页签数据加载：六份 JSON 各自独立读取（单份损坏/缺失不影响其余），归一化后一次性回填
  // 防重入：进行中的加载不重复进入，期间到达的变更推送合并为一次尾随重载（与 VerifStatusBar 同模式）
  const verifRunLoadingRef = useRef(false)
  const verifRunPendingRef = useRef(false)
  // 非 VERIF 阶段只需轻量循环账本维持徽章与决策卡实时，不预取 rtl-fix-outcomes/root-causes 及 N 份审计 JSON
  const needVerifRunDetail = project?.currentPhase === 'VERIF' || mainTab === 'verifrun'
  const loadVerifRun = useCallback(async () => {
    if (!projectId) { setVerifRunData(null); return }
    if (verifRunLoadingRef.current) { verifRunPendingRef.current = true; return }
    verifRunLoadingRef.current = true
    try {
      const readResult = async (relPath: string): Promise<unknown> => {
        try { return await window.moonglass.fs.readJson(projectId, relPath) } catch { return null }
      }
      if (!needVerifRunDetail) {
        const [batchLoopRaw, inProgressRaw, runLoopRaw, decisionsRaw, utSessionsRaw] = await Promise.all([
          readResult('verification/results/verif-batch-loop.json'),
          readResult('verification/results/rtl-fix-in-progress.json'),
          readResult('verification/results/run-loop.json'),
          readResult('verification/results/decision-ledger.json'),
          readResult('verification/results/ut-sessions.json')
        ])
        setVerifRunData((prev) => ({
          batchLoop: normalizeVerifBatchLoop(batchLoopRaw),
          fixOutcomes: prev?.fixOutcomes ?? [],
          fixInProgress: normalizeRtlFixInProgress(inProgressRaw),
          rootCauses: prev?.rootCauses ?? [],
          runLoop: normalizeRunLoopLedger(runLoopRaw),
          decisions: normalizeDecisionLedger(decisionsRaw),
          ut: normalizeUtSessions(utSessionsRaw),
          fixAudits: prev?.fixAudits ?? {}
        }))
        return
      }
      const [batchLoopRaw, outcomesRaw, inProgressRaw, rootCausesRaw, runLoopRaw, decisionsRaw, utSessionsRaw] = await Promise.all([
        readResult('verification/results/verif-batch-loop.json'),
        readResult('verification/results/rtl-fix-outcomes.json'),
        readResult('verification/results/rtl-fix-in-progress.json'),
        readResult('verification/results/root-causes.json'),
        readResult('verification/results/run-loop.json'),
        readResult('verification/results/decision-ledger.json'),
        readResult('verification/results/ut-sessions.json')
      ])
      const fixOutcomes = normalizeRtlFixOutcomes(outcomesRaw)
      const fixAudits = Object.fromEntries(await Promise.all(fixOutcomes.map(async (outcome) => [
        outcome.rootCauseId,
        normalizeRtlFixAudit(await readResult(outcome.auditPath))
      ])))
      setVerifRunData({
        batchLoop: normalizeVerifBatchLoop(batchLoopRaw),
        fixOutcomes,
        fixInProgress: normalizeRtlFixInProgress(inProgressRaw),
        rootCauses: normalizeRootCauseRecords(rootCausesRaw),
        runLoop: normalizeRunLoopLedger(runLoopRaw),
        decisions: normalizeDecisionLedger(decisionsRaw),
        ut: normalizeUtSessions(utSessionsRaw),
        fixAudits
      })
    } finally {
      verifRunLoadingRef.current = false
      if (verifRunPendingRef.current) { verifRunPendingRef.current = false; void loadVerifRun() }
    }
  }, [projectId, needVerifRunDetail])
  useEffect(() => { void loadVerifRun() }, [loadVerifRun])
  // verification/ 产物与证据 JSON 变化时自动重载（主进程已去抖 + 仅 .json；卸载自动退订）
  useVerificationChanged(projectId, useCallback(() => {
    setVerificationRevision((revision) => revision + 1)
    void loadVerifRun()
  }, [loadVerifRun]))

  useEffect(() => {
    setProjectLoaded(false)
    setGate(null)
    setOpenFiles([])
    setMainTab('chat')
    void reload()
  }, [reload])
  // 响应点击系统桌面通知或应用内通知弹窗的跳转：切到目标页签与目标会话
  useEffect(() => {
    if (!projectId) return
    const applyTarget = (target: NotificationTarget | null): void => {
      if (!target || target.projectId !== projectId) return
      if (target.tab === 'verifrun') setMainTab('verifrun')
      else if (target.tab === 'chat') setMainTab('chat')
      if (target.sessionName) {
        const targetSession = target.sessionName
        void ensureAgent(projectId).then(() => {
          const state = useChatStore.getState()
          if (state.projectId !== projectId) return undefined
          const current = state.sessionInfo?.sessionName
          if (current !== targetSession) {
            return state.switchSession(targetSession, projectId)
          }
          return undefined
        }).catch(() => undefined)
      }
    }
    applyTarget(consumePendingNotificationTarget(projectId))
    const handler = (event: Event): void => {
      const detail = (event as CustomEvent<NotificationTarget>).detail
      if (detail?.projectId === projectId) {
        consumePendingNotificationTarget(projectId)
        applyTarget(detail)
      }
    }
    window.addEventListener(NOTIFICATION_NAVIGATE_EVENT, handler)
    return () => window.removeEventListener(NOTIFICATION_NAVIGATE_EVENT, handler)
  }, [projectId, ensureAgent])
  // 阶段产物漂移对账（每项目每次进入工作区只查一次）：
  // 库记录显示已完成、但产物目录已被手动删除时弹模态，提供"从 0 开始"清零入口。
  useEffect(() => {
    if (!project || driftCheckedRef.current === projectId) return
    driftCheckedRef.current = projectId
    void (async () => {
      try {
        const entries = await window.moonglass.project.reconcileArtifacts(projectId)
        if (entries.length === 0) return
        const completedAtOf = (phase: Phase): string => project.phases[phase].completedAt ?? ''
        const unacked = entries.filter((entry) => !localStorage.getItem(artifactDriftAckKey(projectId, entry.phase, completedAtOf(entry.phase))))
        if (unacked.length > 0) {
          setArtifactDrift(unacked)
          setDriftResetDownstream(true)
          setDriftDialogOpen(true)
        }
      } catch {
        // 对账失败不阻断工作区使用
      }
    })()
  }, [project, projectId])
  const previousAgentStreamingRef = useRef(agentStreaming)
  useEffect(() => {
    const wasStreaming = previousAgentStreamingRef.current
    previousAgentStreamingRef.current = agentStreaming
    if (wasStreaming && !agentStreaming) {
      setTreeTick((t) => t + 1)
      void reload()
    }
  }, [agentStreaming, reload])
  useEffect(() => window.moonglass.project.onChanged((payload) => {
    if (payload.projectId === projectId) void reload()
  }), [projectId, reload])

  const refreshOpenFile = useCallback(async (relPath: string): Promise<void> => {
    const result = await window.moonglass.fs.readFile(projectId, relPath)
    if (!result) return
    setOpenFiles((files) => {
      let changed = false
      const next = files.map((file) => {
        if (file.path !== relPath || (file.content === result.content && file.truncated === result.truncated)) return file
        changed = true
        return { ...file, content: result.content, truncated: result.truncated }
      })
      return changed ? next : files
    })
  }, [projectId])

  const openFile = async (reference: string): Promise<void> => {
    const location = parseFileLocation(reference)
    const workspace = project?.workspacePath?.replace(/\\/g, '/').replace(/\/$/, '')
    const relPath = workspace && location.path.toLowerCase().startsWith(`${workspace.toLowerCase()}/`)
      ? location.path.slice(workspace.length + 1)
      : location.path
    if (location.line && /\.md$/i.test(relPath)) setMarkdownPreview(false)
    if (/\.(vcd|fst)$/i.test(relPath)) {
      try {
        const result = await window.moonglass.eda.openWaveform(projectId, relPath)
        const text = result.ok
          ? t('workspace.log.waveformOpened', { path: relPath })
          : t('workspace.log.waveformOpenFailed', { error: result.error ?? relPath })
        appendLog(text)
        if (result.ok) toast.success(text)
        else toast.error(text)
      } catch (error) {
        const text = t('workspace.log.waveformOpenFailed', { error: error instanceof Error ? error.message : String(error) })
        appendLog(text)
        toast.error(text)
      }
      return
    }
    if (shouldOpenExternally(relPath)) {
      const opened = await window.moonglass.fs.openExternal(projectId, relPath)
      if (!opened) appendLog(t('workspace.log.cannotOpenExternal', { path: relPath }))
      else { appendLog(t('workspace.log.openedExternal', { path: relPath })); return }
    }
    if (!openFiles.some((f) => f.path === relPath)) {
      if (openingFilesRef.current.has(relPath)) return
      openingFilesRef.current.add(relPath)
      try {
        const result = await window.moonglass.fs.readFile(projectId, relPath)
        setOpenFiles((files) => files.some((file) => file.path === relPath) ? files : [
          ...files,
          result
            ? { path: relPath, content: result.content, truncated: result.truncated, line: location.line, column: location.column, revealKey: Date.now() }
            : { path: relPath, content: t('workspace.viewer.unreadable'), truncated: false, line: location.line, column: location.column, revealKey: Date.now() }
        ])
      } catch (error) {
        const text = t('workspace.log.fileOpenFailed', { path: relPath, error: error instanceof Error ? error.message : String(error) })
        appendLog(text)
        toast.error(text)
        return
      } finally {
        openingFilesRef.current.delete(relPath)
      }
    } else if (location.line) {
      setOpenFiles((files) => files.map((file) => file.path === relPath
        ? { ...file, line: location.line, column: location.column, revealKey: Date.now() }
        : file))
    }
    setMainTab(relPath)
  }

  useEffect(() => {
    const key = 'moonglass-pending-project-file'
    const pending = sessionStorage.getItem(key)
    if (!pending) return
    try {
      const request = JSON.parse(pending) as { projectId?: string; path?: string }
      if (request.projectId !== projectId || !request.path) return
      sessionStorage.removeItem(key)
      void openFile(request.path)
    } catch {
      sessionStorage.removeItem(key)
    }
  }, [projectId])

  useEffect(() => {
    localStorage.setItem('moonglass:viewer-word-wrap', String(wordWrap))
  }, [wordWrap])
  const requestFileFind = useCallback((): void => {
    if (mainTab === 'chat') return
    if (/\.md$/i.test(mainTab) && markdownPreview) {
      setMarkdownPreview(false)
      window.setTimeout(() => setFindRequestKey((key) => key + 1), 0)
      return
    }
    setFindRequestKey((key) => key + 1)
  }, [mainTab, markdownPreview])
  useEffect(() => {
    const listener = (event: KeyboardEvent): void => {
      if (mainTab === 'chat' || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'f') return
      event.preventDefault()
      event.stopPropagation()
      requestFileFind()
    }
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [mainTab, requestFileFind])
  useEffect(() => {
    localStorage.setItem('moonglass:viewer-font-size', String(viewerFontSize))
  }, [viewerFontSize])
  useEffect(() => {
    if (mainTab === 'chat' || mainTab === 'verifrun') return
    const timer = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') void refreshOpenFile(mainTab)
    }, 2000)
    return () => window.clearInterval(timer)
  }, [mainTab, refreshOpenFile])
  useEffect(() => {
    const listener = (event: Event): void => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path
      if (path) void openFile(path)
    }
    window.addEventListener('moonglass-open-project-file', listener)
    return () => window.removeEventListener('moonglass-open-project-file', listener)
  }, [projectId])

  const closeFile = (relPath: string): void => {
    setOpenFiles((files) => files.filter((f) => f.path !== relPath))
    if (mainTab === relPath) setMainTab('chat')
  }

  const handleAdvance = async (to: Phase): Promise<void> => {
    try {
      const result = await window.moonglass.phase.advance(projectId, to, { blockOnIssues: true })
      if (!result) return
      setProject(result.project)
      setGate(result.gate)
      if (result.gate.blocked) {
        // 手动推进：任何未通过项都须用户明确接受，才允许带遗留问题进入下一阶段
        const failed = result.gate.results.filter((r) => !r.passed)
        const confirmed = await confirm(t('workspace.confirm.gateBlocked', { count: failed.length, phase: to }))
        if (!confirmed) return
        appendLog(t('workspace.log.forceAdvanced', { phase: to }))
        const forced = await window.moonglass.phase.advance(projectId, to, { force: true })
        if (!forced) return
        setProject(forced.project)
        setGate(forced.gate)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      appendLog(t('workspace.log.advanceFailed', { error: message }))
      toast.error(t('workspace.log.advanceFailed', { error: message }))
    }
  }

  const handleRollback = async (to: Phase): Promise<void> => {
    if (!await confirm(t('workspace.confirm.rollback', { phase: to }))) return
    setProject(await window.moonglass.phase.rollback(projectId, to))
    setGate(null)
  }

  /** 仅重新运行门禁检查，不推进阶段（按项目工作流包解析下一目标阶段） */
  const handleRecheck = async (): Promise<void> => {
    if (!project) return
    const pack = createBuiltinWorkflowPacks().find((item) => item.id === (project.workflowPackId ?? LEGACY_WORKFLOW_PACK_ID))
    const nextPhase = nextPhaseInPack(project.currentPhase, pack)
    if (!nextPhase) return
    appendLog(t('workspace.log.rechecking'))
    try {
      const results = await window.moonglass.phase.gateCheck(projectId, nextPhase)
      if (results) {
        const blocked = results.some((r) => r.severity === 'error' && !r.passed)
        setGate({ blocked, results })
        appendLog(blocked ? t('workspace.log.gateFailed') : t('workspace.log.gateCheckDone'))
      }
    } catch (err) {
      appendLog(t('workspace.log.gateCheckFailed', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const appendLog = (msg: string): void => {
    console.debug(`[workspace] ${msg}`)
  }

  const handleEnterPhase = async (to: Phase): Promise<void> => {
    if (!project || project.currentPhase === to) return
    // 切换阶段不再中断正在运行的 Agent（转后台续跑）；托管中仍需确认，
    // 因为托管流程依赖阶段推进顺序，手动切换会打乱编排
    if (managedRunning) {
      if (!await confirm(t('workspace.confirm.enterDuringManaged'))) return
    }
    try {
      const entered = await window.moonglass.phase.enter(projectId, to)
      if (entered) {
        setProject(entered)
        setGate(null)
        appendLog(t('workspace.log.enteredPhase', { phase: phaseLabel(to) }))
      }
    } catch (error) {
      appendLog(t('workspace.log.enterPhaseFailed', { error: error instanceof Error ? error.message : String(error) }))
    }
  }

  const handleRespondChange = async (targetPhase: Phase): Promise<void> => {
    if (!project || project.phases[targetPhase].changeNotice?.status !== 'pending') return
    setMainTab('chat')
    let activeProject = project
    try {
      if (project.currentPhase !== targetPhase) {
        const entered = await window.moonglass.phase.enter(projectId, targetPhase)
        if (!entered) return
        activeProject = entered
        setProject(entered)
        setGate(null)
        await ensureAgent(projectId)
      }
      appendLog(t('workspace.log.respondChangeStart', { phase: phaseLabel(targetPhase) }))
      await sendAgentPrompt(buildChangeResponsePrompt(activeProject, targetPhase))
      const verification = await window.moonglass.changeTransaction.verifyStep(
        projectId,
        targetPhase,
        `已完成 ${PHASE_LABELS[targetPhase]} 的变更响应并提交 Agent 处理结果`
      )
      await reload()
      if (verification.verified) {
        appendLog(t('workspace.log.respondChangeDone', { phase: phaseLabel(targetPhase) }))
        toast.success(t('workspace.changeBar.verifyPassed', { phase: targetPhase }))
      } else if (verification.reason) {
        toast.warning(t('workspace.changeBar.verifyBlocked', { reason: verification.reason }))
      }
    } catch (error) {
      appendLog(t('workspace.log.respondChangeFailed', { error: error instanceof Error ? error.message : String(error) }))
    }
  }

  const handleFixGateIssues = async (
    phase: Phase,
    results: GateCheckResult[]
  ): Promise<void> => {
    if (results.length === 0) return
    setMainTab('chat')
    const details = results
      .map((result, index) => `${index + 1}. [${result.checkName}] ${result.message}`)
      .join('\n')
    appendLog(t('workspace.log.gateIssuesSent', { count: results.length }))
    try {
      await sendAgentPrompt(
        `请修复以下 ${PHASE_LABELS[phase]} 阶段门禁问题：\n\n${details}\n\n` +
        '要求：\n' +
        '1. 先读取相关规范文档和现有文件，不要覆盖用户已有的有效内容\n' +
        '2. 按 MoonGlass 规范目录和当前阶段技能规则修改实际工作区文件\n' +
        '3. 对占位内容补充可评审的具体内容；对误报标记采用语义判断，不要简单删除已关闭的历史记录\n' +
        '4. 运行相应技能校验脚本或 EDA 工具验证修复结果\n' +
        '5. 在会话中逐项说明修改文件、验证结果和仍需用户决定的事项\n' +
        '完成后提醒我点击“重新检查门禁”。'
      )
    } catch (error) {
      appendLog(t('workspace.log.gateFixSendFailed', { error: error instanceof Error ? error.message : String(error) }))
    }
  }

  // ---- 验证操作（波段化 W0-W3，与态势页波段进度一一对应） ----
  const handlePlanEnv = async (): Promise<void> => {
    appendLog(t('workspace.log.planEnvStart'))
    try {
      await sendAgentPrompt(
        '请完成验证规划与环境搭建。停止边界是“验证点已登记、环境可编译、冒烟通过”，不要执行基础功能批次、增补验证或签核：\n' +
        '1. 使用 verification-planning 技能校验 docs/04_verification/ 三份基线计划与六份 AIGV 文档\n' +
        '2. 用 collect_rtl_files 读取 rtl/design.json 与 filelist.f，确认 DUT（verificationTop ?? topModule）、交付顶层（topModules / topModule）和真实 RTL 范围\n' +
        '3. 调用 build_verification_intelligence 生成风险候选、结构事实与规格映射矩阵；穷举候选只是参考，不是任务清单\n' +
        '4. 阅读 risk-register.json 与 structural-model.json 并结合规格语义，圈定 5~10 个真实验证点（点名具体信号、失效反例、判定标准，声明 wave/topic 标签），调用 register_verification_intents 登记；被 REJECTED 的锚点必须修正后重登，不得绕过；Spec Gap 未澄清时标记 BLOCKED_BY_SPEC，不得自行猜测\n' +
        '5. 读规格书的寄存器/配置章节并调用 register_config_space 登记配置空间账本；规格缺寄存器章节时转 Spec Gap 阻断，不得编造寄存器\n' +
        '6. 读取 module-verification-strategy.json（两态口径：TOP_SIGNOFF/COVERED_BY_TOP/UT_EXCEPTION）并只搭建一套 TOP cocotb 环境（verification/<topModule>_tb/：总线 VIP 挂接寄存器配置，driver/monitor/scoreboard/golden model 面向顶层接口）；优先复用 IP 库 VIP/BFM；禁止未经 register_ut_escalation 登记直接搭模块级 Testbench；定向测试与 SCN-ID 绑定（testcase 命名含 scn_<8位hex>），scenario_hits.json 由 run_simulation 自动登记，禁止手写\n' +
        '7. 冒烟验收（W0）：reset、接口连通、一个正常事务经 run_simulation 真实执行通过（环境自检不绑 scenarioIds）；若属多模块复杂子系统且重型子模块联调易阻塞 TOP 冒烟，先提出待替换子模块清单并调用 request_user_decision 请工程师确认是否启用 rtl/design.json 的 stubOverrides 行为替身（放 rtl/stubs/）先跑通 TOP 控制流冒烟，未批准则直接以全真 RTL 冒烟；冒烟不过则环境不算就绪\n' +
        '8. 完成后列出登记的验证点、环境入口和冒烟结果，然后停止'
      )
      appendLog(t('workspace.log.planEnvDone'))
    } catch (err) {
      appendLog(t('workspace.log.commandSendFailed', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const handleResetPhase = async (phase: Phase, mode: 'archive' | 'purge'): Promise<void> => {
    try {
      const preview = await window.moonglass.phase.previewReset(projectId, phase, mode)
      const pathList = preview.paths.length > 0 ? preview.paths.map((path) => `  - ${path}`).join('\n') : t('workspace.confirm.resetNoArtifacts')
      const sizeMb = (preview.totalBytes / 1024 / 1024).toFixed(2)
      const action = mode === 'archive' ? t('workspace.confirm.resetArchive') : t('workspace.confirm.resetPurge')
      const confirmed = await confirm(t('workspace.confirm.resetPhase', {
        action,
        phase: phaseLabel(phase),
        count: preview.fileCount,
        size: sizeMb,
        paths: pathList,
        purgeNote: mode === 'purge' ? t('workspace.confirm.resetPurgeNote') : ''
      }))
      if (!confirmed) return
      if (mode === 'purge' && !await confirm(t('workspace.confirm.resetPurgeConfirm'))) return
      const result = await window.moonglass.phase.reset(projectId, phase, mode)
      setProject(result.project)
      setGate(null)
      setTreeTick((tick) => tick + 1)
      setMainTab('chat')
      if (mode === 'purge') clearAgentAfterPhasePurge()
      appendLog(
        mode === 'archive'
          ? t('workspace.log.archived', { phase: phaseLabel(phase), count: result.fileCount, path: result.archivePath ?? '' })
          : t('workspace.log.purged', { phase: phaseLabel(phase), count: result.fileCount })
      )
    } catch (error) {
      appendLog(t('workspace.log.phaseResetFailed', { error: error instanceof Error ? error.message : String(error) }))
    }
  }

  /** 漂移对账"从 0 开始"：对每个漂移阶段依次执行 purge 清零
   *  （复用 handleResetPhase 的调用链：IPC 内 abort → clearPhaseSessions → resetPhase，
   *  前端随后 clearAfterPhasePurge 并刷新项目状态）。 */
  const handleDriftStartOver = async (): Promise<void> => {
    if (artifactDrift.length === 0 || driftPurging) return
    setDriftPurging(true)
    try {
      for (let index = 0; index < artifactDrift.length; index += 1) {
        const entry = artifactDrift[index]
        setDriftProgress({ index: index + 1, total: artifactDrift.length })
        appendLog(t('workspace.log.driftPurging', { phase: phaseLabel(entry.phase), index: index + 1, total: artifactDrift.length }))
        const result = await window.moonglass.phase.reset(projectId, entry.phase, 'purge', { resetDownstream: driftResetDownstream })
        setProject(result.project)
      }
      clearAgentAfterPhasePurge()
      setGate(null)
      setTreeTick((tick) => tick + 1)
      setMainTab('chat')
      appendLog(t('workspace.log.driftPurged', { count: artifactDrift.length }))
      setDriftDialogOpen(false)
      setArtifactDrift([])
    } catch (error) {
      appendLog(t('workspace.log.phaseResetFailed', { error: error instanceof Error ? error.message : String(error) }))
    } finally {
      setDriftPurging(false)
      await reload()
    }
  }

  /** 漂移对账"保持现状"：关闭并记录确认指纹（同一状态不重复提醒）。 */
  const handleDriftKeep = (): void => {
    if (project) {
      for (const entry of artifactDrift) {
        localStorage.setItem(artifactDriftAckKey(projectId, entry.phase, project.phases[entry.phase].completedAt ?? ''), new Date().toISOString())
      }
    }
    setDriftDialogOpen(false)
  }

  const handleBasicValidation = async (): Promise<void> => {
    appendLog(t('workspace.log.basicStart'))
    try {
      await sendAgentPrompt(
        '请完成 W1 基础功能验证：规格映射矩阵中每条可验证条款（simulation/static 通道，含寄存器手册条款）逐条获得 TOP 执行证据，testcase 一律面向 TOP。停止边界是“条款全部有执行证据或明确缺口记录”，不要做增补验证（W2）或签核（W3）：\n' +
        '1. 先检查 rtl/design.json 是否存在 stubOverrides：若当前处于行为替身 Bring-up 模式，先在 TOP 环境下逐个模块换回真实 RTL 并跑通对应基础用例，全部换回并清空 stubOverrides 后再完成 W1 全真闭合（带 stubbed: true 的运行不计入正式覆盖）；随后读取 execution-summary.json 的 specMapping，确认引擎派生的 CLAUSE_DERIVED 候选或用 register_verification_intents 补充更准确的验证点\n' +
        '2. 用 select_next_verification_batch 按聚类选批；同组场景一次 authoring 多条 testcase，run_simulation(scenarioIds=[...]) 一次绑定登记，scenario_hits 与态势由工具自动更新\n' +
        '3. 失败时按 diagnostic-control 提升诊断等级，确认根因后调用 record_root_cause；诊断到 L3/L4 且 probe 子模块信号仍无果时，经 register_ut_escalation 登记后才可单独建模块 TB；L3/L4 影响必须发起用户决策\n' +
        '4. 完成后报告条款覆盖（coveredClause/clauseTotal）与仍未闭合条款清单，然后停止'
      )
      appendLog(t('workspace.log.basicDone'))
    } catch (err) {
      appendLog(t('workspace.log.commandSendFailed', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const handleCornerWaves = async (): Promise<void> => {
    appendLog(t('workspace.log.cornerStart'))
    try {
      await sendAgentPrompt(
        '请完成 W2 增补验证：按主题波执行 corner 场景（testcase 一律面向 TOP）。停止边界是“各主题波闭环或探索饱和”，不要进入签核（W3）：\n' +
        '1. 读取 execution-summary.json 的 waveProgress W2 主题列表（错误注入/边界/并发碰撞/性能/配置点等），逐主题推进\n' +
        '2. 配置点波按 config-space 四类配置点选批：业务点（enum 每值/flag 组合）、边界点（range 的 0/min/max/溢出邻值）、非法点（违反 constraint 的组合）、动态点（忙时改配/在线切模式）；非法点必须校验 DUT 行为符合规格期望（报错/忽略/截断），不得把非法激励当 PASS 放行\n' +
        '3. 每个主题用 select_next_verification_batch 选聚类组（同 Oracle 域同主题），组内一次 authoring 多条 testcase，run_simulation(scenarioIds=[...]) 一次绑定登记\n' +
        '4. 执行后参考再聚类建议（reclusterSuggestions）调整分组；formal-candidate 用 run_formal_verification 补强（BMC PASS 不算证明）\n' +
        '5. 未覆盖项按 C1-C6 分类处置；探索连续无语义新增即饱和收手并说明\n' +
        '6. 执行派生状态由工具证据派生，record_scenario_adjudication 仅用于规格澄清/豁免（WAIVED 需已有具名审批）；失败根因确认后调用 record_root_cause\n' +
        '7. 完成后报告各主题波闭环情况与残余风险，然后停止'
      )
      appendLog(t('workspace.log.cornerDone'))
    } catch (err) {
      appendLog(t('workspace.log.commandSendFailed', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const handleSignoff = async (): Promise<void> => {
    appendLog(t('workspace.log.signoffStart'))
    try {
      await sendAgentPrompt(
        '请完成 W3 签核。停止边界是“签核包生成且独立证据审查有结论”：\n' +
        '1. 先确认 rtl/design.json 中 stubOverrides 已清空且全部验证基于全量真实 RTL；随后运行覆盖率签核回归（Windows 用 run_simulation mode="cpp"、Linux 用 Cocotb + Verilator + coverageOptimization="O0" 采集行/条件/翻转/FSM 覆盖率，保留全部插桩点），确认达标或把缺口按 C1-C6 分类记录\n' +
        '2. 完成 required Formal 义务；工具限制记入残余风险，不得伪称失败也不得把有限深度 BMC 说成证明\n' +
        '3. 核对 Multi-Oracle 冲突与关键场景的独立判定域覆盖；Mutation survivor 未经批准默认阻断\n' +
        '4. 残余风险逐项处理：优先用证据关闭，确需豁免的等待用户在 signoff-approvals.json 中具名审批，Agent 不得代替用户写审批\n' +
        '5. 最后调用 review_verification_scenarios 与 review_verification_evidence 独立审查原始证据；输出签核结论（READY_FOR_HUMAN_SIGNOFF / CONDITIONALLY_READY / NOT_READY）、证据包路径与遗留项，然后停止'
      )
      appendLog(t('workspace.log.signoffDone'))
    } catch (err) {
      appendLog(t('workspace.log.commandSendFailed', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const handleFastTrackSynthesis = async (): Promise<void> => {
    const confirmed = await confirm(t('workspace.confirm.fastTrack'))
    if (!confirmed) return
    const updated = await window.moonglass.phase.fastTrackSynthesis(projectId)
    if (!updated) return
    setProject(updated)
    setGate(null)
  }

  const handleCompleteProject = async (): Promise<void> => {
    if (!await confirm(t('workspace.confirm.completeProject'))) return
    try {
      const result = await window.moonglass.phase.completeProject(projectId)
      if (!result) return
      setProject(result.project)
      setGate(result.gate)
      if (result.gate.blocked) {
        const failed = result.gate.results.filter((r) => !r.passed)
        const checks = failed.map((r) => gateCheckName(r.checkId, r.checkName)).join(t('common.listSeparator'))
        appendLog(t('workspace.log.completeBlocked', { count: failed.length }))
        const confirmed = await confirm(t('workspace.confirm.completeGateBlocked', { count: failed.length, checks }))
        if (!confirmed) {
          toast.error(t('workspace.log.completeBlocked', { count: failed.length }))
          return
        }
        appendLog(t('workspace.log.forceCompleted'))
        const forced = await window.moonglass.phase.completeProject(projectId, { force: true })
        if (!forced) return
        setProject(forced.project)
        setGate(forced.gate)
        toast.success(t('workspace.log.forceCompleted'))
        return
      }
      appendLog(t('workspace.log.projectCompleted'))
      toast.success(t('workspace.log.projectCompleted'))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      appendLog(t('workspace.log.completeFailed', { error: message }))
      toast.error(t('workspace.log.completeFailed', { error: message }))
    }
  }

  const handleRequestDesignReview = async (): Promise<void> => {
    if (designReviewStarting) return
    setDesignReviewStarting(true)
    try {
      await window.moonglass.agent.requestDesignReview(projectId)
      const message = t('workspace.designReview.dispatched')
      appendLog(message)
      toast.success(message)
    } catch (error) {
      const message = t('workspace.designReview.failed', { error: error instanceof Error ? error.message : String(error) })
      appendLog(message)
      toast.error(message)
    } finally {
      setDesignReviewStarting(false)
    }
  }

  const handleAcceptDesignReview = async (): Promise<void> => {
    if (designReviewAccepting) return
    setDesignReviewAccepting(true)
    try {
      await window.moonglass.agent.acceptDesignReview(projectId)
      const message = t('workspace.designReview.accepted')
      appendLog(message)
      toast.success(message)
    } catch (error) {
      const message = t('workspace.designReview.acceptFailed', { error: error instanceof Error ? error.message : String(error) })
      appendLog(message)
      toast.error(message)
    } finally {
      setDesignReviewAccepting(false)
    }
  }

  // ---- 复杂子系统显性开局入口（ARCH 拆解规划 / RTL 共享头文件 + 子 Agent 拆分实现） ----
  const handleStartComplexArch = async (): Promise<void> => {
    setMainTab('chat')
    appendLog(t('workspace.log.complexArchStart'))
    try {
      await sendAgentPrompt(
        '当前项目属于复杂子系统，请按复杂子系统架构流程开展架构设计：\n' +
        '1. 读取 docs/02_requirements/ 已冻结的需求与规格，按微架构粒度输出 docs/03_design/architecture.md、microarchitecture.md 与 clock_reset.md（出图出表，细到独立 RTL 会话无需再做任何设计决策）\n' +
        '2. 在 microarchitecture.md 中显式列出建议走独立干净会话实现的重型核心模块清单（标明模块名、边界职责、依赖与接口契约）\n' +
        '3. 规划跨模块共享的打包总线位域、状态编码与指令/描述符格式，形成统一共享头文件契约（rtl/*_defs.vh），避免后续 RTL 阶段出现跨模块魔数位切片矛盾\n' +
        '4. 调用 request_user_decision 将重型模块拆分清单与共享 *_defs.vh 契约方案提交给我确认；确认后补齐验证计划并在架构就绪时调用 request_design_review(type=\'arch-consistency\') 发起独立设计审查'
      )
      appendLog(t('workspace.log.complexArchDone'))
    } catch (err) {
      appendLog(t('workspace.log.commandSendFailed', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const handleStartComplexRtl = async (): Promise<void> => {
    setMainTab('chat')
    appendLog(t('workspace.log.complexRtlStart'))
    try {
      await sendAgentPrompt(
        '当前项目属于复杂子系统，请按复杂子系统拆分流程开展 RTL 开发：\n' +
        '1. 读取 docs/03_design/ 架构与微架构文档，先由父会话冻结跨模块共享头文件 rtl/*_defs.vh（共享总线位域、状态编码、指令/描述符格式统一放进头文件，禁止多模块硬编码魔数位切片）、顶层接口、存储宏与 rtl/design.json / rtl/filelist.f\n' +
        '2. 按 ARCH 阶段经确认的重型模块清单，调用 subagent(agent="rtl-module-worker") 为各边界清晰的重型模块派发独立干净子会话实现并跑通局部 Lint（仅并行文件所有权不重叠的模块），避免单会话塞满大型 RTL 导致上下文退化\n' +
        '3. 要求子模块与顶层对关键跨模块控制交互（脉冲、单周期清零、generation 翻转、valid/ready 握手不变量）补充 `ifdef SIMULATION 隔离的轻量 $error 断言\n' +
        '4. 收齐全部子模块后由父会话完成顶层集成，依次执行全量联合 Lint/elaboration（零 Error）、check_dead_logic 死逻辑检查、可综合性检查，并调用 request_design_review(type=\'rtl-semantic\') 发起独立语义审查'
      )
      appendLog(t('workspace.log.complexRtlDone'))
    } catch (err) {
      appendLog(t('workspace.log.commandSendFailed', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const handleVerificationGuidanceAction = async (prompt: string): Promise<void> => {
    setMainTab('chat')
    appendLog(t('workspace.log.guidanceActionSent'))
    try {
      await sendAgentPrompt(prompt)
      appendLog(t('workspace.log.guidanceActionDone'))
    } catch (error) {
      appendLog(t('workspace.log.guidanceActionFailed', { error: error instanceof Error ? error.message : String(error) }))
    }
  }

  // ---- 外层循环卡控制（VERIF-RUN-LOOP 批 4，§7.1 做控制）：薄 IPC 包装，错误抛给卡内错误条 ----
  const handleRunLoopStart = async (options: VerifRunLoopStartOptions): Promise<void> => {
    await window.moonglass.agent.startVerifRunLoop(projectId, options)
    appendLog(t('workspace.log.runLoopStarted'))
    void loadVerifRun()
  }
  const handleRunLoopPause = async (): Promise<void> => {
    await window.moonglass.agent.pauseVerifRunLoop(projectId)
    void loadVerifRun()
  }
  const handleRunLoopResume = async (options?: VerifRunLoopStartOptions): Promise<void> => {
    await window.moonglass.agent.resumeVerifRunLoop(projectId, options)
    void loadVerifRun()
  }
  const handleRunLoopStop = async (): Promise<void> => {
    await window.moonglass.agent.stopVerifRunLoop(projectId)
    void loadVerifRun()
  }
  const handleRunLoopDecide = async (decisionId: string, verdict: 'approved' | 'rejected'): Promise<void> => {
    // 批 3 决策层 IPC（advisor 模式）：主进程实现前会抛 NotImplemented，错误经卡内提示
    await window.moonglass.agent.decideVerifRunDecision(projectId, decisionId, verdict)
    void loadVerifRun()
  }

  /** §7.2 手动/自动互斥（方向盘唯一）：循环持有方向盘时，手动动作先确认并暂停循环，再走原发送路径。 */
  const guardManualVerifAction = async (action: () => Promise<void>): Promise<void> => {
    const runLoop = verifRunData?.runLoop
    if (runLoop && RUN_LOOP_ACTIVE_STATES.includes(runLoop.state)) {
      if (!await confirm(t('workspace.confirm.manualTakeover'))) return
      try {
        await window.moonglass.agent.pauseVerifRunLoop(projectId)
        void loadVerifRun()
      } catch (error) {
        appendLog(t('workspace.log.runLoopPauseFailed', { error: error instanceof Error ? error.message : String(error) }))
      }
    }
    await action()
  }

  const saveCheckpoint = async (): Promise<void> => {
    try {
      const checkpoint = await window.moonglass.checkpoint.save(projectId, 'manual', { initialize: true })
      toast.success(t('workspace.checkpointSaved', { ref: checkpoint.ref }))
    } catch (error) {
      toast.error(t('workspace.checkpointFailed', { error: error instanceof Error ? error.message : String(error) }))
    }
  }

  const startManagedRun = async (): Promise<void> => {
    if (!project || managedRunning || useManagedStore.getState().byProject[projectId]?.running) return
    setManagedDialogOpen(false)
    setManagedReportPath('')
    try {
      const snapshot = await window.moonglass.managedRun.start(projectId, managedEndPhase)
      setManagedRunning(snapshot.running)
      setManagedSteps(snapshot.steps)
    } catch (error) {
      setManagedRunning(false)
      useManagedStore.getState().finish(projectId)
      appendLog(t('workspace.log.managedAgentFailed', { phase: phaseLabel(project.currentPhase), error: error instanceof Error ? error.message : String(error) }))
    }
  }

  const stopManagedRun = async (): Promise<void> => {
    const snapshot = await window.moonglass.managedRun.stop(projectId)
    if (snapshot) {
      setManagedRunning(snapshot.running)
      setManagedSteps(snapshot.steps)
      setManagedReportPath(snapshot.reportPath ?? '')
    }
  }

  const createChangeRequest = async (): Promise<void> => {
    if (!project || !changeDescription.trim()) return
    const tx = await window.moonglass.changeTransaction.start(projectId, {
      kind: changeType,
      sourcePhase: changeSourcePhase,
      description: changeDescription.trim()
    })
    setChangeTransaction(tx)
    await reload()
    setChangeDialogOpen(false)
    setChangeDescription('')
    setMainTab('chat')
    setTreeTick((tick) => tick + 1)
    await ensureAgent(projectId)
    const crRef = tx.changeRequestPath ?? tx.id
    await sendAgentPrompt(
      `处理受控变更 ${tx.id}（变更单：${crRef}）。\n` +
      `请先完成影响分析，并仅在 ${PHASE_LABELS[changeSourcePhase]} 阶段修改相关真实文件；保留已有有效成果，更新追溯矩阵和变更记录。\n` +
      '完成后请总结改动的文件与涉及的模块，以便通过顶部变更推进条执行门禁核验和受影响场景定向回归。'
    )
    appendLog(t('workspace.log.changeCreated', { kind: t(`workspace.changeKind.${changeType}`), id: tx.id, phase: phaseLabel(changeSourcePhase) }))
  }

  const handleRefreshChangeImpact = async (): Promise<void> => {
    setChangeActionBusy(true)
    try {
      const updated = await window.moonglass.changeTransaction.refresh(projectId)
      setChangeTransaction(updated)
    } finally {
      setChangeActionBusy(false)
    }
  }

  const handleVerifyChangeStep = async (phase: Phase): Promise<void> => {
    setChangeActionBusy(true)
    try {
      const result = await window.moonglass.changeTransaction.verifyStep(projectId, phase)
      setChangeTransaction(result.transaction)
      await reload()
      if (result.verified) toast.success(t('workspace.changeBar.verifyPassed', { phase }))
      else if (result.reason) toast.warning(t('workspace.changeBar.verifyBlocked', { reason: result.reason }))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    } finally {
      setChangeActionBusy(false)
    }
  }

  const handleRunTargetedRegression = async (): Promise<void> => {
    if (!changeTransaction) return
    setMainTab('chat')
    if (project && project.currentPhase !== 'VERIF') {
      const entered = await window.moonglass.phase.enter(projectId, 'VERIF')
      if (entered) {
        setProject(entered)
        setGate(null)
        await ensureAgent(projectId)
      }
    }
    const scenarios = changeTransaction.affectedScenarioIds.slice(0, 20)
    const modules = changeTransaction.impactedModules.join('、') || '（见变更文件）'
    await sendAgentPrompt(
      `执行受控变更 ${changeTransaction.id} 的局部定向回归（避免全盘重跑）：\n` +
      `- 影响模块：${modules}\n` +
      `- 改动文件：${changeTransaction.changedFiles.join('、') || changeTransaction.description}\n` +
      `- 受影响场景（${changeTransaction.affectedScenarioIds.length} 项）：${scenarios.join('、')}\n` +
      '请仅针对上述受影响场景执行仿真回归（按当前能力路由调用 run_project_capability 或 run_simulation 并传入 scenarioIds），将新证据绑定到当前 rtlHash；全部通过后汇总结果，我将在变更条中点击核验关闭本次变更。'
    )
    await handleRefreshChangeImpact()
  }

  const handleMarkChangeNonFunctional = async (): Promise<void> => {
    setChangeActionBusy(true)
    try {
      await window.moonglass.changeTransaction.markNonFunctional(projectId)
      setChangeTransaction(null)
      await reload()
      toast.success(t('workspace.changeBar.markedNonFunctional'))
    } finally {
      setChangeActionBusy(false)
    }
  }

  const handleRollbackChange = async (): Promise<void> => {
    if (!await confirm(t('workspace.changeBar.rollbackConfirm'))) return
    setChangeActionBusy(true)
    try {
      await window.moonglass.changeTransaction.rollback(projectId)
      setChangeTransaction(null)
      setTreeTick((tick) => tick + 1)
      await reload()
      toast.success(t('workspace.changeBar.rollbackDone'))
    } catch (error) {
      toast.error(t('workspace.changeBar.rollbackFailed', { error: error instanceof Error ? error.message : String(error) }))
    } finally {
      setChangeActionBusy(false)
    }
  }

  const handleCloseChange = async (): Promise<void> => {
    setChangeActionBusy(true)
    try {
      await window.moonglass.changeTransaction.close(projectId)
      setChangeTransaction(null)
      await reload()
    } finally {
      setChangeActionBusy(false)
    }
  }

  const handleRunSynthesis = async (): Promise<void> => {
    appendLog(t('workspace.log.synthesisStart'))
    try {
      await sendAgentPrompt(
        '请完成当前工程的逻辑综合闭环：\n' +
        '1. collect_rtl_files 读取 rtl/design.json/filelist.f，确认顶层模块，并区分 designFiles、libraryFiles、simulationFiles、physicalFiles\n' +
        '2. 检查 docs/ 中的时钟与 I/O 约束；如果关键约束缺失，先向我确认，不要猜测\n' +
        '3. 检查 verification/intelligence/execution-summary.json 中是否存在 synthesis 通道 PPA 条款；如有，先调用 register_verification_intents(recommendedMethod="static", ...) 登记 PPA 验收场景\n' +
        '4. 使用 generate_sdc 生成 imp/constraints/design.sdc\n' +
        '5. 按当前阶段能力路由执行综合并传入上述 PPA scenarioIds 自动闭环：已绑定客户环境使用 run_project_capability(capability="synthesize", purpose="regression", scenarioIds=[...])，内置回退使用 run_logic_synthesis(scenarioIds=[...])；SRAM blackbox 通过 libraryFiles 传入，禁止综合 behavioral/physical 视图\n' +
        '6. SRAM/ROM 宏面积与功耗按架构估算或宏数据手册单独汇总，不得计入 Yosys 标准单元面积\n' +
        '7. 生成或更新 docs/05_implementation/synthesis_report.md（必须包含标准章节标题：执行摘要与证据范围、关键路径分析、面积构成分析、功耗与门控分析、规格目标对照与剩余风险、证据索引），附真实相对证据路径并区分通用库估算与正式工艺库口径'
      )
      appendLog(t('workspace.log.synthesisDone'))
    } catch (err) {
      appendLog(t('workspace.log.synthesisSendFailed', { error: err instanceof Error ? err.message : String(err) }))
    }
  }
  const handleCrystallizeDesignContract = async (): Promise<void> => {
    if (!project) return
    setMainTab('chat')
    await ensureAgent(projectId)
    await sendAgentPrompt(
      '请执行融合设计阶段的冻结前收口：\n' +
      '1. 核对当前 RTL（rtl/design.json、rtl/filelist.f）与设计契约文档（docs/02_requirements/design_spec.md 或 module_specification.md、docs/03_design/interface_spec.md）是否完全一致。\n' +
      '2. 如尚未跑通 Lint 或可综合性检查，补跑一次确认零 Error；如有冒烟测试请汇报通过状态。\n' +
      '3. 调用 crystallize_design_contract 一次性将最终定型的设计提炼并生成 contract-registry.json。\n' +
      '4. 向我汇总：顶层端口与寄存器清单、核心功能条款、冒烟自测与面积摸底结果，以及任何剩余风险，供我拍板冻结进入独立 VERIF 会话。'
    )
  }

  const handlePromoteToSignoff = async (): Promise<void> => {
    if (!project) return
    if (!await confirm(t('phaseBoard.promoteConfirm'))) return
    try {
      const result = await window.moonglass.project.promoteToSignoff(projectId)
      setProject(result.project)
      setGate(null)
      setTreeTick((tick) => tick + 1)
      toast.success(t('phaseBoard.promoteSuccess', {
        satisfied: result.satisfiedCount,
        total: result.auditItems.length,
        gaps: result.gapCount
      }))
      void openFile(result.reportPath)
    } catch (error) {
      toast.error(t('phaseBoard.promoteFailed', { error: error instanceof Error ? error.message : String(error) }))
    }
  }

  const activeFile = openFiles.find((file) => file.path === mainTab)
  return { projectId, t, project, projectLoaded, gate, designReviewStarting, designReviewAccepting, sidebarW, setSidebarW, mainTab, setMainTab, showVerifRun, visibleMainTab, openFiles, treeTick, managedDialogOpen, setManagedDialogOpen, managedEndPhase, setManagedEndPhase, managedRunning, managedSteps, managedReportPath, changeDialogOpen, setChangeDialogOpen, changeType, setChangeType, changeSourcePhase, setChangeSourcePhase, changeDescription, setChangeDescription, changeTransaction, changeActionBusy, artifactDrift, driftDialogOpen, driftResetDownstream, setDriftResetDownstream, driftPurging, driftProgress, wordWrap, setWordWrap, findRequestKey, viewerFontSize, setViewerFontSize, markdownPreview, setMarkdownPreview, verifRunData, verificationRevision, agentStreaming, backgroundRunningPhases, handleStartModuleUt, loadVerifRun, refreshOpenFile, openFile, requestFileFind, closeFile, handleAdvance, handleRollback, handleRecheck, handleEnterPhase, handleRespondChange, handleFixGateIssues, handlePlanEnv, handleResetPhase, handleDriftStartOver, handleDriftKeep, handleBasicValidation, handleCornerWaves, handleSignoff, handleFastTrackSynthesis, handleCompleteProject, handleRequestDesignReview, handleAcceptDesignReview, handleStartComplexArch, handleStartComplexRtl, handleVerificationGuidanceAction, handleRunLoopStart, handleRunLoopPause, handleRunLoopResume, handleRunLoopStop, handleRunLoopDecide, guardManualVerifAction, saveCheckpoint, startManagedRun, stopManagedRun, createChangeRequest, handleRefreshChangeImpact, handleVerifyChangeStep, handleRunTargetedRegression, handleMarkChangeNonFunctional, handleRollbackChange, handleCloseChange, handleRunSynthesis, handleCrystallizeDesignContract, handlePromoteToSignoff, activeFile } as const
}
export type ProjectWorkflowController = ReturnType<typeof useProjectWorkflow>
export type ProjectWorkflowReadyController = ProjectWorkflowController & { project: ChipProject }
