import type { Phase } from './types/moonglass'

export type ProjectActivityType =
  | 'review-started' | 'review-completed' | 'fix-started' | 'fix-completed' | 'loop-stopped' | 'loop-paused' | 'loop-resumed' | 'gate-check'
  | 'batch-started' | 'batch-completed' | 'ut-started' | 'ut-completed' | 'run-loop' | 'diagnostic-attempt' | 'environment-adapter-approved' | 'environment-fallback-approved' | 'environment-fallback-rejected'

export interface ProjectActivityEvent {
  id: string
  projectId: string
  phase: Phase
  type: ProjectActivityType
  iteration: number
  reviewRound: number
  fixAttempt: number
  at: string
  sessionName?: string
  implementationSessionName?: string
  model?: string
  message: string
  evidenceRefs: string[]
  pendingMajor?: number
  status?: 'passed' | 'failed' | 'running' | 'stopped'
  scenarioIds?: string[]
  advanced?: boolean
}

export interface VerificationActivitySummary {
  runs: number
  batches: number
  utAttempts: number
  diagnosticAttempts: number
  passed: number
  failed: number
  coverage: {
    line?: number
    branch?: number
    functional?: number
    generatedAt: string
  } | null
}

export interface PhaseIterationSummary {
  phase: Phase
  iteration: number
  reviewRound: number
  fixAttempt: number
  pendingMajor: number | null
  state: 'idle' | 'reviewing' | 'fixing' | 'running' | 'ready' | 'blocked' | 'failed' | 'paused' | 'stopped'
  lastMessage: string
  lastAt: string | null
  verification?: VerificationActivitySummary
}

export interface ProjectActivitySummary {
  projectId: string
  phases: Record<Phase, PhaseIterationSummary>
  events: ProjectActivityEvent[]
}
