/**
 * IPC 通道契约：主进程与渲染进程之间唯一的通信约定。
 * preload 依据本文件暴露类型化 API。
 */

import type {
  AgentEventPayload,
  AgentSessionInfo,
  AgentSessionStats,
  AgentUiMessage,
  ArtifactDriftEntry,
  ChipProject,
  EnvSelfCheckReport,
  FileContentResult,
  FileTreeNode,
  GateCheckResult,
  ImageAttachment,
  IpLibraryImportInput,
  IpLibraryRecord,
  LlmProviderConfig,
  Phase,
  PhaseAdvanceResult,
  ProjectMigrationResult,
  PhaseResetMode,
  PhaseResetPreview,
  PhaseResetResult,
  ProjectSessionActivity,
  PythonRunRequest,
  PythonRunResult,
  ToolDetection,
  ToolInstallJob,
  ToolInstallResult,
  VerifBatchLoopResult,
  VerifBatchRunResult,
  VerifRunLoopStartOptions,
  WaveformOpenResult
} from './types/moonglass'
import type { OpenProcessLibrary, ProcessLibraryRecord } from './types/moonglass'
import type { DesignDatabase } from '@moonglass/design-browser-engine'
import type { ProjectModelPolicy } from './model-policy'
import type { ConfigureSubsystemModuleSourceInput, ModuleUnit, SubsystemDevelopmentRunResult, SubsystemContractChangeInput, SubsystemOverview, SubsystemSignoffResult, SubsystemPpaResult, IntegrationFlowResult } from './types/subsystem'
import type { MixedModeVerifResult, ProgressiveModulePlan, ProgressiveModuleSessionKind, ProgressiveModuleUpsertInput, ProgressiveVerifMode } from './types/progressive-subsystem'
import type { PiChatEventPayload, PiChatSessionSummary, PiChatStateSnapshot } from './pi-chat'
import type { AttachIntegrationDependencyInput, ExportIntegrationPackInput, IntegrationOverview, IntegrationPack, IntegrationPpaResult, IntegrationSignoffResult, IntegrationSliceRunResult, RunIntegrationPpaInput, RunIntegrationSliceInput } from './types/federation'

