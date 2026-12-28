import type { PhaseBoardMessages } from '../zh-CN/phaseBoard'

export const phaseBoard: PhaseBoardMessages = {
  nodeTitle: '{phase} — {status}\nDeliverables: {count}\nDouble-click to enter phase',
  backgroundRunningTitle: 'The {phase} phase agent is still running in the background; double-click to enter and view progress',
  backgroundRunningAria: '{phase} running in background',
  changePendingAria: '{phase} has a pending change from {source}',
  changePendingTitle: 'Pending change from {source}: {reason}',
  issuesAria: '{phase} has {count} unresolved issues',
  issuesTitle: '{phase} unresolved issues ({count})',
  issuesHint: 'Text in this popover is selectable; click the exclamation mark to keep it visible.',
  fixInChat: 'Fix in Chat',
  resetArchiveTitle: 'Archive phase deliverables and start over',
  resetArchiveAria: 'Archive and redo',
  resetPurgeTitle: 'Purge phase deliverables (does not restart automatically)',
  resetPurgeAria: 'Purge',
  advanceTo: 'Advance to {phase} →',
  freezeToVerif: 'Freeze & Hand Off to Independent VERIF →',
  crystallizeContract: 'Crystallize & Freeze Contract',
  promoteToSignoff: 'Promote to Formal Sign-off',
  promoteConfirm: 'Promote this project to the formal 6-phase Complex Subsystem / Compliance workflow?\n\nAll existing RTL, verification, and synthesis artifacts will be preserved. MoonGlass will save a checkpoint and generate a sign-off gap audit report (docs/07_release/signoff_promotion_audit.md).',
  promoteSuccess: 'Promoted to formal sign-off: {satisfied}/{total} satisfied, {gaps} gap(s) remaining',
  promoteFailed: 'Failed to promote to formal sign-off: {error}',
  designAndRtlLabel: 'Design & Bring-up',
  rollbackTo: '← Roll back to {phase}',
  fastTrackSynthesis: 'Skip VERIF/QA for a quick area estimate',
  completeProject: 'Complete Synthesis and Finish Project',
  projectCompleted: 'Project completed',
  gateBlocked: 'Gate checks failed; advance was blocked. Fix the issues and retry, or click "Advance" again and confirm a forced advance.',
  gateForced: 'Gate checks did not fully pass; the user confirmed a forced advance. The following issues remain as leftovers (red exclamation mark).',
  gateAllowed: 'Advance allowed; the following issues have been recorded as leftovers.',
  environmentPlan: {
    title: '{phase} EDA Environment and Evidence',
    loadFailed: 'Failed to load environment routing: {message}',
    templateError: 'Failed to instantiate the validated adapter template: {message}',
    sourceCustomer: 'Customer environment: {name}',
    sourceBuiltin: 'Built-in tool: {tool}',
    adapterNotCreated: 'No adapter',
    adapterPending: 'Approval required',
    adapterApproved: 'Adapter approved',
    adapterStale: 'Rerun required',
    adapterFailed: 'Last run failed',
    normalized: 'Normalized: fatal={fatal}, error={error}, warning={warning}',
    evidence: {
      fresh: 'Fresh evidence',
      stale: 'Stale evidence',
      failed: 'Run failed',
      missing: 'Not run'
    },
    fallback: {
      'not-bound': 'No user environment is bound; using the built-in tool.',
      'profile-missing': 'The bound profile is missing; using the built-in tool.',
      'capability-unsupported': 'The profile does not provide this capability; using the built-in tool.',
      'builtin-only-capability': 'This capability is covered by a MoonGlass built-in tool.'
    }
  }
}
