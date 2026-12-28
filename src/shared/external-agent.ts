/**
 * MoonGlass 外部 Agent 双向互联与项目级授权共享契约。
 *
 * 三端（主进程 / preload / 渲染进程）及外部协议（REST / MCP / A2A / SSE / WS / Webhook）
 * 统一以本文件类型为唯一事实源。
 */

import type { Phase } from './types/moonglass'

export type ExternalAgentScope =
  | 'project:read'
  | 'project:message'
  | 'project:trigger'
  | 'project:decide'
  | 'project:signoff'

export const EXTERNAL_AGENT_SCOPES: readonly ExternalAgentScope[] = [
  'project:read',
  'project:message',
  'project:trigger',
  'project:decide',
  'project:signoff'
] as const

export const EXTERNAL_AGENT_MAX_HOP_COUNT = 5

export type ExternalAgentPeerStatus = 'pending' | 'active' | 'paused' | 'revoked'
export type ExternalAgentCallbackMode = 'sse' | 'ws' | 'webhook' | 'hybrid'
export type ExternalAgentGrantTtl = 'session' | '7d' | '30d' | 'persistent'

export type ExternalAgentAction =
  | 'refresh_posture'
  | 'run_gate_check'
  | 'start_verif_loop'
  | 'pause_verif_loop'
  | 'resume_verif_loop'
  | 'stop_verif_loop'
  | 'run_verif_batch'
  | 'start_module_ut'
  | 'dispatch_design_review'
  | 'accept_design_review'
  | 'send_agent_prompt'
  | 'abort_agent'
  | 'decide_verif_proposal'
  | 'advance_phase'
  | 'approve_residual_risk'
  | 'complete_project'

export const EXTERNAL_AGENT_ACTIONS: readonly ExternalAgentAction[] = [
  'refresh_posture',
  'run_gate_check',
  'start_verif_loop',
  'pause_verif_loop',
  'resume_verif_loop',
  'stop_verif_loop',
  'run_verif_batch',
  'start_module_ut',
  'dispatch_design_review',
  'accept_design_review',
  'send_agent_prompt',
  'abort_agent',
  'decide_verif_proposal',
  'advance_phase',
  'approve_residual_risk',
  'complete_project'
] as const

export type ExternalAgentTaskStatus =
  | 'submitted'
  | 'working'
  | 'input-required'
  | 'completed'
  | 'failed'
  | 'canceled'

export type ExternalAgentInterruptStatus =
  | 'pending'
  | 'claimed'
  | 'resolved'
  | 'rejected'
  | 'escalated-to-human'
  | 'expired'
  | 'canceled'

export type ExternalAgentInterruptKind =
  | 'spec_gap_decision'
  | 'residual_risk_waiver'
  | 'verif_loop_breaker'
  | 'gate_failure_strategy'
  | 'budget_exhausted'
  | 'custom_question'

export interface ExternalAgentActorAudit {
  type: 'external-agent' | 'local-user'
  peerId?: string
  peerName?: string
  grantId?: string
  delegatedBy?: 'local-user'
}

export interface ExternalAgentCallbackConfig {
  mode: ExternalAgentCallbackMode
  webhookUrl?: string
  events?: string[]
}

export interface ExternalAgentHandshakeInput {
  protocolVersion?: string
  peer: {
    clientId: string
    name: string
    vendor?: string
    version?: string
    description?: string
    publicKeyFingerprint?: string
  }
  requestedProjects?: string[]
  requestedScopes?: ExternalAgentScope[]
  callback?: ExternalAgentCallbackConfig
}

export interface ExternalAgentPairingRequest {
  pairingId: string
  status: 'pending' | 'approved' | 'rejected' | 'expired'
  verificationCode: string
  remoteIp: string
  isRemoteHost: boolean
  peer: ExternalAgentHandshakeInput['peer']
  requestedProjects: string[]
  requestedScopes: ExternalAgentScope[]
  callback: ExternalAgentCallbackConfig
  createdAt: string
  expiresAt: string
  rejectionReason?: string
}

export interface ExternalAgentPairingApproveInput {
  pairingId: string
  projectIds: string[]
  scopes: ExternalAgentScope[]
  ttl: ExternalAgentGrantTtl
}

export interface ExternalAgentElevationRequest {
  elevationId: string
  peerId: string
  peerName: string
  projectId: string
  projectName: string
  requiredScope: ExternalAgentScope
  action?: ExternalAgentAction
  reason: string
  remoteIp: string
  isRemoteHost: boolean
  status: 'pending' | 'approved-once' | 'approved-grant' | 'rejected' | 'expired'
  createdAt: string
  expiresAt: string
}

