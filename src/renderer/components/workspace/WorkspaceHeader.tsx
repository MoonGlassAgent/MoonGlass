import { Link } from '@tanstack/react-router'
import { Bot, ClipboardCheck, Layers, Square, Wrench } from 'lucide-react'
import { PhaseBoard } from '../../components/PhaseBoard'
import { Button } from '../../components/ui'
import { FixWindowBanner } from '../../components/verif-run'
import { phaseLabel } from '../../i18n'

import type { ProjectWorkflowReadyController } from './useProjectWorkflow.ts'
import { VerifStatusBar } from './VerifStatusBar.tsx'
import { ExternalAgentWorkspaceBadge } from './ExternalAgentWorkspaceBadge.tsx'
import { ChangeTransactionBar } from './ChangeTransactionBar.tsx'
export function WorkspaceHeader({ c }: { c: ProjectWorkflowReadyController }): React.JSX.Element {
const { projectId, t, project, gate, designReviewStarting, designReviewAccepting, setManagedDialogOpen, setManagedEndPhase, managedRunning, managedSteps, managedReportPath, setChangeDialogOpen, changeTransaction, changeActionBusy, verifRunData, verificationRevision, agentStreaming, backgroundRunningPhases, openFile, handleAdvance, handleRollback, handleRecheck, handleEnterPhase, handleRespondChange, handleFixGateIssues, handlePlanEnv, handleResetPhase, handleBasicValidation, handleCornerWaves, handleSignoff, handleFastTrackSynthesis, handleCrystallizeDesignContract, handlePromoteToSignoff, handleCompleteProject, handleRequestDesignReview, handleAcceptDesignReview, handleStartComplexArch, handleStartComplexRtl, handleVerificationGuidanceAction, guardManualVerifAction, saveCheckpoint, stopManagedRun, handleRefreshChangeImpact, handleVerifyChangeStep, handleRunTargetedRegression, handleMarkChangeNonFunctional, handleRollbackChange, handleCloseChange, handleRunSynthesis } = c
  return (
      <header className="workspace-header relative z-50 shrink-0 overflow-visible border-b border-line bg-surface px-6 py-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h1 className="text-lg font-bold text-fg">{project.name}</h1>
          <span className="text-[13px] text-muted">
            {t('workspace.currentPhase', { phase: project.currentPhase, label: phaseLabel(project.currentPhase) })}
          </span>
          <ExternalAgentWorkspaceBadge projectId={projectId} />
          {managedRunning ? (
            <Button
              variant="danger"
              size="sm"
              className="ml-auto"
              onClick={() => void stopManagedRun()}
              icon={<Square size={12} />}
            >
              {t('workspace.managedDialog.stop')}
            </Button>
          ) : (
            <>
              <Button variant="secondary" size="sm" className="ml-auto" onClick={() => void saveCheckpoint()}>
                {t('workspace.saveCheckpoint')}
              </Button>
              <Button
                variant="subtle"
                size="sm"
                onClick={() => { setManagedEndPhase('SYNTH'); setManagedDialogOpen(true) }}
                disabled={agentStreaming}
                icon={<Bot size={14} />}
              >
                {t('workspace.managedDialog.title')}
              </Button>
            </>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setChangeDialogOpen(true)}
            disabled={managedRunning || agentStreaming}
          >
            {t('workspace.startChange')}
          </Button>
          <Link
            to="/board/$projectId"
            params={{ projectId }}
            className="inline-flex h-7 shrink-0 items-center justify-center rounded-control border border-accent-border bg-accent-soft px-2.5 text-xs font-medium text-accent transition-colors hover:border-accent"
          >
            {t('workspace.flowBoard')}
          </Link>
          <Link
            to="/project-dashboard/$projectId"
            params={{ projectId }}
            className="inline-flex h-7 shrink-0 items-center justify-center rounded-control border border-line bg-surface px-2.5 text-xs font-medium text-fg-secondary transition-colors hover:border-accent hover:text-accent"
          >
            {t('workspace.generateDashboard')}
          </Link>
          <Link
            to="/verification-posture/$projectId"
            params={{ projectId }}
            className="inline-flex h-7 shrink-0 items-center justify-center rounded-control border border-success-border bg-success-soft px-2.5 text-xs font-medium text-success transition-colors hover:border-success"
          >
            {t('workspace.verificationPosture')}
          </Link>
          <Link
            to="/design-browser/$projectId"
            params={{ projectId }}
            className="inline-flex h-7 shrink-0 items-center justify-center rounded-control border border-accent-border bg-accent-soft px-2.5 text-xs font-medium text-accent transition-colors hover:border-accent"
          >
            RTL Design Browser
          </Link>
        </div>
        {(managedRunning || managedSteps.length > 0) && (
          <div className="mb-3 flex items-center gap-2 overflow-x-auto rounded-control border border-accent-border bg-accent-soft px-3 py-2 text-xs">
            <Bot size={14} className="shrink-0 text-accent" />
            <span className="shrink-0 font-medium text-accent">{managedRunning ? t('workspace.managedRun.running') : t('workspace.managedRun.lastRun')}</span>
            {managedSteps.map((step) => (
              <span key={step.phase} className={`shrink-0 rounded px-2 py-1 ${step.status === 'completed' ? 'bg-success-soft text-success' : step.status === 'completed_with_risk' ? 'bg-warning-soft text-warning' : step.status === 'failed' ? 'bg-danger-soft text-danger' : 'bg-surface text-accent'}`} title={step.detail}>
                {phaseLabel(step.phase)} {step.status === 'completed' ? '✓' : step.status === 'completed_with_risk' ? '!' : step.status === 'failed' ? '×' : '…'}
              </span>
            ))}
            {managedReportPath && <button onClick={() => void openFile(managedReportPath)} className="ml-auto shrink-0 text-accent underline">{t('workspace.managedRun.viewReport')}</button>}
          </div>
        )}
        {changeTransaction && (
          <ChangeTransactionBar
            transaction={changeTransaction}
            busy={changeActionBusy || agentStreaming || managedRunning}
            onRefreshImpact={() => void handleRefreshChangeImpact()}
            onRespondPhase={(phase) => void handleRespondChange(phase)}
            onVerifyStep={(phase) => void handleVerifyChangeStep(phase)}
            onRunTargetedRegression={() => void handleRunTargetedRegression()}
            onMarkNonFunctional={() => void handleMarkChangeNonFunctional()}
            onRollback={() => void handleRollbackChange()}
            onClose={() => void handleCloseChange()}
            onOpenFile={(path) => void openFile(path)}
          />
        )}
        {/* RTL 修复窗口全局横幅（方案 C）：修复进行中置顶提示 rtl/ 写保护，不限 VERIF 阶段 */}
        {verifRunData?.fixInProgress && <div className="mb-3"><FixWindowBanner fix={verifRunData.fixInProgress} /></div>}
        <PhaseBoard
          project={project}
          onEnterPhase={(phase) => void handleEnterPhase(phase)}
          onAdvance={handleAdvance}
          onRollback={handleRollback}
          onFastTrackSynthesis={() => void handleFastTrackSynthesis()}
          onCrystallizeContract={() => void handleCrystallizeDesignContract()}
          onPromoteToSignoff={() => void handlePromoteToSignoff()}
          onCompleteProject={() => void handleCompleteProject()}
          onFixGateIssues={(phase, results) => void handleFixGateIssues(phase, results)}
          onRespondChange={(phase) => void handleRespondChange(phase)}
          onResetPhase={(phase, mode) => void handleResetPhase(phase, mode)}
          backgroundRunningPhases={backgroundRunningPhases}
          gate={gate}
          trailingActions={(project.currentPhase === 'ARCH' || project.currentPhase === 'RTL') ? (
            <>
              <Button
                variant="subtle"
                size="md"
                className="shadow-sm"
                icon={<Layers size={15} />}
                title={project.currentPhase === 'ARCH'
                  ? t('workspace.complexSubsystem.archTitle')
                  : t('workspace.complexSubsystem.rtlTitle')}
                onClick={() => void (project.currentPhase === 'ARCH' ? handleStartComplexArch() : handleStartComplexRtl())}
                disabled={agentStreaming || managedRunning}
              >
                {project.currentPhase === 'ARCH'
                  ? t('workspace.complexSubsystem.archAction')
                  : t('workspace.complexSubsystem.rtlAction')}
              </Button>
              <Button
                variant="primary"
                size="md"
                className="shadow-md"
                icon={<ClipboardCheck size={15} />}
                onClick={() => void handleRequestDesignReview()}
                disabled={designReviewStarting || designReviewAccepting || managedRunning}
              >
                {designReviewStarting ? t('workspace.designReview.starting') : t('workspace.designReview.action')}
              </Button>
              <Button
                variant="success"
                size="md"
                className="shadow-md"
                icon={<Wrench size={15} />}
                onClick={() => void handleAcceptDesignReview()}
                disabled={designReviewStarting || designReviewAccepting || managedRunning}
              >
                {designReviewAccepting ? t('workspace.designReview.accepting') : t('workspace.designReview.accept')}
              </Button>
            </>
          ) : undefined}
        />

        {/* 门禁检查结果区：显示 gate 结果 + 重新检查按钮 */}
        {gate && (
          <div className="mt-2 flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => void handleRecheck()} disabled={agentStreaming}>
              {t('workspace.gate.recheck')}
            </Button>
            {gate.blocked ? (
              <span className="text-xs text-warning">{t('workspace.gate.fixThenRecheck')}</span>
            ) : gate.forced ? (
              <span className="text-xs text-warning">{t('workspace.gate.forcedNotice')}</span>
            ) : (
              <span className="text-xs text-success">{t('workspace.gate.passed')}</span>
            )}
          </div>
        )}

        {project.currentPhase === 'VERIF' && <VerifStatusBar projectId={project.id} agentStreaming={agentStreaming} refreshKey={`${verificationRevision}:${verifRunData?.runLoop?.updatedAt ?? ''}`}
          onAction={(prompt) => void guardManualVerifAction(() => handleVerificationGuidanceAction(prompt))}
          onPlanEnv={() => void guardManualVerifAction(handlePlanEnv)}
          onBasic={() => void guardManualVerifAction(handleBasicValidation)}
          onCorner={() => void guardManualVerifAction(handleCornerWaves)}
          onSignoff={() => void guardManualVerifAction(handleSignoff)} />}

        {project.currentPhase === 'SYNTH' && (
          <div className="mt-3 flex items-center gap-3 border-t border-line pt-3">
            <span className="text-xs font-medium text-muted">{t('workspace.synthBar.label')}</span>
            <Button variant="subtle" size="sm" onClick={() => void handleRunSynthesis()} disabled={agentStreaming}>
              {t('workspace.synthBar.run')}
            </Button>
            {agentStreaming && <span className="text-xs text-warning">{t('workspace.synthBar.agentRunning')}</span>}
          </div>
        )}
      </header>
  )
}
