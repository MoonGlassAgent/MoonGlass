import type { board } from '../zh-CN/board.ts'

export const boardEn: typeof board = {
  navWorkspace: 'Back to Workspace',
  title: 'Process Board',
  subtitle: 'Execution flow, gate confidence, and causal traceability (live read-only)',
  updatedAt: 'Updated: {time}',
  refresh: 'Refresh',
  autoRefreshOn: 'Auto-refresh: On',
  autoRefreshOff: 'Auto-refresh: Off',
  loading: 'Loading process board…',
  loadFailed: 'Failed to load process board',
  retry: 'Retry',
  emptyAll: 'No task or phase records are available for this project yet.',
  emptyFiltered: 'No task cards match the current filter.',
  clearFilters: 'Clear filters',
  emptyPhase: 'No execution records in this phase',
  noModel: 'Model not recorded',
  noTime: '—',
  attempts: '{count} attempts',
  latestAttempt: 'Latest attempt',
  pendingHuman: 'Waiting for an engineer; jump directly to handle it below',
  expandTask: 'Expand or collapse the attempt timeline',
  startedAt: 'Started',
  settledAt: 'Settled',
  duration: 'Duration {value}',
  taskId: 'Task ID',
  relativeJustNow: 'just now',
  relativeMinutesAgo: '{count}m ago',
  relativeHoursAgo: '{count}h ago',
  relativeDaysAgo: '{count}d ago',
  overview: {
    pendingHuman: 'Pending Human',
    running: 'Running',
    needsFix: 'Needs Fix / Blocked',
    success: 'Completed',
    managedRunning: 'Managed run active · {phase} → {target}',
    managedFinished: 'Last managed run: {outcome} (target {target})',
    managedReport: 'Managed Report',
    budgetTitle: 'VERIF Loop Budget',
    budgetBeats: 'Beats {used}/{max}',
    budgetTokens: 'Tokens {used}/{max}',
    budgetWall: 'Wall {used}/{max}m',
    filterAll: 'All ({count})',
    filterPendingHuman: 'Pending Human ({count})',
    filterRunning: 'Running ({count})',
    filterNeedsFix: 'Needs Fix ({count})',
    filterSuccess: 'Completed ({count})',
    filterKindAll: 'All kinds'
  },
  phaseHeader: {
    current: 'Current',
    gateSummary: 'Gates {passed}/{total}',
    changePending: 'Change Pending',
    status: {
      locked: 'Not Started',
      active: 'Active',
      completed: 'Completed',
      blocked: 'Blocked',
      skipped: 'Skipped'
    }
  },
  confidence: {
    'evidence-closed': 'Evidence Closed',
    'with-risk': 'Risk / Estimate',
    blocked: 'Blocked',
    neutral: ''
  },
  routeSource: {
    commercial: 'Commercial EDA',
    builtin: 'Built-in Fallback'
  },
  actions: {
    openSession: 'Open Session',
    openVerifRun: 'Go to Verif Run',
    openWorkspace: 'Open Workspace',
    previewEvidence: 'View Evidence',
    openInWorkspace: 'Open in Workspace',
    closePreview: 'Close',
    evidenceLoading: 'Loading evidence file…',
    evidenceTruncated: 'File content is truncated in preview; open in workspace to view the full file.',
    evidenceLoadFailed: 'Failed to read evidence file: {error}',
    evidenceEmpty: 'File is empty or unreadable.'
  },
  relations: {
    'triggered-by': 'Triggered by {label}',
    fixes: 'Linked {label}',
    'escalated-from': 'Escalated from {label}',
    'decided-for': 'For {label}',
    locateTitle: 'Click to locate and highlight related task card'
  },
  kind: {
    batch: 'Verification Batch',
    'rtl-fix': 'RTL Fix',
    'design-review': 'Design Review',
    'module-ut': 'Module UT',
    decision: 'Human Decision',
    'run-loop': 'Run Loop',
    'managed-step': 'Managed Run',
    'task-session': 'Task Session',
    'gate-issue': 'Gate Issue',
    'change-notice': 'Change Notice',
    synthesis: 'Synthesis'
  },
  status: {
    success: 'Success',
    running: 'Running',
    'needs-fix': 'Needs Fix',
    'pending-human': 'Pending Human',
    'not-started': 'Not Started'
  },
  verdict: {
    success: 'Success',
    failed: 'Failed',
    'no-evidence': 'No Evidence',
    'circuit-broken': 'Circuit Broken',
    error: 'Error',
    running: 'Running'
  }
}