export interface ExternalAgentGrantView {
  id: string
  peerId: string
  projectIds: string[]
  scopes: ExternalAgentScope[]
  ttl: ExternalAgentGrantTtl
  expiresAt: string | null
  grantedAt: string
  revokedAt: string | null
}

export interface ExternalAgentPeerView {
  id: string
  clientId: string
  name: string
  vendor: string
  version: string
  description: string
  publicKeyFingerprint: string
  remoteIp: string
  callbackMode: ExternalAgentCallbackMode
  webhookUrl: string | null
  subscribedEvents: string[]
  status: ExternalAgentPeerStatus
  online: boolean
  webhookFailureCount: number
  lastWebhookError: string | null
  lastSeenAt: string | null
  createdAt: string
  grant: ExternalAgentGrantView | null
}

export interface ExternalAgentTaskView {
  id: string
  peerId: string
  peerName?: string
  projectId: string
  action: ExternalAgentAction
  idempotencyKey: string | null
  correlationId: string
  hopCount: number
  status: ExternalAgentTaskStatus
  reason: string
  params: Record<string, unknown>
  result?: unknown
  error?: string
  createdAt: string
  updatedAt: string
}

export interface ExternalAgentInterruptOption {
  id: string
  label: string
  description?: string
}

export interface ExternalAgentInterruptView {
  id: string
  projectId: string
  projectName?: string
  phase?: Phase
  targetPeerIds: string[]
  kind: ExternalAgentInterruptKind
  blocking: boolean
  requiredScope: ExternalAgentScope
  title: string
  humanSummary: string
  options: ExternalAgentInterruptOption[]
  evidenceRefs: string[]
  fallbackPolicy: 'keep-pending-for-human' | 'fail-task'
  status: ExternalAgentInterruptStatus
  response?: {
    selectedOptionId?: string
    comment?: string
    editedPrompt?: string
    actor: ExternalAgentActorAudit
    respondedAt: string
  }
  resolvedBy?: string
  correlationId: string
  hopCount: number
  expiresAt: string
  createdAt: string
  resolvedAt: string | null
}

export interface ExternalAgentMessageView {
  id: string
  projectId: string
  direction: 'in' | 'out'
  peerId: string
  peerName: string
  deliveryMode: 'notify-ui' | 'inject-session' | 'outbound-push'
  priority: 'low' | 'normal' | 'high'
  title: string
  body: string
  evidenceRefs: string[]
  correlationId: string
  hopCount: number
  createdAt: string
}

export interface ExternalAgentEventEnvelope<T = unknown> {
  eventId: string
  type: string
  timestamp: string
  projectId: string | null
  projectName?: string
  phase?: Phase
  priority: 'low' | 'normal' | 'high'
  correlationId: string
  hopCount: number
  payload: T
}

export interface ExternalAgentAuditLogView {
  id: string
  peerId: string | null
  peerName: string | null
  grantId: string | null
  projectId: string | null
  direction: 'in' | 'out' | 'system'
  eventType: string
  actionOrScope: string
  outcome: 'ok' | 'denied' | 'error'
  summary: string
  createdAt: string
}

export interface ExternalAgentRoutingRule {
  id: string
  projectId: string
  phase: Phase | 'ALL'
  eventKind: 'all' | 'interrupt' | 'message' | 'task'
  peerId: string
  priority: number
  enabled: boolean
  createdAt: string
}

export interface ExternalAgentPostureSummary {
  projectId: string
  projectName: string
  currentPhase: Phase
  closureStatus: 'READY' | 'CONDITIONALLY_READY' | 'NOT_READY' | 'UNKNOWN'
  hasStaleEvidence: boolean
  stalePassedCount: number
  rtlHash: string
  plan: {
    closedIntents: number
    totalIntents: number
    closurePercent: number
    specCovered: number
    specTotal: number
  }
  issues: {
    defects: number
    decisions: number
    env: number
    stale: number
    topItems: Array<{ bucket: string; id: string; title: string; summary: string }>
  }
  blindSpots: {
    blocking: number
    total: number
    mutationScore: number | null
    mutationStatus: string
    weakOracles: number
    oracleConflicts: number
  }
  updatedAt: string
}

export interface ExternalAgentOverviewState {
  globalPaused: boolean
  peers: ExternalAgentPeerView[]
  pendingPairings: ExternalAgentPairingRequest[]
  pendingElevations: ExternalAgentElevationRequest[]
  routingRules: ExternalAgentRoutingRule[]
}
