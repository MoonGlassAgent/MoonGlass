import { useEffect, useState } from 'react'
import {
  Bot, Check, ChevronDown, ClipboardCheck, GitBranchPlus, Layers, RotateCcw, ShieldCheck,
  Square, Trash2, Wrench
} from 'lucide-react'
import { PHASE_ORDER, type GateCheckResult, type Phase, type PhaseStatus } from '@shared/types'
import {
  BUILTIN_WORKFLOW_PACK_IDS,
  DEFAULT_WORKFLOW_PACK_ID,
  LEGACY_WORKFLOW_PACK_ID,
  createBuiltinWorkflowPacks,
  isFastDesignPack,
  nextPhaseInPack,
  prevPhaseInPack
} from '@shared/workflow-pack'
import { phaseLabel, useTranslation, gateCheckName } from '../../i18n'
import { Button } from '../ui'
import { VerifStatusBar } from '../workspace/VerifStatusBar'
import { PhaseCapabilityPlanPanel } from '../PhaseCapabilityPlanPanel'
import type { ProjectWorkflowReadyController } from '../workspace/useProjectWorkflow'
import { resolvePluginTitle } from './shell-utils'
import { useWorkbenchShell } from './workbenchShellContext'

const STATUS_DOT: Record<PhaseStatus, string> = {
  locked: 'bg-zinc-400',
  active: 'bg-blue-500',
  completed: 'bg-emerald-500',
  blocked: 'bg-red-500',
  skipped: 'bg-amber-500'
}

const STATUS_TEXT_KEY = {
  locked: 'workbenchShell.phase.statusLocked',
  active: 'workbenchShell.phase.statusActive',
  completed: 'workbenchShell.phase.statusCompleted',
  blocked: 'workbenchShell.phase.statusBlocked',
  skipped: 'workbenchShell.phase.statusSkipped'
} as const