export const IPC = {
  Ui: {
    SetColorMode: 'ui:set-color-mode',
    SetHardwareAcceleration: 'ui:set-hardware-acceleration',
    GetHardwareAccelerationDisabled: 'ui:get-hardware-acceleration-disabled'
  },
  Project: {
    List: 'project:list',
    Create: 'project:create',
    AnalyzeDirectory: 'project:analyze-directory',
    ChooseDirectory: 'project:choose-directory',
    Get: 'project:get',
    Update: 'project:update',
    Delete: 'project:delete',
    Migrate: 'project:migrate',
    Dashboard: 'project:dashboard',
    GenerateDashboard: 'project:generate-dashboard',
    GetModelPolicy: 'project:get-model-policy',
    SaveModelPolicy: 'project:save-model-policy',
    ReconcileArtifacts: 'project:reconcile-artifacts',
    Changed: 'project:changed'
  },
  Phase: {
    Advance: 'phase:advance',
    Enter: 'phase:enter',
    Rollback: 'phase:rollback',
    GateCheck: 'phase:gate-check',
    AcknowledgeChange: 'phase:acknowledge-change',
    FastTrackSynthesis: 'phase:fast-track-synthesis',
    CompleteProject: 'phase:complete-project',
    PreviewReset: 'phase:preview-reset',
    Reset: 'phase:reset'
  },
  Eda: {
    DetectTools: 'eda:detect-tools',
    InstallBundle: 'eda:install-bundle',
    /** 一键安装全部缺失的可自动安装工具（编排任务，固定 id 'install-missing'） */
    InstallMissing: 'eda:install-missing',
    GetInstallStatus: 'eda:get-install-status',
    OpenInstallPage: 'eda:open-install-page',
    OpenWaveform: 'eda:open-waveform',
    /** 用户侧环境自检（T6 env doctor）：主进程逐项执行最小端到端检查 */
    SelfCheck: 'eda:self-check'
  },
  Python: {
    Run: 'python:run'
  },
  Llm: {
    List: 'llm:list',
    Upsert: 'llm:upsert',
    Delete: 'llm:delete',
    Test: 'llm:test'
  },
  Agent: {
    EnsureSession: 'agent:ensure-session',
    Prompt: 'agent:prompt',
    Abort: 'agent:abort',
    SetModel: 'agent:set-model',
    GetMessages: 'agent:get-messages',
    /** 只读窥视指定会话的消息（解析会话 JSONL，不 attach / 不切换 / 不 spawn） */
    GetSessionMessages: 'agent:get-session-messages',
    GetSessionStats: 'agent:get-session-stats',
    /** 全部项目的会话活动聚合（项目卡片徽标轮询）；只含有存活会话的项目 */
    GetSessionActivity: 'agent:get-session-activity',
    SetContextWindowOverride: 'agent:set-context-window-override',
    ResetSession: 'agent:reset-session',
    /** 开启任务粒度会话（M1）：新会话零历史继承，会话头带 parentSession 血缘 */
    StartTask: 'agent:start-task',
    CompactSession: 'agent:compact-session',
    RestartSessionFresh: 'agent:restart-session-fresh',
    /** 主进程 → 渲染进程的事件推送通道（send，非 invoke） */
    Event: 'agent:event',
    ListSessions: 'agent:list-sessions',
    SwitchSession: 'agent:switch-session',
    CloseSession: 'agent:close-session',
    /** VERIF 批次编排（第 3 批）：单个批次 / 循环派发 */
    RunVerifBatch: 'agent:run-verif-batch',
    RunVerifBatches: 'agent:run-verif-batches',
    StopVerifBatches: 'agent:stop-verif-batches',
    /** 验证运行循环（VERIF-RUN-LOOP 批 2）：外层循环启动/暂停/恢复/停止；状态读取走 fs.readJson(run-loop.json) + 既有 watch */
    StartVerifRunLoop: 'agent:start-verif-run-loop',
    PauseVerifRunLoop: 'agent:pause-verif-run-loop',
    ResumeVerifRunLoop: 'agent:resume-verif-run-loop',
    StopVerifRunLoop: 'agent:stop-verif-run-loop',
    /** 循环决策层（批 3，§3.3）：工程师对挂起决策给出批准/否决；决策账本 verification/results/decision-ledger.json */
    DecideVerifRunDecision: 'agent:decide-verif-run-decision',
    /** 模块级轻量 UT（MODULE-UT）：发起指定模块的独立 UT 会话；锁账本 verification/results/ut-sessions.json */
    StartModuleUt: 'agent:start-module-ut',
    RunSubsystemModuleDevelopment: 'agent:run-subsystem-module-development',
    GetSubsystemOverview: 'agent:get-subsystem-overview',
    IntegrateSubsystemModule: 'agent:integrate-subsystem-module',
    ApplySubsystemContractChange: 'agent:apply-subsystem-contract-change',
    ResolveSubsystemContractChange: 'agent:resolve-subsystem-contract-change',
    RunSubsystemSignoff: 'agent:run-subsystem-signoff',
    RunSubsystemPpa: 'agent:run-subsystem-ppa',
    ConfigureSubsystemModuleSource: 'agent:configure-subsystem-module-source',
    OpenSubsystemModuleSession: 'agent:open-subsystem-module-session',
    GetProgressiveModulePlan: 'agent:get-progressive-module-plan',
    UpsertProgressiveModule: 'agent:upsert-progressive-module',
    RemoveProgressiveModule: 'agent:remove-progressive-module',
    LaunchProgressiveModuleSession: 'agent:launch-progressive-module-session',
    ApplyMixedModeVerif: 'agent:apply-mixed-mode-verif',
    DispatchDesignReview: 'agent:dispatch-design-review',
    AcceptDesignReview: 'agent:accept-design-review',
    PauseDesignReview: 'agent:pause-design-review',
    ResumeDesignReview: 'agent:resume-design-review',
    GetDesignReviewControl: 'agent:get-design-review-control'
  },
  Integration: {
    ExportPack: 'integration:export-pack',
    ExportExternalPack: 'integration:export-external-pack',
    AttachDependency: 'integration:attach-dependency',
    GetOverview: 'integration:get-overview',
    RunSlice: 'integration:run-slice',
    RunPpa: 'integration:run-ppa',
    RunSignoff: 'integration:run-signoff'
  },
  PiChat: {
    GetState: 'pi-chat:get-state',
    CreateSession: 'pi-chat:create-session',
    SelectSession: 'pi-chat:select-session',
    RenameSession: 'pi-chat:rename-session',
    SetCwd: 'pi-chat:set-cwd',
    ChooseDirectory: 'pi-chat:choose-directory',
    OpenDirectory: 'pi-chat:open-directory',
    DeleteSession: 'pi-chat:delete-session',
    GetMessages: 'pi-chat:get-messages',
    GetStats: 'pi-chat:get-stats',
    Prompt: 'pi-chat:prompt',
    Abort: 'pi-chat:abort',
    SetModel: 'pi-chat:set-model',
    Compact: 'pi-chat:compact',
    Event: 'pi-chat:event'
  },
  Fs: {
    Tree: 'fs:tree',
    ReadFile: 'fs:read-file',
    ReadJson: 'fs:read-json',
    WriteText: 'fs:write-text',
    OpenExternal: 'fs:open-external',
    VerificationStatus: 'fs:verification-status',
    /** 验证工作台结论快照（只读投影：条款计数 + 证据有效性 + 签核状态，主进程侧核对当前 RTL 版本） */
    VerificationWorkbench: 'fs:verification-workbench',
    /** 订阅/退订项目 verification/ 目录监视（引用计数；仅 .json 变更触发推送） */
    WatchVerification: 'fs:watch-verification',
    UnwatchVerification: 'fs:unwatch-verification',
    /** 主进程 → 渲染进程推送：verification/ 下 JSON 产物发生变化（send，非 invoke） */
    VerificationChanged: 'verification:changed',
    /** 订阅/退订工作区单文件监视（引用计数；监听父目录，兼容原子写 rename） */
    WatchFile: 'fs:watch-file',
    UnwatchFile: 'fs:unwatch-file',
    /** 主进程 → 渲染进程推送：被监视的工作区文件发生变化（send，非 invoke） */
    FileChanged: 'fs:file-changed'
  },
  Coverage: {
    Detail: 'coverage:detail'
  },
  ProcessLibrary: {
    List: 'process-library:list',
    Catalog: 'process-library:catalog',
    ChooseAndAdd: 'process-library:choose-and-add',
    Download: 'process-library:download',
    Reindex: 'process-library:reindex',
    Remove: 'process-library:remove',
    OpenFolder: 'process-library:open-folder'
  },
  IpLibrary: {
    List: 'ip-library:list',
    ChooseDirectory: 'ip-library:choose-directory',
    AddLocal: 'ip-library:add-local',
    Reindex: 'ip-library:reindex',
    Enhance: 'ip-library:enhance',
    Remove: 'ip-library:remove',
    OpenFolder: 'ip-library:open-folder'
  },
  DesignBrowser: {
    ListTops: 'design-browser:list-tops',
    Elaborate: 'design-browser:elaborate',
    GetCached: 'design-browser:get-cached',
    ReadSource: 'design-browser:read-source'
  },
  Board: {
    /** 流程看板归一模型（BOARD-AND-REVIEW-CLOSED-LOOP 片 B）：主进程读既有账本归一，只读视图 */
    GetModel: 'board:get-model'
  }
} as const

