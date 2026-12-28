import type { Phase } from './types/moonglass'

export type ManagedRunOutcome = 'running' | 'completed' | 'completed_with_risk' | 'paused' | 'stopped' | 'failed' | 'interrupted'

export interface ManagedRunStep {
  phase: Phase
  status: 'running' | 'completed' | 'completed_with_risk' | 'failed'
  detail: string
}

export interface ManagedRunSnapshot {
  projectId: string
  running: boolean
  outcome: ManagedRunOutcome
  endPhase: Phase
  currentPhase?: Phase
  steps: ManagedRunStep[]
  startedAt: string
  finishedAt?: string
  reportPath?: string
  error?: string
}

export interface ManagedRunEventPayload {
  snapshot: ManagedRunSnapshot
}