export function PhaseSwitcherPopover({ c }: { c: ProjectWorkflowReadyController }): React.JSX.Element {
  const { t } = useTranslation()
  const { openChatStage } = useWorkbenchShell()
  const { project } = c
  const [open, setOpen] = useState(false)
  const packId = project.workflowPackId
  const effectivePackId = packId ?? LEGACY_WORKFLOW_PACK_ID
  const builtinPack = createBuiltinWorkflowPacks().find((item) => item.id === effectivePackId)
  const nonDefaultPack = Boolean(packId && packId !== DEFAULT_WORKFLOW_PACK_ID)
  const [remotePackName, setRemotePackName] = useState<string | null>(null)

  useEffect(() => {
    setRemotePackName(null)
    if (!nonDefaultPack || !packId) return undefined
    const api = window.moonglass?.plugin
    if (!api || typeof api.listWorkflowPacks !== 'function') return undefined
    let active = true
    void api.listWorkflowPacks().then((packs) => {
      if (!active) return
      const found = packs.find((item) => item.id === packId)
      if (found) setRemotePackName(resolvePluginTitle(found.nameKey, found.fallbackName))
    }).catch(() => undefined)
    return () => { active = false }
  }, [nonDefaultPack, packId])

  const workflowPackBadge = nonDefaultPack
    ? (remotePackName ?? (builtinPack ? resolvePluginTitle(builtinPack.nameKey, builtinPack.fallbackName) : packId))
    : null

  const fastDesign = isFastDesignPack(builtinPack)
  const isIpFast = builtinPack?.id === BUILTIN_WORKFLOW_PACK_IDS.ipFast
  const nextPhase = nextPhaseInPack(project.currentPhase, builtinPack)
  const prevPhase = prevPhaseInPack(project.currentPhase, builtinPack)
  const displayPhaseLabel = (phase: Phase): string =>
    isIpFast && phase === 'RTL' ? t('phaseBoard.designAndRtlLabel') : phaseLabel(phase)
  const otherAlert =
    PHASE_ORDER.some((phase) => phase !== project.currentPhase && project.phases[phase].changeNotice?.status === 'pending') ||
    (c.backgroundRunningPhases ?? []).some((phase) => phase !== project.currentPhase)

  const statusText = (phase: Phase): string => {
    const state = project.phases[phase]
    if (state.changeNotice?.status === 'pending') return t('workbenchShell.phase.statusChangePending')
    return t(STATUS_TEXT_KEY[state.status])
  }

  const runAndClose = (action: () => unknown): void => {
    setOpen(false)
    void action()
  }

  const fixResultsFor = (phase: Phase, results: GateCheckResult[]): void => {
    openChatStage(project.id)
    void c.handleFixGateIssues(phase, results)
  }

  return (
    <div className="relative flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={t('workbenchShell.phase.switcherAria', { phase: project.currentPhase })}
        title={t('workbenchShell.phase.switcherAria', { phase: project.currentPhase })}
        data-testid="phase-switcher-trigger"
        className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors ${
          project.phases[project.currentPhase].changeNotice?.status === 'pending'
            ? 'border-amber-300 bg-amber-50 text-amber-800'
            : 'border-line bg-canvas text-fg hover:border-accent hover:text-accent'
        }`}
      >
        <span className={`size-2 rounded-full ${STATUS_DOT[project.phases[project.currentPhase].status]}`} />
        <span className="font-mono text-[11px] font-semibold">{project.currentPhase}</span>
        <span className="text-[11px] text-muted">· {displayPhaseLabel(project.currentPhase)}</span>
        <ChevronDown size={12} className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
        {otherAlert && <span className="size-1.5 rounded-full bg-amber-500" title={t('workbenchShell.phase.alertBadge')} />}
      </button>
      {workflowPackBadge && (
        <span
          data-testid="workflow-pack-badge"
          title={workflowPackBadge}
          className="inline-flex max-w-40 items-center truncate rounded-full border border-accent-border bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent"
        >
          {workflowPackBadge}
        </span>
      )}

      {open && (
        <>
          <div className="fixed inset-0 z-[70]" onClick={() => setOpen(false)} />
          <div data-testid="phase-switcher-panel" className="absolute left-0 top-[calc(100%+8px)] z-[80] max-h-[calc(100vh-5.5rem)] w-[500px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-3.5 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-fg">{t('workbenchShell.phase.switcherTitle')}</h2>
              <span className="text-[11px] text-muted">{t('phaseBoard.nodeTitle', { phase: phaseLabel(project.currentPhase), status: project.phases[project.currentPhase].status, count: project.phases[project.currentPhase].deliverables.length }).split('\n')[0]}</span>
            </div>

            <div className="space-y-1">
              {PHASE_ORDER.map((phase) => {
                const state = project.phases[phase]
                const changePending = state.changeNotice?.status === 'pending'
                const unresolved = state.gateCheckResults.filter((result) => !result.passed)
                const isCurrent = phase === project.currentPhase
                const bgRunning = c.backgroundRunningPhases?.includes(phase)
                return (
                  <div
                    key={phase}
                    data-testid={`phase-row-${phase}`}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${
                      isCurrent ? 'border-accent-border bg-accent-soft/50' : 'border-transparent hover:bg-hover'
                    }`}
                  >
                    <span className={`size-2 shrink-0 rounded-full ${changePending ? 'bg-amber-500' : STATUS_DOT[state.status]}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-fg">{phase}</span>
                        <span className="truncate text-muted">{phaseLabel(phase)}</span>
                        {bgRunning && <span className="size-1.5 animate-pulse rounded-full bg-blue-500" title={t('phaseBoard.backgroundRunningAria', { phase: phaseLabel(phase) })} />}
                      </div>
                      <div className={`text-[10px] ${changePending ? 'text-amber-600' : 'text-faint'}`}>
                        {isCurrent ? `${t('workbenchShell.phase.currentTag')} · ` : ''}{statusText(phase)}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {!isCurrent && (
                        <button
                          type="button"
                          data-testid={`phase-enter-${phase}`}
                          onClick={() => runAndClose(() => c.handleEnterPhase(phase))}
                          className="rounded-md border border-line bg-surface px-2 py-1 text-[11px] text-accent hover:border-accent"
                        >
                          {t('workbenchShell.phase.enterPhase')}
                        </button>
                      )}
                      {changePending && (
                        <button
                          type="button"
                          onClick={() => runAndClose(() => c.handleRespondChange(phase))}
                          title={state.changeNotice ? t('phaseBoard.changePendingTitle', { source: phaseLabel(state.changeNotice.sourcePhase), reason: state.changeNotice.reason }) : undefined}
                          className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-100"
                        >
                          {t('workbenchShell.phase.respondChange')}
                        </button>
                      )}
                      {unresolved.length > 0 && (
                        <button
                          type="button"
                          onClick={() => runAndClose(() => fixResultsFor(phase, unresolved))}
                          title={t('workbenchShell.phase.unresolvedCount', { count: unresolved.length })}
                          className="rounded-md border border-red-200 bg-red-50 px-1.5 py-1 text-[11px] text-red-700 hover:bg-red-100"
                        >
                          {unresolved.length}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => runAndClose(() => c.handleResetPhase(phase, 'archive'))}
                        title={t('phaseBoard.resetArchiveTitle')}
                        aria-label={t('phaseBoard.resetArchiveAria')}
                        className="flex size-6 items-center justify-center rounded-md text-muted hover:bg-surface hover:text-fg"
                      >
                        <RotateCcw size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => runAndClose(() => c.handleResetPhase(phase, 'purge'))}
                        title={t('phaseBoard.resetPurgeTitle')}
                        aria-label={t('phaseBoard.resetPurgeAria')}
                        className="flex size-6 items-center justify-center rounded-md text-muted hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-3 border-t border-line pt-3">
              <div className="mb-2 text-[11px] font-medium text-muted">{t('workbenchShell.phase.flowActions')}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {nextPhase && (
                  <Button variant="subtle" size="sm" onClick={() => void c.handleAdvance(nextPhase)}>
                    {fastDesign && project.currentPhase === 'RTL' && nextPhase === 'VERIF'
                      ? t('phaseBoard.freezeToVerif')
                      : t('phaseBoard.advanceTo', { phase: nextPhase })}
                  </Button>
                )}
                {prevPhase && (
                  <Button variant="secondary" size="sm" onClick={() => void c.handleRollback(prevPhase)}>
                    {t('phaseBoard.rollbackTo', { phase: prevPhase })}
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={() => void c.handleRecheck()} disabled={c.agentStreaming} icon={<ShieldCheck size={13} />}>
                  {t('workspace.gate.recheck')}
                </Button>
              </div>
              {(fastDesign || builtinPack?.promotableToPackId) && (
                <div className="mt-2 space-y-1.5 border-t border-line pt-2">
                  <div className="text-[10px] text-muted">{t('workbenchShell.phase.fastDesignGroup')}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {fastDesign && project.currentPhase === 'RTL' && (
                      <Button
                        variant="subtle"
                        size="sm"
                        disabled={c.agentStreaming || c.managedRunning}
                        onClick={() => runAndClose(() => { openChatStage(project.id); return c.handleCrystallizeDesignContract() })}
                        icon={<Check size={13} />}
                      >
                        {t('phaseBoard.crystallizeContract')}
                      </Button>
                    )}
                    {builtinPack?.promotableToPackId && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={c.agentStreaming || c.managedRunning}
                        onClick={() => runAndClose(c.handlePromoteToSignoff)}
                        icon={<ShieldCheck size={13} />}
                      >
                        {t('phaseBoard.promoteToSignoff')}
                      </Button>
                    )}
                  </div>
                </div>
              )}
              {c.gate && (
                <div className={`mt-2 rounded-xl border px-3 py-2 text-xs ${c.gate.blocked ? 'border-red-300 bg-red-50/60' : 'border-line bg-canvas'}`}>
                  <div className={`font-medium ${c.gate.blocked ? 'text-danger' : c.gate.forced ? 'text-warning' : 'text-success'}`}>
                    {c.gate.blocked ? t('workspace.gate.fixThenRecheck') : c.gate.forced ? t('workspace.gate.forcedNotice') : t('workspace.gate.passed')}
                  </div>
                  {c.gate.results.filter((result) => !result.passed).length > 0 && (
                    <>
                      <ul className="mt-1.5 max-h-24 space-y-0.5 overflow-y-auto text-[11px] text-fg-secondary">
                        {c.gate.results.filter((result) => !result.passed).map((result) => (
                          <li key={result.checkId} className="truncate" title={result.message}>✗ {gateCheckName(result.checkId, result.checkName)}</li>
                        ))}
                      </ul>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="mt-2"
                        onClick={() => runAndClose(() => fixResultsFor(project.currentPhase, c.gate!.results.filter((result) => !result.passed)))}
                        icon={<Wrench size={12} />}
                      >
                        {t('phaseBoard.fixInChat')}
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="mt-3 border-t border-line pt-3">
              <div className="mb-2 text-[11px] font-medium text-muted">{t('workbenchShell.phase.engineeringActions')}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {c.managedRunning ? (
                  <Button variant="danger" size="sm" onClick={() => runAndClose(c.stopManagedRun)} icon={<Square size={12} />}>
                    {t('workspace.managedDialog.stop')}
                  </Button>
                ) : (
                  <Button
                    variant="subtle"
                    size="sm"
                    disabled={c.agentStreaming}
                    onClick={() => runAndClose(() => { c.setManagedEndPhase('SYNTH'); c.setManagedDialogOpen(true) })}
                    icon={<Bot size={13} />}
                  >
                    {t('workspace.managedDialog.title')}
                  </Button>
                )}
                <Button variant="secondary" size="sm" disabled={c.managedRunning || c.agentStreaming} onClick={() => runAndClose(() => c.setChangeDialogOpen(true))} icon={<GitBranchPlus size={13} />}>
                  {t('workspace.startChange')}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => void c.saveCheckpoint()}>
                  {t('workspace.saveCheckpoint')}
                </Button>
                {project.currentPhase === 'RTL' && (
                  <Button variant="subtle" size="sm" onClick={() => runAndClose(c.handleFastTrackSynthesis)}>
                    {t('phaseBoard.fastTrackSynthesis')}
                  </Button>
                )}
                {project.currentPhase === 'SYNTH' && project.phases.SYNTH.status === 'active' && (
                  <Button variant="success" size="sm" onClick={() => runAndClose(c.handleCompleteProject)}>
                    {t('phaseBoard.completeProject')}
                  </Button>
                )}
                {project.currentPhase === 'SYNTH' && (
                  <Button variant="secondary" size="sm" disabled={c.agentStreaming} onClick={() => runAndClose(c.handleRunSynthesis)}>
                    {t('workspace.synthBar.run')}
                  </Button>
                )}
              </div>

              {(project.currentPhase === 'ARCH' || project.currentPhase === 'RTL') && (
                <div className="mt-2 space-y-1.5 border-t border-line pt-2">
                  <div className="text-[10px] text-muted">{t('workbenchShell.phase.designReviewGroup')}</div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button variant="secondary" size="sm" disabled={c.agentStreaming || c.managedRunning} onClick={() => runAndClose(() => project.currentPhase === 'ARCH' ? c.handleStartComplexArch() : c.handleStartComplexRtl())} icon={<Layers size={13} />}>
                      {project.currentPhase === 'ARCH' ? t('workspace.complexSubsystem.archAction') : t('workspace.complexSubsystem.rtlAction')}
                    </Button>
                    <Button variant="subtle" size="sm" disabled={c.designReviewStarting || c.designReviewAccepting || c.managedRunning} onClick={() => runAndClose(c.handleRequestDesignReview)} icon={<ClipboardCheck size={13} />}>
                      {c.designReviewStarting ? t('workspace.designReview.starting') : t('workspace.designReview.action')}
                    </Button>
                    <Button variant="secondary" size="sm" disabled={c.designReviewStarting || c.designReviewAccepting || c.managedRunning} onClick={() => runAndClose(c.handleAcceptDesignReview)} icon={<Check size={13} />}>
                      {c.designReviewAccepting ? t('workspace.designReview.accepting') : t('workspace.designReview.accept')}
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-3 border-t border-line pt-2">
              <PhaseCapabilityPlanPanel projectId={project.id} phase={project.currentPhase} refreshKey={project.updatedAt} />
            </div>

            {project.currentPhase === 'VERIF' && (
              <div className="mt-3 border-t border-line pt-2">
                <div className="mb-1 text-[11px] font-medium text-muted">{t('workbenchShell.phase.verifGuidanceTitle')}</div>
                <div className="overflow-x-auto">
                  <div className="min-w-[470px]">
                    <VerifStatusBar
                      projectId={project.id}
                      agentStreaming={c.agentStreaming}
                      refreshKey={`${c.verificationRevision}:${c.verifRunData?.runLoop?.updatedAt ?? ''}`}
                      onAction={(prompt) => runAndClose(() => c.guardManualVerifAction(async () => { openChatStage(project.id); await c.handleVerificationGuidanceAction(prompt) }))}
                      onPlanEnv={() => runAndClose(() => c.guardManualVerifAction(async () => { openChatStage(project.id); await c.handlePlanEnv() }))}
                      onBasic={() => runAndClose(() => c.guardManualVerifAction(async () => { openChatStage(project.id); await c.handleBasicValidation() }))}
                      onCorner={() => runAndClose(() => c.guardManualVerifAction(async () => { openChatStage(project.id); await c.handleCornerWaves() }))}
                      onSignoff={() => runAndClose(() => c.guardManualVerifAction(async () => { openChatStage(project.id); await c.handleSignoff() }))}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
