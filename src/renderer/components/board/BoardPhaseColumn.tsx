import { AlertCircle, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react'
import type { BoardPhaseSummary, BoardTask, BoardTaskNavigation } from '@shared/ipc-contract'
import { phaseLabel, useTranslation } from '../../i18n'
import { Badge } from '../ui'
import { CONFIDENCE_TONES, PHASE_STATUS_TONES } from './board-utils.ts'
import { BoardTaskCard } from './BoardTaskCard.tsx'

interface BoardPhaseColumnProps {
  phaseSummary: BoardPhaseSummary
  tasks: BoardTask[]
  highlightedTaskId: string | null
  onNavigateWorkspace: (nav: BoardTaskNavigation) => void
  onPreviewEvidence: (relPath: string) => void
  onLocateTask: (taskId: string) => void
  onAskAi?: (task: BoardTask) => void
}

export function BoardPhaseColumn({
  phaseSummary,
  tasks,
  highlightedTaskId,
  onNavigateWorkspace,
  onPreviewEvidence,
  onLocateTask,
  onAskAi
}: BoardPhaseColumnProps): React.JSX.Element {
  const { t } = useTranslation()
  const gateTone = phaseSummary.gateFailedErrors > 0
    ? 'danger'
    : phaseSummary.gateTotal > 0 && phaseSummary.gatePassed === phaseSummary.gateTotal
      ? 'success'
      : 'warning'
  const showConfidence = phaseSummary.confidence !== 'neutral'

  return (
    <section
      data-board-phase={phaseSummary.phase}
      className={`flex max-h-full w-80 shrink-0 flex-col rounded-lg border bg-subtle p-2.5 ${
        phaseSummary.isCurrent ? 'border-accent/60 ring-1 ring-accent/25' : 'border-line'
      }`}
    >
      <header className="mb-2.5 space-y-1.5 border-b border-line pb-2 px-0.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <h2 className="truncate text-sm font-semibold text-fg">{phaseLabel(phaseSummary.phase)}</h2>
            {phaseSummary.isCurrent && <Badge tone="accent">{t('board.phaseHeader.current')}</Badge>}
          </div>
          <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted border border-line">
            {tasks.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={PHASE_STATUS_TONES[phaseSummary.status]}>
            {t(`board.phaseHeader.status.${phaseSummary.status}`)}
          </Badge>
          {phaseSummary.gateTotal > 0 && (
            <Badge tone={gateTone}>
              {t('board.phaseHeader.gateSummary', { passed: phaseSummary.gatePassed, total: phaseSummary.gateTotal })}
            </Badge>
          )}
          {phaseSummary.changePending && (
            <Badge tone="warning" title={phaseSummary.changeReason}>
              <AlertCircle size={11} />
              <span>{t('board.phaseHeader.changePending')}</span>
            </Badge>
          )}
          {showConfidence && (
            <Badge tone={CONFIDENCE_TONES[phaseSummary.confidence]} title={phaseSummary.confidenceNote}>
              {phaseSummary.confidence === 'evidence-closed' && <ShieldCheck size={11} />}
              {phaseSummary.confidence === 'with-risk' && <ShieldQuestion size={11} />}
              {phaseSummary.confidence === 'blocked' && <ShieldAlert size={11} />}
              <span>{t(`board.confidence.${phaseSummary.confidence}`)}</span>
            </Badge>
          )}
        </div>

        {phaseSummary.metrics.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {phaseSummary.metrics.map((metric) => (
              <span
                key={`${metric.label}-${metric.value}`}
                className="inline-flex items-center gap-1 rounded bg-surface px-1.5 py-0.5 text-[11px] text-fg-secondary border border-line/70"
              >
                <span className="text-muted">{metric.label}</span>
                <strong className="font-medium text-fg">{metric.value}</strong>
              </span>
            ))}
          </div>
        )}
      </header>

      <div className="space-y-2.5 overflow-y-auto pr-0.5">
        {tasks.length === 0 ? (
          <p className="rounded border border-dashed border-line-strong p-4 text-center text-xs text-muted">
            {t('board.emptyPhase')}
          </p>
        ) : (
          tasks.map((task, index) => (
            <BoardTaskCard
              key={`${task.id}-${index}`}
              task={task}
              highlighted={highlightedTaskId === task.id}
              onNavigateWorkspace={onNavigateWorkspace}
              onPreviewEvidence={onPreviewEvidence}
              onLocateTask={onLocateTask}
              onAskAi={onAskAi}
            />
          ))
        )}
      </div>
    </section>
  )
}
