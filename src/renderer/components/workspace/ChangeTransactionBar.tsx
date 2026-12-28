import { CheckCircle2, FileText, GitBranch, Play, RefreshCw, RotateCcw, ShieldCheck, X } from 'lucide-react'
import type { ChangeTransaction } from '@shared/change-transaction'
import type { Phase } from '@shared/types'
import { phaseLabel, useTranslation } from '../../i18n'
import { Badge, Button } from '../ui'

interface ChangeTransactionBarProps {
  transaction: ChangeTransaction
  busy?: boolean
  onRefreshImpact: () => void
  onRespondPhase: (phase: Phase) => void
  onVerifyStep: (phase: Phase) => void
  onRunTargetedRegression: () => void
  onMarkNonFunctional: () => void
  onRollback: () => void
  onClose: () => void
  onOpenFile: (relPath: string) => void
}

export function ChangeTransactionBar({
  transaction,
  busy = false,
  onRefreshImpact,
  onRespondPhase,
  onVerifyStep,
  onRunTargetedRegression,
  onMarkNonFunctional,
  onRollback,
  onClose,
  onOpenFile
}: ChangeTransactionBarProps): React.JSX.Element {
  const { t } = useTranslation()
  const levelTone = transaction.impactLevel === 'L0-non-functional'
    ? 'success'
    : transaction.impactLevel === 'L1-local' ? 'warning' : 'danger'
  const nextPendingDownstream = transaction.steps.find((step) => step.phase !== transaction.sourcePhase && step.status === 'pending')
  const sourceStep = transaction.steps.find((step) => step.phase === transaction.sourcePhase)
  const verifStepPending = transaction.steps.some((step) => step.phase === 'VERIF' && (step.status === 'pending' || step.status === 'in-progress'))

  return (
    <div className="mb-3 space-y-2 rounded-control border border-warning-border bg-warning-soft/50 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <GitBranch size={14} className="shrink-0 text-warning" />
        <span className="font-semibold text-fg">
          {transaction.origin === 'explicit'
            ? t('workspace.changeBar.titleExplicit', { id: transaction.id })
            : t('workspace.changeBar.titleImplicit', { id: transaction.id })}
        </span>
        <Badge tone={levelTone}>{t(`workspace.changeBar.level.${transaction.impactLevel}`)}</Badge>
        {transaction.autoPausedVerifLoop && <Badge tone="info">{t('workspace.changeBar.autoPausedVerif')}</Badge>}
        {transaction.changedModules.length > 0 && (
          <span className="text-fg-secondary">
            {t('workspace.changeBar.modulesSummary', { modules: transaction.changedModules.slice(0, 4).join(t('common.listSeparator')) })}
          </span>
        )}
        {transaction.affectedScenarioIds.length > 0 && (
          <span className="font-medium text-warning">
            {t('workspace.changeBar.scenariosSummary', { count: transaction.affectedScenarioIds.length })}
          </span>
        )}
        {transaction.changedFiles.length > 0 && transaction.changedModules.length === 0 && (
          <span className="text-fg-secondary">
            {t('workspace.changeBar.filesSummary', { count: transaction.changedFiles.length })}
          </span>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {transaction.changeRequestPath && (
            <button
              type="button"
              onClick={() => onOpenFile(transaction.changeRequestPath!)}
              className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-0.5 text-[11px] text-accent hover:border-accent"
            >
              <FileText size={11} />
              <span>{t('workspace.changeBar.viewCr')}</span>
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={onRefreshImpact}
            title={t('workspace.changeBar.refresh')}
            className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-0.5 text-[11px] text-fg-secondary hover:border-accent hover:text-accent disabled:opacity-50"
          >
            <RefreshCw size={11} />
            <span>{t('workspace.changeBar.refresh')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            title={t('workspace.changeBar.close')}
            className="inline-flex h-5 w-5 items-center justify-center rounded text-muted hover:bg-surface hover:text-fg disabled:opacity-50"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {transaction.impactLevel === 'L0-non-functional' && (
        <p className="text-[11px] text-success">{t('workspace.changeBar.l0Hint')}</p>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {transaction.steps.map((step, index) => (
          <span key={step.phase} className="inline-flex items-center gap-1">
            {index > 0 && <span className="text-muted">→</span>}
            <button
              type="button"
              disabled={busy || step.status === 'verified' || step.status === 'skipped'}
              title={step.detail}
              onClick={() => {
                if (step.phase === transaction.sourcePhase) onVerifyStep(step.phase)
                else onRespondPhase(step.phase)
              }}
              className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                step.status === 'verified'
                  ? 'bg-success-soft text-success'
                  : step.status === 'skipped'
                    ? 'bg-subtle text-muted'
                    : step.status === 'in-progress'
                      ? 'border border-accent-border bg-accent-soft text-accent hover:brightness-95'
                      : 'border border-warning-border bg-surface text-warning hover:bg-warning-soft'
              }`}
            >
              {phaseLabel(step.phase)} {step.status === 'verified' ? '✓' : step.status === 'skipped' ? '—' : step.status === 'in-progress' ? '…' : '!'}
            </button>
          </span>
        ))}

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {sourceStep && sourceStep.status !== 'verified' && (
            <Button size="sm" variant="secondary" disabled={busy} icon={<ShieldCheck size={12} />} onClick={() => onVerifyStep(sourceStep.phase)}>
              {t('workspace.changeBar.verifyPhase', { phase: sourceStep.phase })}
            </Button>
          )}
          {verifStepPending && transaction.affectedScenarioIds.length > 0 && (
            <Button size="sm" variant="primary" disabled={busy} icon={<Play size={12} />} onClick={onRunTargetedRegression}>
              {t('workspace.changeBar.runTargetedRegression', { count: transaction.affectedScenarioIds.length })}
            </Button>
          )}
          {nextPendingDownstream && !(nextPendingDownstream.phase === 'VERIF' && transaction.affectedScenarioIds.length > 0) && (
            <Button size="sm" variant="secondary" disabled={busy} icon={<Play size={12} />} onClick={() => onRespondPhase(nextPendingDownstream.phase)}>
              {t('workspace.changeBar.respondNextPhase', { phase: nextPendingDownstream.phase })}
            </Button>
          )}
          {!transaction.crossPhaseBoundary && (
            <Button size="sm" variant="ghost" disabled={busy} icon={<CheckCircle2 size={12} />} onClick={onMarkNonFunctional}>
              {t('workspace.changeBar.markNonFunctional')}
            </Button>
          )}
          {transaction.baselineCheckpointRef && (
            <Button size="sm" variant="danger" disabled={busy} icon={<RotateCcw size={12} />} onClick={onRollback}>
              {t('workspace.changeBar.rollback')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