// ==================== 流程看板统一卡片模型（设计文档 BOARD-AND-REVIEW-CLOSED-LOOP §2） ====================
// 类型集中定义在本契约文件（shared 侧唯一来源）：board-model.ts（主进程归一器）与
// preload/renderer 共用同一份形状；数据全部来自既有账本，不新造数据管道。

/** 看板任务类型：批次 / RTL 修复 / 设计审查 / 模块 UT / 决策提案 / 验证运行循环 */
export type BoardTaskKind = 'batch' | 'rtl-fix' | 'design-review' | 'module-ut' | 'decision' | 'run-loop'

/** 任务状态五类：成功 / 进行中 / 要求修改 / 待人 / 未开始 */
export type BoardTaskStatus = 'success' | 'running' | 'needs-fix' | 'pending-human' | 'not-started'

/** 尝试判定：success / failed / no-evidence / circuit-broken / error / running */
export type BoardAttemptVerdict = 'success' | 'failed' | 'no-evidence' | 'circuit-broken' | 'error' | 'running'

/** 单次尝试记录（每次派发一次新会话 = 一次 attempt） */
export interface BoardAttempt {
  /** 第几次尝试（从 1 起，按派发时间升序） */
  index: number
  /** provider/model（取账本登记的会话实际用模；账本未登记留空串） */
  model: string
  verdict: BoardAttemptVerdict
  /** 派发时刻（ISO；账本未登记留空串） */
  startedAt: string
  /** 结算时刻（未结算缺省） */
  settledAt?: string
  /** 一句话判定理由（FAIL 指纹/no-evidence 原因等） */
  note?: string
  /** 实际执行会话与证据引用（账本未登记时缺省） */
  sessionName?: string
  evidenceRefs?: string[]
  scenarioIds?: string[]
  /** 修复修改类型：RTL / 非 RTL / 混合 / 无文件变化 */
  changeKind?: 'rtl' | 'non-rtl' | 'mixed' | 'none'
}

