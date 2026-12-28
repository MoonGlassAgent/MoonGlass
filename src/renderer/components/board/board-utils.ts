import type {
  BoardAttempt,
  BoardConfidenceLevel,
  BoardTask,
  BoardTaskStatus
} from '@shared/ipc-contract'
import type { PhaseStatus } from '@shared/types'
import type { BadgeTone } from '../ui/Badge'

export const STATUS_TONES: Record<BoardTaskStatus, BadgeTone> = {
  success: 'success',
  running: 'info',
  'needs-fix': 'danger',
  'pending-human': 'warning',
  'not-started': 'muted'
}

export const PHASE_STATUS_TONES: Record<PhaseStatus, BadgeTone> = {
  locked: 'muted',
  active: 'info',
  completed: 'success',
  blocked: 'danger',
  skipped: 'warning'
}

export const CONFIDENCE_TONES: Record<BoardConfidenceLevel, BadgeTone> = {
  'evidence-closed': 'success',
  'with-risk': 'warning',
  blocked: 'danger',
  neutral: 'muted'
}

export function activityOf(task: BoardTask): number {
  return task.attempts.reduce(
    (latest, attempt) => Math.max(latest, Date.parse(attempt.settledAt ?? '') || 0, Date.parse(attempt.startedAt) || 0),
    0
  )
}

export function formatTime(value: string | undefined, empty: string): string {
  return value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString() : empty
}

export function formatDuration(attempt: BoardAttempt): string | null {
  if (!attempt.settledAt) return null
  const started = Date.parse(attempt.startedAt)
  const settled = Date.parse(attempt.settledAt)
  if (!Number.isFinite(started) || !Number.isFinite(settled) || settled < started) return null
  const seconds = Math.round((settled - started) / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

export function formatRelativeTime(
  timestampMs: number,
  format: {
    justNow: string
    minutesAgo: (count: number) => string
    hoursAgo: (count: number) => string
    daysAgo: (count: number) => string
  }
): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return ''
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000))
  if (diffSec < 60) return format.justNow
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return format.minutesAgo(diffMin)
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return format.hoursAgo(diffHours)
  return format.daysAgo(Math.floor(diffHours / 24))
}

export function formatCompactTokens(value: number): string {
  if (!Number.isFinite(value) || value < 1000) return String(Math.max(0, Math.round(value || 0)))
  if (value < 1_000_000) return `${(value / 1000).toFixed(value >= 100_000 ? 0 : 1)}K`
  return `${(value / 1_000_000).toFixed(2)}M`
}
