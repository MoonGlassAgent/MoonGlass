import type { ActivityMessages } from '../zh-CN/activity'

export const activity: ActivityMessages = {
  title: 'Attempts & Iterations',
  subtitle: 'Computed from actual activity records, not chat messages',
  reviewCount: 'Review {count}',
  fixCount: 'Fix {count}',
  iterationCount: 'Iterations {count}',
  pendingMajor: 'Pending major: {count}',
  verification: {
    runs: 'Run loops {count}',
    batches: 'Batches {count}',
    utAttempts: 'Module UT {count}',
    diagnosticAttempts: 'Diagnostic beats {count}',
    passed: 'Settled {count}',
    failed: 'Failed/no progress {count}',
    coverage: 'Coverage (latest {generatedAt})',
    line: 'Line {value}%',
    branch: 'Branch {value}%',
    functional: 'Functional {value}%',
    unavailable: 'No coverage results yet'
  },
  detail: {
    session: 'Session',
    implementationSession: 'Implementation session',
    model: 'Model',
    evidence: 'Evidence',
    openSession: 'View session {name} read-only',
    openEvidence: 'Open evidence {path}'
  },
  control: {
    pause: 'Pause automatic iteration',
    resume: 'Resume automatic iteration',
    pauseHint: 'Pause after the current Review/Fix without interrupting the running session',
    resumeHint: 'Continue pendingMajor fixes in the original implementation session'
  },
  recent: 'Recent Activity',
  state: {
    idle: 'Idle',
    reviewing: 'Reviewing',
    fixing: 'Fixing',
    running: 'Running',
    ready: 'Ready',
    blocked: 'Blocked',
    failed: 'Failures present',
    paused: 'Paused',
    stopped: 'Stopped'
  },
  type: {
    reviewStarted: 'Review started',
    reviewCompleted: 'Review completed',
    fixStarted: 'Fix started',
    fixCompleted: 'Fix completed',
    loopStopped: 'Loop stopped',
    loopPaused: 'Manually paused',
    loopResumed: 'Manually resumed',
    gateCheck: 'Gate check',
    batchStarted: 'Batch started',
    batchCompleted: 'Batch completed',
    utStarted: 'Module UT started',
    utCompleted: 'Module UT completed',
    runLoop: 'Verification run loop',
    diagnosticAttempt: 'Diagnostic attempt',
    environmentAdapterApproved: 'EDA adapter approval',
    environmentFallbackApproved: 'EDA fallback approved',
    environmentFallbackRejected: 'EDA fallback rejected'
  }
}
