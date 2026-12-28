import type { pluginsUi as zhPluginsUi } from '../zh-CN/pluginsUi'

type PluginsUiMessages = typeof zhPluginsUi

export const pluginsUi: PluginsUiMessages = {
  managerDescription: 'Enable or disable built-in plugins, reorder top-bar shortcuts, and configure recommended stage panels.',
  projectGroup: 'Project Engineering Plugins',
  globalGroup: 'Global Asset Plugins',
  orderHint: 'Moving an item up or down saves immediately and updates the top status bar.',
  coreRequired: 'Core required',
  enabled: 'Enabled',
  moveUp: 'Move up',
  moveDown: 'Move down',
  recommendedPhases: 'Recommended phases',
  stagePresetsTitle: 'Stage Right-Panel Presets',
  stagePresetsHint: 'Select the recommended right-panel plugins for each stage. Custom presets are persisted.',
  customPreset: 'Customized',
  defaultPreset: 'Default',
  resetDefault: 'Reset to default',
  externalGroup: 'External Plugins',
  externalHint: 'Integrate via moonglass-plugin.json, isolated MCP child processes, and sandboxed UI. Disabling stops its MCP process immediately.',
  importFromDirectory: 'Import Plugin from Directory',
  importing: 'Importing…',
  noExternalPlugins: 'No external plugins installed. Import a local directory containing moonglass-plugin.json.',
  uninstall: 'Uninstall',
  confirmUninstall: 'Confirm uninstall',
  cancel: 'Cancel',
  showLogs: 'View logs',
  hideLogs: 'Hide logs',
  noLogs: 'No runtime logs yet',
  mcpToolsCount: '{count} MCP tools',
  workflowPacksGroup: 'Workflow Packs',
  workflowPacksHint: 'Registered engineering workflows with their phase sequences, initial phases, and dedicated gate rules.',
  workflowPackPhases: 'Phases',
  workflowPackInitialPhase: 'Initial phase',
  workflowPackGateCount: '{count} gate rules',
  workflowPackDefaultTag: 'Default',
  workflowPackItems: {
    ipFast: {
      name: 'Fast Merged IP Design (Default)',
      description: 'Requirements, architecture, RTL, and bring-up smoke tests in one continuous session, then freeze and hand off to independent verification and synthesis. Can promote to formal sign-off anytime.'
    },
    asic6: {
      name: 'Complex Subsystem / Compliance 6-Phase',
      description: 'Strict end-to-end 6-phase digital ASIC flow for complex subsystems and formal tape-out compliance, from requirements through QA audit and synthesis closure.'
    },
    uvmVerif: {
      name: 'UVM Verification Workflow',
      description: 'Dedicated UVM verification flow focused on coverage, scenario closure, evidence review, and verification completeness.'
    },
    fpgaPrototype: {
      name: 'FPGA Rapid Prototyping',
      description: 'Skips standalone QA sign-off and streamlines RTL, prototype verification, and synthesis gates for fast FPGA iteration.'
    }
  },
  externalStatus: {
    idle: 'Idle',
    running: 'Running',
    error: 'Error',
    disabled: 'Disabled',
    'license-blocked': 'License blocked'
  },
  licenseTier: {
    community: 'Community',
    pro: 'Pro',
    enterprise: 'Enterprise'
  },
  files: {
    showTree: 'Show file tree',
    hideTree: 'Hide file tree'
  },
  capabilities: {
    'side-panel': 'Side panel',
    'inline-card': 'Inline card',
    'slash-command': 'Slash command',
    'command-palette': 'Command palette',
    'status-pill': 'Status pill',
    'asset-provider': 'Asset provider',
    'agent-tool': 'Agent tool',
    'workflow-pack': 'Workflow pack'
  },
  descriptions: {
    files: 'Browse project files and preview code, Markdown, and diagrams in multi-file tabs.',
    verifRun: 'Control verification run loops, module UT, and batch orchestration with single-driver locking.',
    flowBoard: 'Inspect phase task ledgers, gates, evidence files, and linked sessions.',
    projectDashboard: 'Summarize project progress, RTL scale, verification coverage, gates, and synthesis metrics.',
    verifPosture: 'Inspect verification readiness, issue triage, blind spots, audit evidence, and residual risk sign-off.',
    designBrowser: 'Explore RTL hierarchy, source code, signal tracing, and instance connectivity.',
    ipLibrary: 'Manage local and built-in IP libraries, semantic enrichment, and reusable IP templates.',
    processLibraries: 'Register process libraries, reindex files, and download open-source PDKs.',
    knowledge: 'Access chip development knowledge resources and upcoming vector search.',
    scripts: 'Browse Python engineering script templates and run verification scripts.'
  }
}
