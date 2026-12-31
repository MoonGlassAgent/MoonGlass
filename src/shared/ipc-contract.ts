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
  LlmProviderUpsertInput,
  LlmProviderView,
  MoonglassManagedEnvironmentInput,
  NormalizedCapabilityEvidence,
  Phase,
  PhaseStatus,
  PhaseCapabilityPlan,
  PhaseAdvanceResult,
  PostureView,
  ProjectMigrationResult,
  PhaseResetMode,
  PhaseResetPreview,
  PhaseResetResult,
  ProjectCreateInput,
  ProjectSessionActivity,
  ProjectCapabilityAdapterInput,
  ProjectCapabilityAdapterStatus,
  ProjectCapabilityEvidenceStatus,
  ProjectEnvironmentBinding,
  ProjectEnvironmentRole,
  PythonRunRequest,
  PythonRunResult,
  ToolDetection,
  ToolInstallJob,
  ToolInstallResult,
  UserEnvironmentApprovalMode,
  UserEnvironmentCapability,
  UserEnvironmentEvidenceStatus,
  UserEnvironmentProfile,
  UserEnvironmentProfileInput,
  UserEnvironmentRunRecord,
  VerifBatchLoopResult,
  VerifBatchRunResult,
  VerifRunLoopStartOptions,
  WaveformOpenResult
} from './types/moonglass'
import type { OpenProcessLibrary, ProcessLibraryRecord } from './types/moonglass'
import type { AppBootstrapState } from './app'
import type { WorkflowPackDefinition } from './workflow-pack'
import type { AppearanceState } from './appearance'
import type { ManagedRunEventPayload, ManagedRunSnapshot } from './managed-run'
import type { LicenseStatus } from './license'
import type { ChangeTransaction, ChangeTransactionEventPayload, ChangeTransactionStartInput } from './change-transaction'
import type { WorkspaceCheckpoint } from './checkpoint'
import type { DesignDatabase } from '@moonglass/design-browser-engine'
import type { ProjectActivitySummary } from './activity'
import type { IntegrationServerConfigPatch, IntegrationServerInfo } from './integration'
import type {
  ExternalAgentAuditLogView,
  ExternalAgentElevationRequest,
  ExternalAgentGrantTtl,
  ExternalAgentInterruptView,
  ExternalAgentMessageView,
  ExternalAgentOverviewState,
  ExternalAgentPairingApproveInput,
  ExternalAgentPairingRequest,
  ExternalAgentPeerView,
  ExternalAgentRoutingRule,
  ExternalAgentScope,
  ExternalAgentTaskView
} from './external-agent'
import type {
  AppNotificationPayload,
  NotificationEmitInput,
  NotificationPreferences,
  NotificationTarget
} from './notification'
import type {
  UserEnvironmentAnalysisDraft,
  UserEnvironmentAnalysisInput,
  UserEnvironmentAnalysisJob
} from './user-environment-analysis'
import type {
  PiChatEventPayload,
  PiChatL3Mode,
  PiChatRestartRequest,
  PiChatSessionSummary,
  PiChatStateSnapshot,
  PiChatWorkbenchChangedPayload
} from './pi-chat'
import type { PetContextMenuLabels, PetState, PetTrickEvent, PetTrickId } from './pet'
import type {
  ExternalPluginRecord,
  PluginPackageDirEntry,
  PluginUiPresentEvent,
  PluginUserConfigState
} from './plugin-contract'

export type BoardTaskStatus = 'success' | 'running' | 'needs-fix' | 'pending-human' | 'not-started'
export type BoardTaskKind =
  | 'batch'
  | 'rtl-fix'
  | 'design-review'
  | 'module-ut'
  | 'decision'
  | 'run-loop'
  | 'managed-step'
  | 'task-session'
  | 'gate-issue'
  | 'change-notice'
  | 'synthesis'
export type BoardAttemptVerdict = 'success' | 'failed' | 'no-evidence' | 'circuit-broken' | 'error' | 'running'
/** 流程置信度/证据分级 */
export type BoardConfidenceLevel = 'evidence-closed' | 'with-risk' | 'blocked' | 'neutral'
/** 能力路由来源：客户商业环境 / 内置开源回退 */
export type BoardRouteSource = 'commercial' | 'builtin'

export interface BoardTaskNavigation {
  /** 工作区主标签页 */
  tab?: 'chat' | 'verifrun'
  /** 目标会话名（跳转工作区时自动切换） */
  sessionName?: string
  /** 可查看或打开的证据相对路径列表 */
  evidencePaths?: string[]
}

