import type { stage4 as zhStage4 } from '../zh-CN/stage4.ts'

export const stage4: typeof zhStage4 = {
  chips: {
    remove: 'Remove reference {label}',
    barLabel: 'Context references (sent with message)',
    clear: 'Clear references'
  },
  askAi: {
    button: 'Ask AI',
    analyze: 'Ask AI to analyze',
    fileTooltip: 'Ask AI (reference current file/line)',
    entityTooltip: 'Reference selected instance/signal in chat',
    taskTooltip: 'Reference task context in chat',
    blockerTooltip: 'Reference blocker in chat for AI analysis',
    caseTooltip: 'Reference verification item in chat for AI analysis'
  },
  deepLink: {
    enterPhase: 'Switched to phase {phase}',
    phaseAlreadyCurrent: 'Already in phase {phase}',
    entityUnsupported: 'Cannot locate this entity link or its plugin is disabled',
    enteringPhase: 'Entering phase {phase}'
  },
  inlineCard: {
    flowTitle: 'Flow Board Summary',
    flowOpen: 'Open Flow Board on right',
    postureTitle: 'Verification Posture Summary',
    postureOpen: 'Open Verification Posture on right',
    designTitle: 'RTL Structure Target',
    designOpen: 'Open Design Browser on right',
    openPanel: 'Expand on right',
    fallbackSummary: 'Click the button to inspect details in the right canvas',
    currentPhase: 'Current phase',
    completedPhases: 'Completed phases',
    gateProgress: 'Gates passed',
    blockedTasks: 'Blocked tasks',
    pendingTasks: 'Pending tasks',
    signoffStatus: 'Signoff status',
    coverage: 'Coverage',
    topBlockers: 'Top blockers',
    module: 'Module',
    instance: 'Instance',
    signal: 'Signal',
    viewDetails: 'View card details',
    openToastTitle: 'Agent recommends viewing {title}'
  },
  uiPresent: {
    viewAction: 'Open panel',
    recommendDetail: 'Agent recommends opening this in the right canvas'
  },
  palette: {
    placeholder: 'Search plugins, commands, projects or actions…',
    empty: 'No matching commands or projects',
    openTitle: 'Command Palette (Ctrl/Cmd + K)',
    buttonLabel: 'Commands',
    groups: {
      plugins: 'Plugin Panels',
      pluginCommands: 'Plugin Commands',
      project: 'Engineering Actions',
      projects: 'Projects & Assistant',
      layout: 'Layout & System'
    },
    advancePhase: 'Advance current phase to {phase}',
    gateCheck: 'Gate check (next phase)',
    managedRun: 'Start managed run',
    changeTransaction: 'Start change transaction',
    saveCheckpoint: 'Save checkpoint',
    newProject: 'New project',
    importProject: 'Import project',
    generalAssistant: 'Switch to General Assistant',
    switchProject: 'Switch to project: {name}',
    openPlugin: 'Open plugin: {name}',
    toggleLeftRail: 'Toggle left rail',
    toggleMaximize: 'Maximize / restore right canvas',
    openPluginManager: 'Open plugin manager',
    openSettings: 'Open settings'
  },
  slash: {
    label: 'Slash commands',
    change: 'Start change transaction',
    checkpoint: 'Save checkpoint',
    compact: 'Compact current session context'
  },
  inbox: {
    title: 'Needs My Decision',
    empty: 'No pending decisions or blockers right now',
    kinds: {
      interrupt: 'External interrupt',
      decision: 'Session decision',
      loopDecision: 'Loop decision',
      blockedPhase: 'Blocked phase',
      changePending: 'Change confirmation'
    }
  }
}
