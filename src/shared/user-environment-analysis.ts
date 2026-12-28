import type { UserEnvironmentCapability, UserEnvironmentCommand, UserEnvironmentExecutionMode, UserEnvironmentShell } from './types/moonglass'

export type UserEnvironmentAnalysisStatus = 'running' | 'succeeded' | 'failed' | 'aborted'

export interface UserEnvironmentAnalysisInput {
  paths: string[]
  notes?: string
  profileId?: string
  baseRuleMarkdown?: string
}

export interface UserEnvironmentAnalysisDraft {
  name: string
  rootPath: string
  setupCommand?: string
  shell?: UserEnvironmentShell
  executionMode?: UserEnvironmentExecutionMode
  discoveryNotes?: string
  ruleMarkdown: string
  sourcePaths: string[]
  capabilities: Partial<Record<UserEnvironmentCapability, UserEnvironmentCommand>>
  summary: string
  pendingQuestions: string[]
  model: string
}

export interface UserEnvironmentAnalysisEvent {
  at: string
  kind: 'status' | 'tool' | 'error'
  text: string
}

export interface UserEnvironmentAnalysisJob {
  id: string
  status: UserEnvironmentAnalysisStatus
  input: UserEnvironmentAnalysisInput
  events: UserEnvironmentAnalysisEvent[]
  startedAt: string
  finishedAt?: string
  draft?: UserEnvironmentAnalysisDraft
  error?: string
}