export interface BoardTaskRelation {
  /** 因果关联类型 */
  relation: 'triggered-by' | 'fixes' | 'escalated-from' | 'decided-for'
  /** 关联任务卡 ID */
  targetTaskId: string
  /** 简短可读标签 */
  label: string
}

export interface BoardAttempt {
  index: number
  model: string
  verdict: BoardAttemptVerdict
  startedAt: string
  settledAt?: string
  note?: string
  /** 本次尝试关联的证据路径 */
  evidencePath?: string
}

export interface BoardTask {
  id: string
  kind: BoardTaskKind
  title: string
  phase: Phase
  status: BoardTaskStatus
  attempts: BoardAttempt[]
  /** 卡片正面展示的一行结论/状态摘要 */
  summary?: string
  /** 置信度/证据分级 */
  confidence?: BoardConfidenceLevel
  /** 置信度或风险说明 */
  confidenceNote?: string
  /** 执行路由来源（商业 EDA / 内置回退） */
  routeSource?: BoardRouteSource
  /** 动作直达目标与证据文件 */
  navigation?: BoardTaskNavigation
  /** 因果关联链路 */
  relations?: BoardTaskRelation[]
}

export interface BoardPhaseMetric {
  label: string
  value: string
}

export interface BoardPhaseSummary {
  phase: Phase
  status: PhaseStatus
  isCurrent: boolean
  /** 上游变更待响应标记 */
  changePending: boolean
  changeReason?: string
  /** 门禁检查统计 */
  gatePassed: number
  gateTotal: number
  gateFailedErrors: number
  /** 阶段置信度分级与说明 */
  confidence: BoardConfidenceLevel
  confidenceNote?: string
  /** 阶段核心产出指标 */
  metrics: BoardPhaseMetric[]
  tasks: BoardTask[]
}

export interface BoardOverviewSummary {
  pendingHumanCount: number
  runningCount: number
  needsFixCount: number
  successCount: number
  managedRun?: {
    running: boolean
    outcome: string
    currentPhase?: Phase
    endPhase: Phase
    startedAt: string
    reportPath?: string
  }
  runLoopBudget?: {
    state: string
    wave: string | null
    beats: number
    maxBeats: number
    tokensUsed: number
    maxTokens: number
    wallMinutesUsed: number
    maxWallMinutes: number
  }
}

export interface BoardModel {
  phases: BoardPhaseSummary[]
  overview: BoardOverviewSummary
  updatedAt: string
}

