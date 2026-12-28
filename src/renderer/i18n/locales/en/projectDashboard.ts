import type { ProjectDashboardMessages } from '../zh-CN/projectDashboard'

export const projectDashboard: ProjectDashboardMessages = {
  title: 'Project Status Dashboard',
  subtitle: 'Project overview, engineering evidence, attempts and iterations in one view',
  navWorkspace: 'Back to Workspace',
  refresh: 'Refresh dashboard',
  loadFailed: 'Failed to load the project status dashboard',
  generatedAt: 'Data updated: {time}',
  overview: 'Project Overview',
  projectId: 'Project ID',
  currentPhase: 'Current phase',
  workspace: 'Workspace',
  noDescription: 'No project description',
  completed: 'Project completed',
  inProgress: 'Project in progress',
  metrics: {
    progress: 'Progress',
    rtl: 'RTL Size',
    verification: 'Verification Runs',
    synthesis: 'Synthesis Cells',
    current: 'Current {phase}',
    complete: 'Completed',
    rtlNote: '{files} files / {modules} modules',
    verificationNote: '{passed} passed / {failed} failed',
    noArea: 'No mapped area',
    area: 'Area {value}',
    lines: '{count} lines'
  },
  phases: {
    title: 'Phase Status',
    locked: 'Not started',
    active: 'Active',
    completed: 'Completed',
    blocked: 'Blocked',
    skipped: 'Skipped'
  },
  attention: {
    title: 'Execution Summary',
    summary: '{resolved}/{total} phases resolved, {rtlFiles} RTL files, {runs} verification results and {documents} project documents found.',
    required: 'Needs attention',
    gateFailed: '{phase} gate failed: {gate}{detail}',
    changePending: '{phase}: upstream change awaiting response',
    skipped: '{phase} phase skipped',
    clear: 'No failed gates, pending changes or skipped phases in the current project state.'
  },
  specifications: {
    title: 'Core Specifications',
    process: 'Target process',
    frequency: 'Target frequency',
    area: 'Target area',
    power: 'Target power',
    edaToolchain: 'EDA toolchain'
  },
  scale: {
    title: 'Project Size',
    files: 'RTL files',
    modules: 'RTL modules',
    lines: 'Lines of code',
    top: 'Top synthesis module',
    moduleList: 'Modules: {modules}',
    noModules: 'None'
  },
  verification: {
    title: 'Verification',
    results: 'Result files',
    passed: 'Passed',
    failed: 'Failed',
    waveforms: 'Waveforms',
    lineCoverage: 'Line coverage',
    branchCoverage: 'Condition/branch coverage',
    toggleCoverage: 'Toggle coverage',
    functionalCoverage: 'Functional coverage',
    phaseStatus: 'Phase status',
    skippedNotice: 'Verification was skipped by the user. This dashboard does not indicate functional verification success.',
    runsTitle: 'Verification Runs',
    result: 'Result',
    tests: 'Tests passed/total',
    simulator: 'Simulator',
    evidence: 'Evidence file',
    empty: 'No structured verification results',
    unavailable: 'N/A'
  },
  gates: {
    title: 'Quality Gates & Phase Deliverables',
    phase: 'Phase',
    status: 'Status',
    review: 'Review',
    gate: 'Gates',
    deliverables: 'Deliverables',
    notRun: 'Not run',
    notRegistered: 'Not registered',
    reviewStatus: {
      pending: 'Pending',
      approved: 'Approved',
      rejected: 'Rejected'
    }
  },
  synthesis: {
    title: 'Synthesis Summary',
    top: 'Top module',
    cells: 'Cell count',
    area: 'Mapped area',
    delay: 'Estimated delay',
    slack: 'Estimated Slack',
    report: 'Original report'
  },
  documents: {
    title: 'Documents & Quality Evidence',
    documents: 'Project documents',
    reports: 'Quality/report files',
    waveforms: 'Verification waveforms',
    risks: 'Pending risks',
    main: 'Key documents',
    evidence: 'Reports & Review evidence',
    noDocuments: 'No project documents found',
    noReports: 'No reports or Review evidence found'
  },
  conclusion: {
    title: 'Conclusion & Delivery Statement',
    ready: 'The project workflow is complete, with no failed gates or pending changes in the project state. Before delivery, responsible owners should confirm the sign-off report, library versions, regression scope and known limitations.',
    pending: 'The project is not ready for an unconditional delivery statement. Resolve incomplete phases, failed gates, pending changes and missing evidence, then recheck the project status.',
    disclaimer: 'This dashboard aggregates engineering evidence and does not replace formal sign-off by design, verification, quality or synthesis owners.'
  }
}
