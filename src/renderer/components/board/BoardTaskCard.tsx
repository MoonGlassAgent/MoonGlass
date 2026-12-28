import { useState } from 'react'
import { ChevronDown, ChevronUp, ExternalLink, FileText, Link2, ShieldAlert, ShieldCheck, ShieldQuestion, Sparkles } from 'lucide-react'
import type { BoardTask, BoardTaskNavigation } from '@shared/ipc-contract'
import { useTranslation } from '../../i18n'
import { Badge } from '../ui'
import { activityOf, CONFIDENCE_TONES, formatDuration, formatRelativeTime, formatTime, STATUS_TONES } from './board-utils.ts'

interface BoardTaskCardProps {
  task: BoardTask
  highlighted?: boolean
  onNavigateWorkspace: (nav: BoardTaskNavigation) => void
  onPreviewEvidence: (relPath: string) => void
  onLocateTask: (taskId: string) => void
  onAskAi?: (task: BoardTask) => void
}

function ConfidenceIcon({ level }: { level: NonNullable<BoardTask['confidence']> }): React.JSX.Element | null {
  if (level === 'evidence-closed') return <ShieldCheck size={11} />
  if (level === 'with-risk') return <ShieldQuestion size={11} />
  if (level === 'blocked') return <ShieldAlert size={11} />
  return null
}

