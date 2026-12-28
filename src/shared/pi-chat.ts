import type { AgentStreamEvent } from './types/moonglass'

export type PiChatDeploymentMode = 'source' | 'packaged'
export type PiChatL3Mode = 'direct' | 'branch' | 'worktree'

export interface PiChatModelSelection {
  providerId: string
  modelId: string
}

export interface PiChatWorkspaceShortcut {
  id: string
  label: string
  cwd: string
  kind: 'default' | 'project' | 'source' | 'worktree'
}

export interface PiChatDeploymentInfo {
  deploymentMode: PiChatDeploymentMode
  sourceRoot: string | null
  gitAvailable: boolean
  /** 普通 Pi 会话：不加载 MoonGlass 工作台工具、守卫或 L3 约束 */
  freeMode: boolean
  l3Enabled: boolean
  l3Mode: PiChatL3Mode
  l3Baseline?: { head?: string; branch?: string; worktree?: string }
}

export interface PiChatSessionSummary {
  id: string
  title: string
  cwd: string
  createdAt: string
  updatedAt: string
  messageCount: number
  modelLabel: string
  selectedModel: PiChatModelSelection | null
  isRunning: boolean
}

export interface PiChatRestartRequest {
  id: string
  reason: string
  changedScope: string
  requestedAt: string
}

export interface PiChatStateSnapshot {
  activeSessionId: string | null
  sessions: PiChatSessionSummary[]
  providersReady: boolean
  defaultCwd: string
  deployment: PiChatDeploymentInfo
  workspaceShortcuts: PiChatWorkspaceShortcut[]
  restartRequest: PiChatRestartRequest | null
}

export interface PiChatEventPayload {
  sessionId: string
  event: AgentStreamEvent
}

export interface PiChatControlDecision {
  approvalId: string
  approved: boolean
}

export interface PiChatWorkbenchChangedPayload {
  kind: 'notifications' | 'appearance' | 'providers' | 'extensions' | 'projects' | 'eda'
  detail?: unknown
}