/** 看板任务卡（稳定 id：batch-N / RC-* / DEC-* / review-<type>-<round> / ut-<module> / run-loop） */
export interface BoardTask {
  id: string
  kind: BoardTaskKind
  /** 任务一句话（场景标题/根因/审查类型/动作指令） */
  title: string
  phase: Phase
  status: BoardTaskStatus
  /** 每次派发一次新会话 = 一次 attempt（按时间升序） */
  attempts: BoardAttempt[]
}

/** 看板阶段列（6 阶段固定顺序，空列保留） */
export interface BoardPhaseColumn {
  phase: Phase
  tasks: BoardTask[]
}

/** 看板归一模型：buildBoardModel 产出，updatedAt 为各账本更新时间的最大值 */
export interface BoardModel {
  phases: BoardPhaseColumn[]
  updatedAt: string
}

export type DesignReviewType = 'arch-consistency' | 'rtl-semantic'
export type DesignReviewControlStatus = 'idle' | 'running' | 'pausing' | 'paused'

/** ARCH/RTL Review–Fix 的持久化控制状态；恢复只使用 sourceSessionFile 对应的原实现会话。 */
export interface DesignReviewControlState {
  type: DesignReviewType
  status: DesignReviewControlStatus
  stage: 'review' | 'fix'
  round: number
  scope: string
  sourceSessionFile: string
  sourceSessionName: string
  sourceModel: { providerId: string; modelId: string } | null
  updatedAt: string
  message?: string
}

export interface ProjectDashboardOverview {
  generatedAt: string
  project: {
    id: string
    name: string
    description: string
    workspaceDir: string
    currentPhase: Phase
    completed: boolean
    resolvedPhases: number
    totalPhases: number
  }
  specs: Array<{ id: 'process' | 'frequency' | 'area' | 'power' | 'edaToolchain'; value: string }>
  rtl: { fileCount: number; moduleCount: number; lineCount: number; moduleNames: string[] }
  verification: {
    resultCount: number
    passedCount: number
    failedCount: number
    waveformCount: number
    lineCoverage?: number
    branchCoverage?: number
    toggleCoverage?: number
    functionalCoverage?: number
    runs: Array<{ path: string; passed: boolean; tests: string; simulator: string }>
  }
  gates: Array<{
    phase: Phase
    status: string
    reviewStatus: 'passed' | 'pending' | 'pending-review' | 'not-evaluated'
    results: GateCheckResult[]
    deliverables: string[]
  }>
  synthesis: { top: string; cells: string; area: string; delay: string; slack: string; report: string }
  documents: { documentCount: number; reportCount: number; mainDocuments: string[]; reportFiles: string[] }
  risks: { failedGateCount: number; changeNotices: string[]; skippedPhases: Phase[] }
  conclusion: { ready: boolean; text: string }
}