export function BoardTaskCard({
  task,
  highlighted = false,
  onNavigateWorkspace,
  onPreviewEvidence,
  onLocateTask,
  onAskAi
}: BoardTaskCardProps): React.JSX.Element {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const latest = task.attempts.at(-1)
  const latestDuration = latest ? formatDuration(latest) : null
  const latestActivity = activityOf(task)
  const relativeTime = formatRelativeTime(latestActivity, {
    justNow: t('board.relativeJustNow'),
    minutesAgo: (count) => t('board.relativeMinutesAgo', { count }),
    hoursAgo: (count) => t('board.relativeHoursAgo', { count }),
    daysAgo: (count) => t('board.relativeDaysAgo', { count })
  })
  const primaryEvidence = task.navigation?.evidencePaths?.[0]
  const confidence = task.confidence && task.confidence !== 'neutral' ? task.confidence : null
  const summaryText = task.summary || latest?.note

  const actionLabel = task.navigation?.sessionName
    ? t('board.actions.openSession')
    : task.navigation?.tab === 'verifrun'
      ? t('board.actions.openVerifRun')
      : t('board.actions.openWorkspace')

  return (
    <article
      id={`board-task-${task.id}`}
      data-board-task={task.id}
      data-status={task.status}
      className={`rounded-lg border bg-surface p-3 shadow-sm transition-all ${
        highlighted
          ? 'border-accent bg-accent-soft/30 ring-2 ring-accent/60'
          : task.status === 'pending-human'
            ? 'border-warning-border'
            : task.status === 'needs-fix'
              ? 'border-danger-border/70'
              : 'border-line'
      }`}
    >
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-label={t('board.expandTask')}
        aria-expanded={expanded}
        className="w-full text-left"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="accent">{t(`board.kind.${task.kind}`)}</Badge>
          <Badge tone={STATUS_TONES[task.status]}>{t(`board.status.${task.status}`)}</Badge>
          {confidence && (
            <Badge tone={CONFIDENCE_TONES[confidence]} title={task.confidenceNote}>
              <ConfidenceIcon level={confidence} />
              <span>{t(`board.confidence.${confidence}`)}</span>
            </Badge>
          )}
          {task.routeSource && (
            <Badge tone={task.routeSource === 'commercial' ? 'violet' : 'muted'}>
              {t(`board.routeSource.${task.routeSource}`)}
            </Badge>
          )}
          <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-muted">
            <span>{t('board.attempts', { count: task.attempts.length })}</span>
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </span>
        </div>

        <h3 className="mt-2 break-words text-sm font-semibold leading-5 text-fg" title={task.id}>
          {task.title}
        </h3>

        {summaryText && (
          <p className="mt-1 line-clamp-2 break-words text-xs leading-4 text-fg-secondary">
            {summaryText}
          </p>
        )}

        {task.confidenceNote && confidence && confidence !== 'evidence-closed' && (
          <p className={`mt-1.5 rounded px-2 py-1 text-[11px] leading-4 ${
            confidence === 'blocked' ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning'
          }`}>
            {task.confidenceNote}
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
          {relativeTime && <span>{relativeTime}</span>}
          {latestDuration && <span>· {t('board.duration', { value: latestDuration })}</span>}
          {latest?.model && <span className="truncate">· {latest.model}</span>}
        </div>
      </button>

      {task.relations && task.relations.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5 border-t border-line/70 pt-2">
          {task.relations.map((rel) => (
            <button
              key={`${rel.relation}-${rel.targetTaskId}`}
              type="button"
              title={t('board.relations.locateTitle')}
              onClick={() => onLocateTask(rel.targetTaskId)}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-subtle px-2 py-0.5 text-[11px] text-fg-secondary transition-colors hover:border-accent hover:text-accent"
            >
              <Link2 size={10} />
              <span>{t(`board.relations.${rel.relation}`, { label: rel.label })}</span>
            </button>
          ))}
        </div>
      )}

      {(task.navigation || primaryEvidence || onAskAi) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2 text-[11px]">
          {task.navigation && (
            <button
              type="button"
              onClick={() => onNavigateWorkspace(task.navigation!)}
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-medium transition-colors ${
                task.status === 'pending-human'
                  ? 'border-warning-border bg-warning-soft text-warning hover:brightness-95'
                  : 'border-line bg-subtle text-fg-secondary hover:border-accent hover:text-accent'
              }`}
            >
              <ExternalLink size={11} />
              <span>{actionLabel}</span>
            </button>
          )}
          {primaryEvidence && (
            <button
              type="button"
              onClick={() => onPreviewEvidence(primaryEvidence)}
              className="inline-flex items-center gap-1 rounded border border-line bg-subtle px-2 py-0.5 text-fg-secondary transition-colors hover:border-accent hover:text-accent"
            >
              <FileText size={11} />
              <span>{t('board.actions.previewEvidence')}</span>
            </button>
          )}
          {onAskAi && (
            <button
              type="button"
              onClick={() => onAskAi(task)}
              title={t('stage4.askAi.taskTooltip')}
              className="ml-auto inline-flex items-center gap-1 rounded border border-accent/30 bg-accent-soft px-2 py-0.5 font-medium text-accent transition-colors hover:border-accent"
            >
              <Sparkles size={11} />
              <span>{t('stage4.askAi.button')}</span>
            </button>
          )}
        </div>
      )}

      {expanded && (
        <div className="mt-3 space-y-2 border-t border-line pt-3">
          <p className="break-all font-mono text-[11px] text-muted">
            {t('board.taskId')}: {task.id}
          </p>
          <ol className="space-y-2">
            {[...task.attempts].reverse().map((attempt) => {
              const duration = formatDuration(attempt)
              return (
                <li
                  key={`${attempt.index}-${attempt.startedAt}-${attempt.settledAt ?? 'running'}`}
                  className="rounded border border-line bg-subtle p-2 text-[11px] leading-4 text-fg-secondary"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <strong>#{attempt.index}</strong>
                    <span className="break-all">{attempt.model || t('board.noModel')}</span>
                    <Badge tone={attempt.verdict === 'success' ? 'success' : attempt.verdict === 'running' ? 'info' : attempt.verdict === 'no-evidence' ? 'warning' : 'danger'}>
                      {t(`board.verdict.${attempt.verdict}`)}
                    </Badge>
                  </div>
                  <div className="mt-1 grid gap-0.5 text-muted">
                    <span>{t('board.startedAt')}：{formatTime(attempt.startedAt, t('board.noTime'))}</span>
                    <span>{t('board.settledAt')}：{formatTime(attempt.settledAt, t('board.noTime'))}</span>
                    {duration && <span>{t('board.duration', { value: duration })}</span>}
                  </div>
                  {attempt.note && <p className="mt-1 break-words text-fg-secondary">{attempt.note}</p>}
                  {attempt.evidencePath && (
                    <button
                      type="button"
                      onClick={() => onPreviewEvidence(attempt.evidencePath!)}
                      className="mt-1.5 inline-flex items-center gap-1 text-accent hover:underline"
                    >
                      <FileText size={11} />
                      <span className="break-all font-mono">{attempt.evidencePath}</span>
                    </button>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </article>
  )
}
