import type { DashboardMessages } from '../zh-CN/dashboard'

export const dashboard: DashboardMessages = {
  title: 'Project Status Dashboard',
  back: 'Back to Workspace',
  loading: 'Loading project status…',
  unavailable: 'Project status unavailable',
  retry: 'Retry',
  refresh: 'Refresh',
  export: 'Export HTML',
  exporting: 'Exporting…',
  exported: 'HTML exported: {path}',
  generatedAt: 'Generated at: {time}',
  metric: {
    progress: 'Project Progress',
    rtl: 'RTL Size',
    lines: 'lines',
    rtlNote: '{files} files / {modules} modules',
    verification: 'Verification Runs',
    verificationNote: '{passed} passed / {failed} failed',
    synthesis: 'Synthesis Cells',
    noArea: 'No mapped area'
  },
  risks: {
    title: 'Attention Required',
    skipped: '{phase} phase was skipped'
  },
  phases: {
    title: 'Quality Gates and Phase Deliverables',
    phase: 'Phase',
    status: 'Status',
    review: 'Review',
    gates: 'Gates',
    deliverables: 'Deliverables'
  },
  status: {
    locked: 'Not started',
    active: 'Active',
    completed: 'Completed',
    blocked: 'Blocked',
    skipped: 'Skipped'
  },
  review: {
    passed: 'Passed',
    pending: 'Action required',
    pendingReview: 'Review required',
    notEvaluated: 'Not evaluated'
  },
  spec: {
    title: 'Core Specifications',
    process: 'Target Process',
    frequency: 'Target Frequency',
    area: 'Target Area',
    power: 'Target Power',
    edaToolchain: 'EDA Toolchain'
  },
  rtl: {
    title: 'Project Size',
    files: 'RTL Files',
    modules: 'RTL Modules',
    lines: 'Lines of Code'
  },
  verification: {
    title: 'Verification',
    passed: 'Passed',
    failed: 'Failed',
    waveforms: 'Waveforms',
    phase: 'Phase Status',
    result: 'Result',
    tests: 'Tests Passed/Total',
    simulator: 'Simulator',
    evidence: 'Evidence File',
    pass: 'Passed',
    fail: 'Failed',
    empty: 'No structured verification results'
  },
  coverage: {
    lineCoverage: 'Line Coverage',
    branchCoverage: 'Branch/Expression Coverage',
    toggleCoverage: 'Toggle Coverage',
    functionalCoverage: 'Functional Coverage'
  },
  synthesis: {
    title: 'Synthesis Summary',
    top: 'Top Module',
    cells: 'Cell Count',
    area: 'Mapped Area',
    delay: 'Estimated Delay',
    slack: 'Estimated Slack',
    report: 'Original Report'
  },
  documents: {
    title: 'Key Documents ({count})',
    empty: 'No project documents found'
  },
  reports: {
    title: 'Reports and Review Evidence ({count})',
    empty: 'No reports or review evidence found'
  },
  conclusion: {
    title: 'Conclusion and Delivery Statement',
    ready: 'The project flow is complete with no failed gates or pending changes. Before formal delivery, the owner must confirm the sign-off report, library version, regression scope, and known limitations.',
    notReady: 'The project is not ready for unconditional delivery. Resolve unfinished phases, failed gates, pending changes, and missing evidence, then regenerate this report.',
    disclaimer: 'This dashboard aggregates engineering evidence and does not replace formal sign-off by design, verification, quality, or synthesis owners.'
  }
}
