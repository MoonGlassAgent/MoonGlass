import { AlertTriangle, Bot, CheckCircle2, FileText, Filter, Gauge, Loader2, Wrench } from 'lucide-react'
import type { BoardOverviewSummary, BoardTaskKind, BoardTaskStatus } from '@shared/ipc-contract'
import { phaseLabel, useTranslation } from '../../i18n'
import { Badge } from '../ui'
import { formatCompactTokens } from './board-utils.ts'

export type BoardStatusFilter = 'all' | Extract<BoardTaskStatus, 'pending-human' | 'running' | 'needs-fix' | 'success'>

interface BoardOverviewBarProps {
  overview: BoardOverviewSummary
  totalTasks: number
  availableKinds: BoardTaskKind[]
  statusFilter: BoardStatusFilter
  kindFilter: 'all' | BoardTaskKind
  onStatusFilterChange: (next: BoardStatusFilter) => void
  onKindFilterChange: (next: 'all' | BoardTaskKind) => void
  onPreviewEvidence: (relPath: string) => void
}

function ratioBarClass(used: number, max: number): string {
  if (max <= 0) return 'bg-info'
  const ratio = used / max
  if (ratio >= 0.9) return 'bg-danger'
  if (ratio >= 0.7) return 'bg-warning'
  return 'bg-success'
}

export function BoardOverviewBar({
  overview,
  totalTasks,
  availableKinds,
  statusFilter,
  kindFilter,
  onStatusFilterChange,
  onKindFilterChange,
  onPreviewEvidence
}: BoardOverviewBarProps): React.JSX.Element {
  const { t } = useTranslation()
  const statusButtons: Array<{
    key: BoardStatusFilter
    label: string
    icon?: React.ReactNode
    highlight?: 'warning' | 'info' | 'danger' | 'success'
  }> = [
    { key: 'all', label: t('board.overview.filterAll', { count: totalTasks }) },
    {
      key: 'pending-human',
      label: t('board.overview.filterPendingHuman', { count: overview.pendingHumanCount }),
      icon: <AlertTriangle size={12} />,
      highlight: overview.pendingHumanCount > 0 ? 'warning' : undefined
    },
    {
      key: 'running',
      label: t('board.overview.filterRunning', { count: overview.runningCount }),
      icon: <Loader2 size={12} className={overview.runningCount > 0 ? 'animate-spin' : ''} />,
      highlight: overview.runningCount > 0 ? 'info' : undefined
    },
    {
      key: 'needs-fix',
      label: t('board.overview.filterNeedsFix', { count: overview.needsFixCount }),
      icon: <Wrench size={12} />,
      highlight: overview.needsFixCount > 0 ? 'danger' : undefined
    },
    {
      key: 'success',
      label: t('board.overview.filterSuccess', { count: overview.successCount }),
      icon: <CheckCircle2 size={12} />,
      highlight: 'success'
    }
  ]

  const budget = overview.runLoopBudget
  const beatPct = budget && budget.maxBeats > 0 ? Math.min(100, Math.round((budget.beats / budget.maxBeats) * 100)) : 0
  const managed = overview.managedRun

  return (
    <div className="shrink-0 space-y-2 border-b border-line bg-surface/80 px-5 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('board.title')}>
          {statusButtons.map((btn) => {
            const active = statusFilter === btn.key
            const toneClass = active
              ? 'border-accent bg-accent-soft text-accent font-semibold'
              : btn.highlight === 'warning'
                ? 'border-warning-border bg-warning-soft text-warning hover:brightness-95'
                : btn.highlight === 'danger'
                  ? 'border-danger-border bg-danger-soft text-danger hover:brightness-95'
                  : btn.highlight === 'info'
                    ? 'border-info-border bg-info-soft text-info hover:brightness-95'
                    : 'border-line bg-subtle text-fg-secondary hover:border-line-strong hover:text-fg'
            return (
              <button
                key={btn.key}
                type="button"
                onClick={() => onStatusFilterChange(btn.key)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors ${toneClass}`}
              >
                {btn.icon}
                <span>{btn.label}</span>
              </button>
            )
          })}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-muted">
            <Filter size={13} />
            <select
              value={kindFilter}
              onChange={(event) => onKindFilterChange(event.target.value as 'all' | BoardTaskKind)}
              className="rounded-control border border-line bg-surface px-2 py-1 text-xs text-fg outline-none focus:border-accent"
            >
              <option value="all">{t('board.overview.filterKindAll')}</option>
              {availableKinds.map((kind) => (
                <option key={kind} value={kind}>{t(`board.kind.${kind}`)}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {(managed || budget) && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {managed && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-subtle px-2.5 py-1">
              <Bot size={13} className={managed.running ? 'animate-pulse text-accent' : 'text-muted'} />
              <span className="text-fg-secondary">
                {managed.running
                  ? t('board.overview.managedRunning', {
                      phase: managed.currentPhase ? phaseLabel(managed.currentPhase) : '…',
                      target: phaseLabel(managed.endPhase)
                    })
                  : t('board.overview.managedFinished', {
                      outcome: managed.outcome,
                      target: phaseLabel(managed.endPhase)
                    })}
              </span>
              {managed.reportPath && (
                <button
                  type="button"
                  onClick={() => onPreviewEvidence(managed.reportPath!)}
                  className="inline-flex items-center gap-1 text-accent hover:underline"
                >
                  <FileText size={12} />
                  {t('board.overview.managedReport')}
                </button>
              )}
            </div>
          )}

          {budget && (
            <div className="flex flex-wrap items-center gap-2.5 rounded-md border border-line bg-subtle px-2.5 py-1">
              <Gauge size={13} className="text-muted" />
              <span className="font-medium text-fg">{t('board.overview.budgetTitle')}</span>
              {budget.wave && <Badge tone="info">{budget.wave}</Badge>}
              <span className="text-fg-secondary">{t('board.overview.budgetBeats', { used: budget.beats, max: budget.maxBeats })}</span>
              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-line">
                <span className={`block h-full rounded-full ${ratioBarClass(budget.beats, budget.maxBeats)}`} style={{ width: `${beatPct}%` }} />
              </span>
              <span className="text-fg-secondary">
                {t('board.overview.budgetTokens', { used: formatCompactTokens(budget.tokensUsed), max: formatCompactTokens(budget.maxTokens) })}
              </span>
              <span className="text-fg-secondary">
                {t('board.overview.budgetWall', { used: budget.wallMinutesUsed, max: budget.maxWallMinutes })}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