/** preload 暴露给渲染进程的 API 形状 */
export interface MoonGlassApi {
  ui: {
    setColorMode(mode: 'light' | 'dark' | 'system'): Promise<void>
    /** 设置 GPU 兼容开关（禁用硬件加速；写入启动标记文件，重启应用后生效） */
    setHardwareAcceleration(disabled: boolean): Promise<void>
    /** 查询当前是否处于 GPU 兼容模式（标记文件存在与否） */
    getHardwareAccelerationDisabled(): Promise<boolean>
  }
  project: {
    list(): Promise<ChipProject[]>
    create(input: { name: string; description?: string; projectKind?: 'ip' | 'integration'; edaToolchain?: string; workspacePath?: string; initialPhase?: Phase }): Promise<ChipProject>
    analyzeDirectory(path: string): Promise<import('./types/moonglass').ProjectImportAssessment>
    chooseDirectory(): Promise<string | null>
    get(id: string): Promise<ChipProject | null>
    update(id: string, patch: Partial<Pick<ChipProject, 'name' | 'description'>>): Promise<ChipProject | null>
    delete(id: string): Promise<boolean>
    migrate(id: string, destinationPath: string): Promise<ProjectMigrationResult>
    dashboard(id: string): Promise<ProjectDashboardOverview>
    getModelPolicy(id: string): Promise<ProjectModelPolicy>
    saveModelPolicy(id: string, policy: ProjectModelPolicy): Promise<ProjectModelPolicy>
    generateDashboard(id: string): Promise<{ path: string; generatedAt: string; opened: boolean }>
    /** 阶段产物漂移对账：返回记录已完成但产物已全部从磁盘消失的阶段清单 */
    reconcileArtifacts(projectId: string): Promise<ArtifactDriftEntry[]>
    /** 项目记录变更推送（save 落库时触发，含工作区文件变更驱动的阶段对账）；返回退订函数 */
    onChanged(cb: (payload: { projectId: string }) => void): () => void
  }
  phase: {
    /** 推进阶段（先跑门禁检查，Error 级失败则阻断并返回未推进的原状态；
     *  force=true 时复用已落库的门禁结果并强制推进，失败项保留为遗留问题） */
    advance(projectId: string, to: Phase, options?: { force?: boolean }): Promise<PhaseAdvanceResult | null>
    /** 双击阶段节点进入阶段，不删除或锁定后续阶段产物。 */
    enter(projectId: string, to: Phase): Promise<ChipProject | null>
    rollback(projectId: string, to: Phase): Promise<ChipProject | null>
    /** 仅运行门禁检查，不推进阶段。用于修复问题后重新验证 */
    gateCheck(projectId: string, to: Phase): Promise<GateCheckResult[] | null>
    /** 完成指定阶段对上游变更的响应。 */
    acknowledgeChange(projectId: string, phase: Phase, responseNote?: string): Promise<ChipProject | null>
    /** 用户明确跳过 VERIF/QA，直接进入仅用于快速面积评估的综合阶段 */
    fastTrackSynthesis(projectId: string): Promise<ChipProject | null>
    /** 完成最终综合阶段并将项目标记为完成 */
    completeProject(projectId: string): Promise<ChipProject | null>
    previewReset(projectId: string, phase: Phase, mode: PhaseResetMode): Promise<PhaseResetPreview>
    reset(projectId: string, phase: Phase, mode: PhaseResetMode, options?: { resetDownstream?: boolean }): Promise<PhaseResetResult>
  }
  eda: {
    /** 默认返回持久缓存；force=true 时重新扫描开发环境和 EDA 工具。 */
    detectTools(force?: boolean): Promise<ToolDetection[]>
    installBundle(id: string): Promise<ToolInstallJob>
    /** 一键安装缺失工具：立即返回编排任务（固定 id 'install-missing'），用 getInstallStatus 轮询 */
    installMissing(): Promise<ToolInstallJob>
    getInstallStatus(id: string): Promise<ToolInstallJob>
    openInstallPage(url: string): Promise<boolean>
    /** 使用 GTKWave 打开项目内的 VCD/FST 波形文件 */
    openWaveform(projectId: string, relPath: string): Promise<WaveformOpenResult>
    /** 用户侧环境自检（T6）：逐项执行最小端到端检查并返回 PASS/FAIL/跳过明细与修复指引 */
    runEnvironmentSelfCheck(): Promise<EnvSelfCheckReport>
  }
  python: {
    run(req: PythonRunRequest): Promise<PythonRunResult>
  }
  llm: {
    list(): Promise<LlmProviderConfig[]>
    upsert(config: LlmProviderConfig): Promise<LlmProviderConfig>
    /** 预置 Provider 不可删除，返回 false */
    delete(id: string): Promise<boolean>
    /** 测试 Provider 的 API Key 是否可用（调用 /models 端点，不消耗 token） */
    /** 测试当前表单配置，不要求预先保存 */
    test(config: LlmProviderConfig): Promise<import('./types/moonglass').LlmProviderTestResult>
  }
  agent: {
    /** 确保项目的 Agent 会话就绪（惰性启动 pi 进程；阶段变化时重置会话） */
    ensureSession(projectId: string): Promise<AgentSessionInfo>
    prompt(projectId: string, text: string, images?: ImageAttachment[]): Promise<void>
    abort(projectId: string): Promise<void>
    setModel(projectId: string, providerId: string, modelId: string): Promise<AgentSessionInfo>
    getMessages(projectId: string): Promise<AgentUiMessage[]>
    /** 只读窥视指定会话的消息（后台批次会话实时活动 / 历史批次回看）；会话不存在返回空数组 */
    getSessionMessages(projectId: string, sessionName: string): Promise<AgentUiMessage[]>
    /** 当前活动会话的 Token、费用和上下文窗口统计。 */
    getSessionStats(projectId: string): Promise<AgentSessionStats | null>
    /** 全部项目的会话活动聚合（项目列表页卡片徽标轮询）；只含有存活会话的项目 */
    getSessionActivity(): Promise<Record<string, ProjectSessionActivity>>
    /** 为当前会话所选模型自定义上下文窗口上限（Token，null 恢复自动判定）；按模型持久化，跨项目生效 */
    setContextWindowOverride(projectId: string, contextWindow: number | null): Promise<void>
    /** 创建平行会话（不关闭当前会话）。name 可选，默认自动生成 review-<时间戳> */
    resetSession(projectId: string, sessionName?: string): Promise<AgentSessionInfo>
    /** 开启任务粒度会话（M1）：成为前台会话，零历史继承，血缘指向前会话；
     *  title 为任务标题（生成 slug 与展示标签），firstPrompt 用于无标题时的 slug 兜底 */
    startTask(projectId: string, input?: { title?: string; firstPrompt?: string }): Promise<AgentSessionInfo>
    /** 使用 Pi 原生 compact 压缩当前上下文，保留关键摘要和会话文件。 */
    compactSession(projectId: string): Promise<AgentSessionInfo>
    /** 归档当前历史并以空白 session 重启；保留标签和模型，不携带旧上下文。 */
    restartSessionFresh(projectId: string): Promise<AgentSessionInfo>
    /** 列出项目所有可用会话 */
    listSessions(projectId: string): Promise<Array<{
      name: string
      file: string
      label: string
      messageCount: number
      modelLabel: string
      selectedModel: { providerId: string; modelId: string } | null
      isActive: boolean
      /** 会话进程仍在后台运行（如 VERIF 批次会话）；UI 据此区分"运行中可刷新"与"历史可回看" */
      isRunning: boolean
    }>>
    /** 切换到指定会话 */
    switchSession(projectId: string, sessionName: string): Promise<AgentSessionInfo>
    /** 关闭并删除平行会话；主会话不可关闭 */
    closeSession(projectId: string, sessionName: string): Promise<AgentSessionInfo>
    /** VERIF 批次编排（第 3 批）：派发单个批次会话执行指定场景，返回证据绑定的完成判定 */
    runVerifBatch(projectId: string, scenarioIds: string[], options?: { batchIndex?: number }): Promise<VerifBatchRunResult>
    /** VERIF 批次编排（第 3 批）：循环“选择下一批 → 派发批次会话”直至队列耗尽或熔断 */
    runVerifBatches(projectId: string, options?: { batchSize?: number; maxBatches?: number }): Promise<VerifBatchLoopResult>
    /** 停止 VERIF 批次编排：中止进行中的批次会话并不再派发新批次 */
    stopVerifBatches(projectId: string): Promise<void>
    /** 启动 VERIF 验证运行循环（批 2，仅 VERIF 阶段、同项目单循环）；状态读取走 fs.readJson + 既有 watch，不经 IPC */
    startVerifRunLoop(projectId: string, options?: VerifRunLoopStartOptions): Promise<void>
    pauseVerifRunLoop(projectId: string): Promise<void>
    /** 恢复：清暂停并重新推导续跑（paused-human/paused-breaker 态） */
    /** 恢复循环；可传 options 抬高预算上限（须严格大于当前消耗，计数不归零）；手动继续时墙钟开窗重置 */
    resumeVerifRunLoop(projectId: string, options?: VerifRunLoopStartOptions): Promise<void>
    stopVerifRunLoop(projectId: string): Promise<void>
    /** 循环决策层（批 3，§3.3）：工程师对挂起的 LLM 提案给出批准/否决，可附修改后的指令；
     *  批准后循环拾取执行（合法性校验不过 → 记 rejected 并抛错） */
    decideVerifRunDecision(projectId: string, decisionId: string, verdict: 'approved' | 'rejected', editedPrompt?: string): Promise<void>
    /** 模块级轻量 UT（MODULE-UT）：对 rtl/ 指定模块发起独立 UT 会话（probe 隔离，主循环互斥挂起）；
     *  同模块 UT 已在跑 / 模块不存在 / 非 VERIF 阶段 / 无可用 provider 时 reject */
    startModuleUt(projectId: string, moduleName: string): Promise<{ utId: string }>
    /** 复杂子系统：按契约/Stub 就绪度并行派发模块开发，实际合入仍走串行基线队列 */
    runSubsystemModuleDevelopment(projectId: string, options?: { moduleIds?: string[]; maxParallel?: number; detach?: boolean }): Promise<SubsystemDevelopmentRunResult>
    getSubsystemOverview(projectId: string): Promise<SubsystemOverview | null>
    integrateSubsystemModule(projectId: string, input: { moduleId: string; implVersion?: string; topRevision?: string; mode?: 'model' | 'real' }): Promise<IntegrationFlowResult>
    applySubsystemContractChange(projectId: string, input: SubsystemContractChangeInput): Promise<{ baselineId: string; affectedModuleIds: string[]; affectedCheckIds: string[] }>
    resolveSubsystemContractChange(projectId: string, input: { crId: string; baselineId: string }): Promise<IntegrationFlowResult>
    runSubsystemSignoff(projectId: string): Promise<SubsystemSignoffResult>
    runSubsystemPpa(projectId: string, input?: { moduleIds?: string[]; sdcFile?: string; targetLibrary?: string }): Promise<SubsystemPpaResult>
    configureSubsystemModuleSource(projectId: string, input: ConfigureSubsystemModuleSourceInput): Promise<ModuleUnit>
    openSubsystemModuleSession(projectId: string, moduleId: string): Promise<{ sessionName: string }>
    getProgressiveModulePlan(projectId: string): Promise<ProgressiveModulePlan>
    upsertProgressiveModule(projectId: string, input: ProgressiveModuleUpsertInput): Promise<ProgressiveModulePlan>
    removeProgressiveModule(projectId: string, moduleId: string): Promise<ProgressiveModulePlan>
    launchProgressiveModuleSession(projectId: string, moduleId: string, kind: ProgressiveModuleSessionKind): Promise<{ sessionName: string; prompt: string }>
    applyMixedModeVerif(projectId: string, modes: Record<string, ProgressiveVerifMode>): Promise<MixedModeVerifResult>
    dispatchDesignReview(projectId: string, type: DesignReviewType): Promise<DesignReviewControlState>
    acceptDesignReview(projectId: string, type: DesignReviewType): Promise<DesignReviewControlState>
    pauseDesignReview(projectId: string, type: DesignReviewType): Promise<DesignReviewControlState>
    resumeDesignReview(projectId: string, type: DesignReviewType): Promise<DesignReviewControlState>
    getDesignReviewControl(projectId: string, type: DesignReviewType): Promise<DesignReviewControlState>
    /** 订阅流式事件，返回退订函数 */
    onEvent(cb: (payload: AgentEventPayload) => void): () => void
  }
  integration: {
    exportPack(projectId: string, input?: ExportIntegrationPackInput): Promise<IntegrationPack>
    exportExternalPack(sourcePath: string, input?: ExportIntegrationPackInput): Promise<IntegrationPack>
    attachDependency(projectId: string, input: AttachIntegrationDependencyInput): Promise<IntegrationOverview>
    getOverview(projectId: string): Promise<IntegrationOverview>
    runSlice(projectId: string, input: RunIntegrationSliceInput): Promise<IntegrationSliceRunResult>
    runPpa(projectId: string, input?: RunIntegrationPpaInput): Promise<IntegrationPpaResult>
    runSignoff(projectId: string, input?: RunIntegrationPpaInput): Promise<IntegrationSignoffResult>
  }
  piChat: {
    getState(): Promise<PiChatStateSnapshot>
    createSession(input?: { title?: string; cwd?: string }): Promise<PiChatSessionSummary>
    selectSession(sessionId: string): Promise<PiChatStateSnapshot>
    renameSession(sessionId: string, title: string): Promise<PiChatSessionSummary>
    setCwd(sessionId: string, cwd: string): Promise<PiChatSessionSummary>
    chooseDirectory(): Promise<string | null>
    openDirectory(cwd: string): Promise<boolean>
    deleteSession(sessionId: string): Promise<PiChatStateSnapshot>
    getMessages(sessionId: string): Promise<AgentUiMessage[]>
    getStats(sessionId: string): Promise<AgentSessionStats | null>
    prompt(sessionId: string, text: string, images?: ImageAttachment[]): Promise<void>
    abort(sessionId: string): Promise<void>
    setModel(sessionId: string, providerId: string, modelId: string): Promise<PiChatSessionSummary>
    compact(sessionId: string): Promise<AgentSessionStats | null>
    onEvent(cb: (payload: PiChatEventPayload) => void): () => void
  }
  fs: {
    /** 项目工作目录的文件树 */
    tree(projectId: string): Promise<FileTreeNode[]>
    /** 读取文件内容（相对路径，超限截断；二进制/越界返回 null 或提示） */
    readFile(projectId: string, relPath: string): Promise<FileContentResult | null>
    /** 完整读取并在主进程解析项目内 JSON；供结构化数据视图使用，不走文件预览截断。 */
    readJson(projectId: string, relPath: string): Promise<unknown | null>
    /** 在项目工作区内写入 UTF-8 文本，用于托管报告和变更单。 */
    writeText(projectId: string, relPath: string, content: string): Promise<boolean>
    /** 读取验证环境与用例执行状态（环境是否搭建、已执行/未完成用例及 pass/fail）。 */
    verificationStatus(projectId: string): Promise<import('./types/moonglass').VerificationRunStatus>
    /**
     * 验证工作台结论快照：区分"记录通过"与"当前有效通过"，标注证据缺失/过期/待重验，
     * 并在缺少评估时给出 unknown 而不是"零 blocker 即就绪"。只读，不触发调度。
     */
    verificationWorkbench(projectId: string): Promise<import('./verification-workbench').VerificationWorkbenchSnapshot | null>
    /** 在系统默认程序中打开文件（如 .html 用浏览器、.xml 用浏览器/编辑器） */
    /** 在系统浏览器/默认程序中打开项目文件；路径必须相对项目工作区。 */
    openExternal(projectId: string, relPath: string): Promise<boolean>
    /** 开始监视项目 verification/ 目录（幂等、引用计数）；引擎产物/证据 JSON 变化时推送 VerificationChanged */
    watchVerification(projectId: string): Promise<void>
    /** 退订监视（引用计数归零才真正关闭 watcher） */
    unwatchVerification(projectId: string): Promise<void>
    /** 订阅 verification/ 变更推送，返回退订函数 */
    onVerificationChanged(cb: (payload: { projectId: string }) => void): () => void
    /** 开始监视工作区内单个文件（幂等、引用计数）；文件变化时推送 FileChanged */
    watchFile(projectId: string, relPath: string): Promise<void>
    /** 退订单文件监视（引用计数归零才真正关闭 watcher） */
    unwatchFile(projectId: string, relPath: string): Promise<void>
    /** 订阅单文件变更推送，返回退订函数 */
    onFileChanged(cb: (payload: { projectId: string; relPath: string }) => void): () => void
  }
  coverage: {
    /** 读取 verification/results/<scenario>/ 下的 Verilator 覆盖率明细（优先缓存，回退解析 coverage.dat） */
    detail(projectId: string, relResultDir: string): Promise<import('./types/moonglass').CoverageDetailResult | null>
  }
  processLibrary: {
    list(): Promise<ProcessLibraryRecord[]>
    catalog(): Promise<OpenProcessLibrary[]>
    chooseAndAdd(): Promise<ProcessLibraryRecord | null>
    download(catalogId: string): Promise<ProcessLibraryRecord>
    reindex(id: string): Promise<ProcessLibraryRecord>
    remove(id: string): Promise<boolean>
    openFolder(id: string): Promise<boolean>
  }
  ipLibrary: {
    list(): Promise<IpLibraryRecord[]>
    chooseDirectory(): Promise<string | null>
    addLocal(input: IpLibraryImportInput): Promise<IpLibraryRecord>
    reindex(id: string): Promise<IpLibraryRecord>
    enhance(id: string): Promise<IpLibraryRecord>
    remove(id: string): Promise<boolean>
    openFolder(id: string): Promise<boolean>
  }
  designBrowser: {
    listTops(projectId: string): Promise<Array<{
      name: string
      file: string
      recommended: boolean
      reason: 'manifest' | 'root-module' | 'candidate'
    }>>
    elaborate(projectId: string, topModule: string): Promise<DesignDatabase>
    getCached(projectId: string): Promise<{ database: DesignDatabase; rtlStale: boolean } | null>
    readSource(projectId: string, source: string): Promise<{ file: string; line: number; content: string }>
  }
  board: {
    /** 流程看板归一模型：阶段列 + 任务卡 + 尝试记录（只读视图，数据全部来自既有账本） */
    getBoardModel(projectId: string): Promise<BoardModel>
  }
}

declare global {
  interface Window {
    moonglass: MoonGlassApi
  }
}
