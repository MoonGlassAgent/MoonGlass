import type { Phase, ProjectPendingActions, UserEnvironmentCapability, UserEnvironmentEvidenceStatus, UserEnvironmentMode } from './types/moonglass'

export type IntegrationOverallStatus = 'active' | 'blocked' | 'waiting-human' | 'completed' | 'idle'

export interface IntegrationProjectSummary {
  projectId: string
  name: string
  currentPhase: Phase
  overallStatus: IntegrationOverallStatus
  completedPhases: number
  totalPhases: 6
  running: boolean
  pendingActions: ProjectPendingActions | null
  updatedAt: string
}

export interface IntegrationGateFailure {
  phase: Phase
  checkId: string
  checkName: string
  severity: 'error' | 'warning' | 'info'
  message: string
}

export interface IntegrationVerificationSummary {
  evidenceStatus: 'current' | 'stale' | 'missing' | 'unknown'
  validPassed: number
  total: number | null
  needsRevalidation: number
  failed: number
  signoffStatus: 'not-ready' | 'conditional' | 'review' | 'unknown'
  blockers: string[]
  warnings: string[]
}

export interface IntegrationEnvironmentSummary {
  developmentProfileId?: string
  signoffProfileId?: string
  phaseProfiles?: Partial<Record<Phase, string>>
  phaseCapabilities?: Partial<Record<Phase, Partial<Record<UserEnvironmentCapability, string>>>>
  mode?: UserEnvironmentMode
  capabilities: Partial<Record<UserEnvironmentCapability, {
    profileId: string
    status: UserEnvironmentEvidenceStatus['status']
    inputHash: string | null
    runId?: string
  }>>
}

export interface IntegrationProjectProgress extends IntegrationProjectSummary {
  phases: Record<Phase, {
    status: string
    gateFailures: IntegrationGateFailure[]
  }>
  verification: IntegrationVerificationSummary
  environment: IntegrationEnvironmentSummary
}

export interface IntegrationEvidenceArtifact {
  name: string
  sizeBytes: number
  sha256: string
}

export interface IntegrationEvidenceRun {
  runId: string
  capability: UserEnvironmentCapability
  mode: UserEnvironmentMode
  passed: boolean
  inputHash: string | null
  startedAt: string
  finishedAt: string
  artifacts: IntegrationEvidenceArtifact[]
  manifestRef: string
}

export interface IntegrationServerConfigPatch {
  /** 自定义监听 IP（IPv4 或 IPv6，如 127.0.0.1、0.0.0.0 或本机网卡 IP） */
  host?: string
  /** 自定义监听端口（1–65535，默认 32100） */
  port?: number
}

export interface IntegrationServerInfo {
  readOnly: true
  /** 当前实际监听的 IP 地址 */
  host: string
  /** 已保存的期望监听 IP（启动回退时可能与 host 不同） */
  configuredHost: string
  /** 当前实际监听端口 */
  port: number
  /** 已保存的期望监听端口（启动回退时可能与 port 不同） */
  configuredPort: number
  /** 可快速选择的本机监听 IP 列表 */
  availableHosts: string[]
  /** 启动绑定自定义 IP/端口失败并回退时的提示 */
  listenWarning?: string
  restBaseUrl: string
  mcpUrl: string
  agentCardUrl?: string
  handshakeUrl?: string
  eventsSseUrl?: string
  eventsWsUrl?: string
  token: string
}
