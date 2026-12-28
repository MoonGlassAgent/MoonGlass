import type { ProjectActivitySummary } from './activity'
import type { ChipProject, GateCheckResult, Phase, PhaseStatus } from './types/moonglass'

export interface ProjectDashboardOverview {
  project: ChipProject
  workspaceDir: string
  progress: {
    resolved: number
    total: number
    completed: boolean
  }
  rtl: {
    fileCount: number
    lineCount: number
    modules: string[]
  }
  specifications: {
    process: string
    frequency: string
    area: string
    power: string
    edaToolchain: string
  }
  verification: {
    resultCount: number
    passed: number
    failed: number
    waveformCount: number
    coverage: {
      line?: number
      branch?: number
      toggle?: number
      functional?: number
    }
    runs: Array<{
      path: string
      passed: boolean
      tests: string
      simulator: string
    }>
  }
  phases: Array<{
    phase: Phase
    status: PhaseStatus
    reviewStatus: 'pending' | 'approved' | 'rejected'
    gates: GateCheckResult[]
    deliverables: string[]
  }>
  failedGates: Array<{ phase: Phase; gate: GateCheckResult }>
  changeNoticePhases: Phase[]
  skippedPhases: Phase[]
  synthesis: {
    top: string
    cells: string
    area: string
    delay: string
    slack: string
    report: string
  }
  documents: string[]
  reports: string[]
}

export interface ProjectDashboardSnapshot {
  generatedAt: string
  overview: ProjectDashboardOverview
  activity: ProjectActivitySummary
}