export const IPC = {
  Ui: {
    SetColorMode: 'ui:set-color-mode',
    AppearanceChanged: 'ui:appearance-changed',
    LocaleChanged: 'ui:locale-changed'
  },
  App: {
    BootstrapState: 'app:bootstrap-state',
    BootstrapChanged: 'app:bootstrap-changed'
  },
  License: {
    GetStatus: 'license:get-status',
    Import: 'license:import',
    ActivateOnline: 'license:activate-online',
    Changed: 'license:changed'
  },
  System: {
    ExportDiagnostics: 'system:export-diagnostics'
  },
  Checkpoint: {
    Save: 'checkpoint:save',
    List: 'checkpoint:list',
    Diff: 'checkpoint:diff',
    Restore: 'checkpoint:restore'
  },
  ManagedRun: {
    Start: 'managed-run:start',
    Stop: 'managed-run:stop',
    Status: 'managed-run:status',
    Event: 'managed-run:event'
  },
  ChangeTransaction: {
    Get: 'change-transaction:get',
    Start: 'change-transaction:start',
    Refresh: 'change-transaction:refresh',
    MarkNonFunctional: 'change-transaction:mark-non-functional',
    VerifyStep: 'change-transaction:verify-step',
    Rollback: 'change-transaction:rollback',
    Close: 'change-transaction:close',
    Event: 'change-transaction:event'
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
    GenerateDashboard: 'project:generate-dashboard',
    DashboardSnapshot: 'project:dashboard-snapshot',
    GetModelPolicy: 'project:get-model-policy',
    SetModelPolicy: 'project:set-model-policy',
    ReconcileArtifacts: 'project:reconcile-artifacts',
    PromoteToSignoff: 'project:promote-to-signoff',
    Changed: 'project:changed'
  },
  Activity: {
    Summary: 'activity:summary'
  },
  Board: {
    GetModel: 'board:get-model'
  },
  Posture: {
    View: 'posture:view',
    GetPanelData: 'posture:get-panel-data',
    Refresh: 'posture:refresh',
    ApproveResidualRisk: 'posture:approve-residual-risk',
    RevokeApproval: 'posture:revoke-approval',
    ApproveScenarioWaiver: 'posture:approve-scenario-waiver'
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
  UserEnvironment: {
    List: 'user-environment:list',
    Upsert: 'user-environment:upsert',
    Scaffold: 'user-environment:scaffold',
    Delete: 'user-environment:delete',
    Run: 'user-environment:run',
    Runs: 'user-environment:runs',
    Evidence: 'user-environment:evidence',
    Bindings: 'user-environment:bindings',
    Bind: 'user-environment:bind',
    BindWhole: 'user-environment:bind-whole',
    BindPhase: 'user-environment:bind-phase',
    BindPhaseCapability: 'user-environment:bind-phase-capability',
    PhaseCapabilityPlan: 'user-environment:phase-capability-plan',
    Adapter: 'user-environment:adapter',
    SaveAdapter: 'user-environment:save-adapter',
    ApproveAdapter: 'user-environment:approve-adapter',
    RunCapability: 'user-environment:run-capability',
    ProjectEvidence: 'user-environment:project-evidence',
    StartAnalysis: 'user-environment:start-analysis',
    GetAnalysis: 'user-environment:get-analysis',
    AbortAnalysis: 'user-environment:abort-analysis',
    ApplyAnalysis: 'user-environment:apply-analysis',
    SetApprovalMode: 'user-environment:set-approval-mode'
  },
  Integration: {
    Info: 'integration:info',
    UpdateConfig: 'integration:update-config',
    RotateToken: 'integration:rotate-token'
  },
  ExternalAgent: {
    GetState: 'external-agent:get-state',
    ApprovePairing: 'external-agent:approve-pairing',
    RejectPairing: 'external-agent:reject-pairing',
    ApproveElevation: 'external-agent:approve-elevation',
    RejectElevation: 'external-agent:reject-elevation',
    UpdateGrant: 'external-agent:update-grant',
    PausePeer: 'external-agent:pause-peer',
    ResumePeer: 'external-agent:resume-peer',
    RevokePeer: 'external-agent:revoke-peer',
    SetGlobalPaused: 'external-agent:set-global-paused',
    ListTasks: 'external-agent:list-tasks',
    ListInterrupts: 'external-agent:list-interrupts',
    ResolveInterrupt: 'external-agent:resolve-interrupt',
    ListMessages: 'external-agent:list-messages',
    SendMessage: 'external-agent:send-message',
    ListAuditLogs: 'external-agent:list-audit-logs',
    UpsertRoutingRule: 'external-agent:upsert-routing-rule',
    DeleteRoutingRule: 'external-agent:delete-routing-rule',
    PairingRequested: 'external-agent:pairing-requested',
    ElevationRequested: 'external-agent:elevation-requested',
    StateChanged: 'external-agent:state-changed',
    MessageReceived: 'external-agent:message-received'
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
    /** 流式事件有序批次信封（AgentEventPayload[]），preload 内展开分发保持 onEvent 契约不变 */
    EventBatch: 'agent:event-batch',
    ListSessions: 'agent:list-sessions',
    SwitchSession: 'agent:switch-session',
    CloseSession: 'agent:close-session',
    RequestDesignReview: 'agent:request-design-review',
    AcceptDesignReview: 'agent:accept-design-review',
    PauseDesignReviewLoop: 'agent:pause-design-review-loop',
    ResumeDesignReviewLoop: 'agent:resume-design-review-loop',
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
    GetVerifAutonomyPolicy: 'agent:get-verif-autonomy-policy',
    SetVerifAutonomyPolicy: 'agent:set-verif-autonomy-policy',
    ListAutoDecisions: 'agent:list-auto-decisions',
    RevokeAutoDecision: 'agent:revoke-auto-decision',
    /** 模块级轻量 UT（MODULE-UT）：发起指定模块的独立 UT 会话；锁账本 verification/results/ut-sessions.json */
    StartModuleUt: 'agent:start-module-ut',
    /** 主进程托管子 Agent：列举当前项目的子 Agent 实例（含运行中与已完成） */
    ListSubagents: 'agent:list-subagents',
    /** 主进程托管子 Agent：中止并关闭指定子 Agent */
    StopSubagent: 'agent:stop-subagent'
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
    VerificationChanged: 'verification:changed'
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
  Notification: {
    GetPreferences: 'notification:get-preferences',
    UpdatePreferences: 'notification:update-preferences',
    /** 渲染端上报通知事件（如一键托管结束），统一经主进程 NotificationService 分发 */
    Emit: 'notification:emit',
    /** 设置页测试通知（同时验证系统桌面通知与应用内弹窗） */
    Test: 'notification:test',
    /** 主进程 → 渲染进程：应用内弹窗通知（send，非 invoke） */
    Event: 'notification:event',
    /** 主进程 → 渲染进程：点击系统桌面通知后跳转到目标项目/页签/会话（send，非 invoke） */
    Navigate: 'notification:navigate'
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
    SetFreeMode: 'pi-chat:set-free-mode',
    SetL3: 'pi-chat:set-l3',
    RespondRestart: 'pi-chat:respond-restart',
    RespondControlAction: 'pi-chat:respond-control-action',
    Event: 'pi-chat:event',
    WorkbenchChanged: 'pi-chat:workbench-changed',
    RestartRequested: 'pi-chat:restart-requested'
  },
  Pet: {
    /** 读取桌面宠物开关状态 */
    GetState: 'pet:get-state',
    /** 开启或关闭桌面宠物（持久化并即时显隐） */
    SetEnabled: 'pet:set-enabled',
    /** 主进程 → 主窗口：桌面宠物开关状态变更（send，非 invoke） */
    StateChanged: 'pet:state-changed',
    /** 开始拖拽宠物窗口（主进程按全局光标位置移动窗口） */
    BeginDrag: 'pet:begin-drag',
    /** 结束拖拽并保存窗口位置 */
    EndDrag: 'pet:end-drag',
    /** 显示并聚焦 MoonGlass 主窗口 */
    ShowMainWindow: 'pet:show-main-window',
    /** 弹出宠物右键菜单（文案由渲染端 i18n 提供） */
    ShowContextMenu: 'pet:show-context-menu',
    /** 将宠物重置回主显示器右下角 */
    ResetPosition: 'pet:reset-position',
    /** 主进程 → 宠物窗口：让宠物说一句话（send，非 invoke） */
    SayLine: 'pet:say-line',
    /** 宠物渲染端 → 主进程：请求播放整活动作（支持 'random'） */
    StartTrick: 'pet:start-trick',
    /** 主进程 → 宠物窗口：开始播放整活动作（send，非 invoke） */
    PlayTrick: 'pet:play-trick',
    /** 主进程 → 宠物窗口：打断并停止整活动作（send，非 invoke） */
    StopTrick: 'pet:stop-trick'
  },
  Plugin: {
    List: 'plugin:list',
    GetConfig: 'plugin:get-config',
    SetEnabled: 'plugin:set-enabled',
    UpdateOrder: 'plugin:update-order',
    UpdateSettings: 'plugin:update-settings',
    SetStagePreset: 'plugin:set-stage-preset',
    ListExternal: 'plugin:list-external',
    ChooseInstallDir: 'plugin:choose-install-dir',
    InstallFromDir: 'plugin:install-from-dir',
    Uninstall: 'plugin:uninstall',
    CallMcpTool: 'plugin:call-mcp-tool',
    GetLogs: 'plugin:get-logs',
    ListWorkflowPacks: 'plugin:list-workflow-packs',
    /** 主进程 → 所有渲染窗口：外部插件安装、启停或运行状态变更（send，非 invoke） */
    OnExternalChanged: 'plugin:external-changed',
    /** 主进程 → 所有渲染窗口：插件用户配置已变更（send，非 invoke） */
    OnChanged: 'plugin:changed',
    /** 主进程 → 渲染窗口：Agent 请求只读呈现插件卡片/画布（send，非 invoke） */
    OnUiPresent: 'plugin:ui-present'
  }
} as const

/** preload 暴露给渲染进程的 API 形状 */
export interface MoonGlassApi {
  ui: {
    setColorMode(mode: 'light' | 'dark' | 'system'): Promise<void>
    reportAppearance(state: AppearanceState): Promise<void>
    onLocaleChanged?(cb: (locale: 'zh-CN' | 'en') => void): () => void
  }
  app: {
    getBootstrapState(): Promise<AppBootstrapState>
    onBootstrapChanged(cb: (state: AppBootstrapState) => void): () => void
  }
  plugin: {
    /** 扫描外部插件安装目录（Stage 1 仅返回目录元信息，不加载代码） */
    list(): Promise<PluginPackageDirEntry[]>
    getConfig(): Promise<PluginUserConfigState>
    setEnabled(pluginId: string, enabled: boolean): Promise<PluginUserConfigState>
    updateOrder(pluginIds: string[]): Promise<PluginUserConfigState>
    updateSettings(pluginId: string, settings: Record<string, unknown>): Promise<PluginUserConfigState>
    /** pluginIds 传 null 时清除该阶段的自定义预设 */
    setStagePreset(phase: Phase, pluginIds: string[] | null): Promise<PluginUserConfigState>
    onChanged(cb: (state: PluginUserConfigState) => void): () => void
    onUiPresent(cb: (event: PluginUiPresentEvent) => void): () => void
    listExternal(): Promise<ExternalPluginRecord[]>
    chooseInstallDir(): Promise<string | null>
    installFromDir(sourceDir: string): Promise<ExternalPluginRecord>
    uninstall(pluginId: string): Promise<void>
    callMcpTool(pluginId: string, toolName: string, args?: Record<string, unknown>): Promise<unknown>
    getLogs(pluginId: string): Promise<string[]>
    listWorkflowPacks(): Promise<WorkflowPackDefinition[]>
    onExternalChanged(cb: (records: ExternalPluginRecord[]) => void): () => void
  }
  pet: {
    /** 读取桌面宠物当前开关状态 */
    getState(): Promise<PetState>
    /** 开启或关闭桌面宠物 */
    setEnabled(enabled: boolean): Promise<PetState>
    /** 订阅桌面宠物开关状态变更，返回退订函数 */
    onStateChanged(cb: (state: PetState) => void): () => void
    /** 开始拖拽宠物窗口 */
    beginDrag(): Promise<void>
    /** 结束拖拽并保存位置 */
    endDrag(): Promise<void>
    /** 显示并聚焦 MoonGlass 主窗口 */
    showMainWindow(): Promise<void>
    /** 弹出宠物右键菜单，文案由渲染端 i18n 提供 */
    showContextMenu(labels: PetContextMenuLabels): Promise<void>
    /** 重置宠物到主显示器右下角 */
    resetPosition(): Promise<void>
    /** 订阅"说句话"指令，返回退订函数 */
    onSayLine(cb: (line?: string) => void): () => void
    /** 请求播放一个互动动作（'random' 由主进程随机挑选） */
    playTrick(trick: PetTrickId | 'random'): Promise<void>
    /** 订阅开始播放动作指令，返回退订函数 */
    onPlayTrick(cb: (event: PetTrickEvent) => void): () => void
    /** 订阅动作被打断指令，返回退订函数 */
    onStopTrick(cb: () => void): () => void
  }
  license?: {
    getStatus(): Promise<LicenseStatus>
    importLicense(): Promise<LicenseStatus | null>
    activateOnline(activationKey: string): Promise<LicenseStatus>
    onChanged(cb: (status: LicenseStatus) => void): () => void
  }
  system: {
    exportDiagnostics(projectId?: string): Promise<string | null>
  }
  checkpoint: {
    save(projectId: string, tag?: string, options?: { initialize?: boolean }): Promise<WorkspaceCheckpoint>
    list(projectId: string): Promise<WorkspaceCheckpoint[]>
    diff(projectId: string, ref: string): Promise<string>
    restore(projectId: string, ref: string): Promise<WorkspaceCheckpoint>
  }
  managedRun: {
    start(projectId: string, endPhase: Phase): Promise<ManagedRunSnapshot>
    stop(projectId: string): Promise<ManagedRunSnapshot | null>
    status(projectId: string): Promise<ManagedRunSnapshot | null>
    onEvent(cb: (payload: ManagedRunEventPayload) => void): () => void
  }
  changeTransaction: {
    get(projectId: string): Promise<ChangeTransaction | null>
    start(projectId: string, input: ChangeTransactionStartInput): Promise<ChangeTransaction>
    refresh(projectId: string): Promise<ChangeTransaction | null>
    markNonFunctional(projectId: string): Promise<ChangeTransaction | null>
    verifyStep(projectId: string, phase: Phase, responseNote?: string): Promise<{ transaction: ChangeTransaction | null; verified: boolean; reason?: string }>
    rollback(projectId: string): Promise<ChangeTransaction | null>
    close(projectId: string): Promise<ChangeTransaction | null>
    onEvent(cb: (payload: ChangeTransactionEventPayload) => void): () => void
  }
  project: {
    list(): Promise<ChipProject[]>
    create(input: ProjectCreateInput): Promise<ChipProject>
    analyzeDirectory(path: string): Promise<import('./types/moonglass').ProjectImportAssessment>
    chooseDirectory(): Promise<string | null>
    get(id: string): Promise<ChipProject | null>
    update(id: string, patch: Partial<Pick<ChipProject, 'name' | 'description'>>): Promise<ChipProject | null>
    delete(id: string): Promise<boolean>
    migrate(id: string, destinationPath: string): Promise<ProjectMigrationResult>
    generateDashboard(id: string): Promise<{ path: string; generatedAt: string; opened: boolean }>
    /** 应用内项目状态看板：Overview 与活动账本同源快照，不打开外部浏览器 */
    dashboardSnapshot(id: string): Promise<import('./project-dashboard').ProjectDashboardSnapshot>
    /** 项目级角色模型首选；空 assignments 表示全部跟随统一模型 */
    getModelPolicy(id: string): Promise<import('./model-policy').ProjectModelPolicy>
    setModelPolicy(id: string, policy: import('./model-policy').ProjectModelPolicy): Promise<import('./model-policy').ProjectModelPolicy>
    /** 阶段产物漂移对账：返回记录已完成但产物已全部从磁盘消失的阶段清单 */
    reconcileArtifacts(projectId: string): Promise<ArtifactDriftEntry[]>
    /** 一键将快速模式项目升格为正式交付/签核模式，增量审计并保留全部已有产物 */
    promoteToSignoff(projectId: string): Promise<import('./types/moonglass').SignoffPromotionResult>
    onChanged(cb: (payload: { projectId: string }) => void): () => void
  }
  activity: {
    summary(projectId: string): Promise<ProjectActivitySummary>
  }
  board: {
    /** 只读流程看板模型；渲染端不直接读取项目账本 */
    getBoardModel(projectId: string): Promise<BoardModel>
  }
  posture: {
    view(projectId: string): Promise<PostureView>
    /** 可选聚合接口：一次 IPC 返回 view、runStatus 与面板全部结构化 JSON；未提供时调用方回退旧接口 */
    getPanelData?(projectId: string, options?: { refresh?: boolean }): Promise<import('./types/moonglass').PosturePanelData>
    refresh(projectId: string): Promise<PostureView>
    approveResidualRisk(projectId: string, input: { riskId: string; approver: string; rationale: string }): Promise<PostureView>
    revokeApproval?(projectId: string, riskId: string, options?: { reason?: string }): Promise<PostureView>
    approveScenarioWaiver?(projectId: string, input: { scenarioId: string; approver: string; rationale: string }): Promise<PostureView>
  }
  phase: {
    /** 推进阶段（默认 Error 级失败阻断；blockOnIssues=true 时任何未通过项均先阻断，
     *  供手动操作确认；force=true 时复用已落库结果并带遗留问题推进） */
    advance(projectId: string, to: Phase, options?: { force?: boolean; blockOnIssues?: boolean }): Promise<PhaseAdvanceResult | null>
    /** 双击阶段节点进入阶段，不删除或锁定后续阶段产物。 */
    enter(projectId: string, to: Phase): Promise<ChipProject | null>
    rollback(projectId: string, to: Phase): Promise<ChipProject | null>
    /** 仅运行门禁检查，不推进阶段。用于修复问题后重新验证 */
    gateCheck(projectId: string, to: Phase): Promise<GateCheckResult[] | null>
    /** 完成指定阶段对上游变更的响应。 */
    acknowledgeChange(projectId: string, phase: Phase, responseNote?: string): Promise<ChipProject | null>
    /** 用户明确跳过 VERIF/QA，直接进入仅用于快速面积评估的综合阶段 */
    fastTrackSynthesis(projectId: string): Promise<ChipProject | null>
    /** 完成最终综合阶段并将项目标记为完成（默认门禁未通过时阻断并返回明细；force=true 时带遗留项强制完成） */
    completeProject(projectId: string, options?: { force?: boolean }): Promise<PhaseAdvanceResult | null>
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
  userEnvironment: {
    list(): Promise<UserEnvironmentProfile[]>
    upsert(input: UserEnvironmentProfileInput): Promise<UserEnvironmentProfile>
    scaffold(input: MoonglassManagedEnvironmentInput): Promise<UserEnvironmentProfile>
    delete(id: string): Promise<boolean>
    run(id: string, capability: UserEnvironmentCapability): Promise<UserEnvironmentRunRecord>
    runs(id: string, limit?: number): Promise<UserEnvironmentRunRecord[]>
    evidence(id: string, capability: UserEnvironmentCapability): Promise<UserEnvironmentEvidenceStatus>
    bindings(): Promise<ProjectEnvironmentBinding[]>
    /** 不传 capability 时设置整角色默认画像；传入 capability 时仅覆盖该能力，null/空 profileId 表示该能力明确不绑定 */
    bind(projectId: string, role: ProjectEnvironmentRole, profileId?: string, capability?: UserEnvironmentCapability): Promise<ProjectEnvironmentBinding>
    /** 整角色绑定并清理该角色的按能力覆盖，供简化设置页使用 */
    bindWhole(projectId: string, role: ProjectEnvironmentRole, profileId?: string): Promise<ProjectEnvironmentBinding>
    /** 项目级阶段环境绑定；空 profileId 表示取消该阶段覆盖 */
    bindPhase(projectId: string, phase: Phase, profileId?: string): Promise<ProjectEnvironmentBinding>
    /** 阶段内按能力绑定环境；空 profileId 表示取消该能力覆盖 */
    bindPhaseCapability(projectId: string, phase: Phase, capability: UserEnvironmentCapability, profileId?: string): Promise<ProjectEnvironmentBinding>
    phaseCapabilityPlan(projectId: string, phase: Phase): Promise<PhaseCapabilityPlan>
    adapter(projectId: string, capability: UserEnvironmentCapability, phase?: Phase): Promise<ProjectCapabilityAdapterStatus | null>
    saveAdapter(projectId: string, profileId: string, input: ProjectCapabilityAdapterInput): Promise<ProjectCapabilityAdapterStatus>
    approveAdapter(projectId: string, capability: UserEnvironmentCapability, expectedAdapterHash: string): Promise<ProjectCapabilityAdapterStatus>
    runCapability(projectId: string, profileId: string, phase: Phase, capability: UserEnvironmentCapability): Promise<NormalizedCapabilityEvidence>
    projectEvidence(projectId: string, phase: Phase, capability: UserEnvironmentCapability): Promise<ProjectCapabilityEvidenceStatus>
    startAnalysis(input: UserEnvironmentAnalysisInput): Promise<UserEnvironmentAnalysisJob>
    getAnalysis(id: string): Promise<UserEnvironmentAnalysisJob>
    abortAnalysis(id: string): Promise<UserEnvironmentAnalysisJob>
    applyAnalysis(input: { profileId?: string; draft: UserEnvironmentAnalysisDraft }): Promise<UserEnvironmentProfile>
    setApprovalMode(profileId: string, approvalMode: UserEnvironmentApprovalMode): Promise<UserEnvironmentProfile>
  }
  integration: {
    info(): Promise<IntegrationServerInfo>
    updateConfig(patch: IntegrationServerConfigPatch): Promise<IntegrationServerInfo>
    rotateToken(): Promise<IntegrationServerInfo>
  }
  externalAgent: {
    getState(): Promise<ExternalAgentOverviewState>
    approvePairing(input: ExternalAgentPairingApproveInput): Promise<ExternalAgentPeerView>
    rejectPairing(pairingId: string, reason?: string): Promise<void>
    approveElevation(elevationId: string, mode: 'once' | 'grant'): Promise<void>
    rejectElevation(elevationId: string, reason?: string): Promise<void>
    updateGrant(peerId: string, input: { projectIds: string[]; scopes: ExternalAgentScope[]; ttl?: ExternalAgentGrantTtl }): Promise<ExternalAgentPeerView>
    pausePeer(peerId: string): Promise<ExternalAgentPeerView>
    resumePeer(peerId: string): Promise<ExternalAgentPeerView>
    revokePeer(peerId: string): Promise<void>
    setGlobalPaused(paused: boolean): Promise<boolean>
    listTasks(projectId?: string, limit?: number): Promise<ExternalAgentTaskView[]>
    listInterrupts(projectId?: string): Promise<ExternalAgentInterruptView[]>
    resolveInterrupt(interruptId: string, input: { selectedOptionId?: string; comment?: string; editedPrompt?: string }): Promise<ExternalAgentInterruptView>
    listMessages(projectId: string, limit?: number): Promise<ExternalAgentMessageView[]>
    sendMessage(projectId: string, input: { peerId?: string; title: string; body: string; priority?: 'low' | 'normal' | 'high'; evidenceRefs?: string[] }): Promise<ExternalAgentMessageView>
    listAuditLogs(filter?: { peerId?: string; projectId?: string; limit?: number }): Promise<ExternalAgentAuditLogView[]>
    upsertRoutingRule(input: { id?: string; projectId: string; phase: Phase | 'ALL'; eventKind: 'all' | 'interrupt' | 'message' | 'task'; peerId: string; priority?: number; enabled?: boolean }): Promise<ExternalAgentRoutingRule>
    deleteRoutingRule(ruleId: string): Promise<void>
    onPairingRequested(cb: (req: ExternalAgentPairingRequest) => void): () => void
    onElevationRequested(cb: (req: ExternalAgentElevationRequest) => void): () => void
    onStateChanged(cb: () => void): () => void
    onMessageReceived(cb: (msg: ExternalAgentMessageView) => void): () => void
  }
  python: {
    run(req: PythonRunRequest): Promise<PythonRunResult>
  }
  llm: {
    list(): Promise<LlmProviderView[]>
    upsert(config: LlmProviderUpsertInput): Promise<LlmProviderView>
    /** 预置 Provider 不可删除，返回 false */
    delete(id: string): Promise<boolean>
    /** 测试 Provider 的 API Key 是否可用（调用 /models 端点，不消耗 token） */
    /** 测试当前表单配置，不要求预先保存 */
    test(config: LlmProviderUpsertInput): Promise<import('./types/moonglass').LlmProviderTestResult>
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
    /** 手动派发独立设计审查会话，按实际发现清单计算下一轮 */
    requestDesignReview(projectId: string): Promise<void>
    /** 逐条分析当前 pending major/minor 审查意见，修复有效问题、误报写 waived，保留无法确定项 */
    acceptDesignReview(projectId: string): Promise<void>
    /** 当前 Review/Fix 收尾后暂停 ARCH/RTL 自动迭代，不中断正在执行的会话 */
    pauseDesignReviewLoop(projectId: string, phase: 'ARCH' | 'RTL'): Promise<void>
    /** 从原实现会话继续处理 pendingMajor；进程已关闭时从原会话文件恢复 */
    resumeDesignReviewLoop(projectId: string, phase: 'ARCH' | 'RTL'): Promise<void>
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
    /** 读取/更新 VERIF 决策策略（smart-default / advisor），切回智能默认立即清扫并续跑 llm-decision-pending */
    getVerifAutonomyPolicy?(projectId: string): Promise<import('./verif-autonomy-policy').VerifAutonomyPolicyConfig & { effectivePolicy: import('./verif-autonomy-policy').VerifDecisionPolicy }>
    setVerifAutonomyPolicy?(projectId: string, input: Partial<import('./verif-autonomy-policy').VerifAutonomyPolicyConfig> | import('./verif-autonomy-policy').VerifDecisionPolicy): Promise<import('./verif-autonomy-policy').VerifAutonomyPolicyConfig & { effectivePolicy: import('./verif-autonomy-policy').VerifDecisionPolicy }>
    listAutoDecisions?(projectId: string, options?: { limit?: number; includeRevoked?: boolean }): Promise<import('./verif-autonomy-policy').AutoDecisionRecord[]>
    revokeAutoDecision?(projectId: string, dedupeKey: string): Promise<import('./verif-autonomy-policy').AutoDecisionRecord>
    /** 模块级轻量 UT（MODULE-UT）：对 rtl/ 指定模块发起独立 UT 会话（probe 隔离，主循环互斥挂起）；
     *  同模块 UT 已在跑 / 模块不存在 / 非 VERIF 阶段 / 无可用 provider 时 reject */
    startModuleUt(projectId: string, moduleName: string): Promise<{ utId: string }>
    /** 列举当前项目的主进程托管子 Agent（支持 UI 实时监控与点击窥视） */
    listSubagents(projectId: string): Promise<import('./types/moonglass').SubagentRecord[]>
    /** 中止并释放指定子 Agent */
    stopSubagent(projectId: string, subagentId: string): Promise<boolean>
    /** 订阅流式事件，返回退订函数 */
    onEvent(cb: (payload: AgentEventPayload) => void): () => void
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
  }
  coverage: {
    /** 读取回归的 Verilator 或客户环境 URG 覆盖率明细 */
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
  notification: {
    getPreferences(): Promise<NotificationPreferences>
    updatePreferences(patch: Partial<NotificationPreferences>): Promise<NotificationPreferences>
    emit(input: NotificationEmitInput): Promise<void>
    test(): Promise<{ desktopSupported: boolean; desktopSent: boolean; inAppSent: boolean }>
    onEvent(cb: (payload: AppNotificationPayload) => void): () => void
    onNavigate(cb: (target: NotificationTarget) => void): () => void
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
    setFreeMode(freeMode: boolean): Promise<PiChatStateSnapshot>
    setL3(enabled: boolean, mode?: PiChatL3Mode): Promise<PiChatStateSnapshot>
    respondRestart(id: string, approved: boolean): Promise<PiChatStateSnapshot>
    respondControlAction(approvalId: string, approved: boolean): Promise<void>
    onEvent(cb: (payload: PiChatEventPayload) => void): () => void
    onWorkbenchChanged(cb: (payload: PiChatWorkbenchChangedPayload) => void): () => void
    onRestartRequested(cb: (request: PiChatRestartRequest) => void): () => void
  }
}

declare global {
  interface Window {
    moonglass: MoonGlassApi
  }
}
