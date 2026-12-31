import { useCallback, useEffect, useRef, useState } from 'react'
import { PHASE_ORDER, type Phase } from '@shared/types'
import type { ProjectActivitySummary, ProjectActivityType } from '@shared/activity'
import { useTranslation, phaseLabel, type MessageKey } from '../i18n'
import { BatchSessionPeek as SessionPeek } from './ChatPanel'
import { usePluginPanelActive } from './shell/PluginPanelActiveContext'

const ACTIVITY_KEYS: Record<ProjectActivityType, MessageKey> = {
  'review-started': 'activity.type.reviewStarted',
  'review-completed': 'activity.type.reviewCompleted',
  'fix-started': 'activity.type.fixStarted',
  'fix-completed': 'activity.type.fixCompleted',
  'loop-stopped': 'activity.type.loopStopped',
  'loop-paused': 'activity.type.loopPaused',
  'loop-resumed': 'activity.type.loopResumed',
  'gate-check': 'activity.type.gateCheck',
  'batch-started': 'activity.type.batchStarted',
  'batch-completed': 'activity.type.batchCompleted',
  'ut-started': 'activity.type.utStarted',
  'ut-completed': 'activity.type.utCompleted',
  'run-loop': 'activity.type.runLoop',
  'diagnostic-attempt': 'activity.type.diagnosticAttempt',
  'environment-adapter-approved': 'activity.type.environmentAdapterApproved',
  'environment-fallback-approved': 'activity.type.environmentFallbackApproved',
  'environment-fallback-rejected': 'activity.type.environmentFallbackRejected'
}

export function PhaseActivityPanel({ projectId, onOpenFile }: { projectId: string; onOpenFile: (reference: string) => void }): React.JSX.Element | null {
  const { t } = useTranslation()
  const [summary, setSummary] = useState<ProjectActivitySummary | null>(null)
  const [peekSession, setPeekSession] = useState<string | null>(null)
  const [controlBusy, setControlBusy] = useState<Phase | null>(null)
  const [controlError, setControlError] = useState('')

  const isActive = usePluginPanelActive()
  const wasActiveRef = useRef(isActive)
  const readSummary = useCallback(() => window.moonglass.activity.summary(projectId), [projectId])
  const loadSummary = useCallback(async (onValue: (value: ProjectActivitySummary | null) => void): Promise<void> => {
    try {
      onValue(await readSummary())
    } catch {
      onValue(null)
    }
  }, [readSummary])
  useEffect(() => {
    let alive = true
    void loadSummary((value) => { if (alive) setSummary(value) })
    return () => { alive = false }
  }, [loadSummary])
  useEffect(() => {
    if (!isActive) {
      wasActiveRef.current = false
      return
    }
    // 从隐藏保活恢复激活的瞬间立即补拉一次最新 summary
    if (!wasActiveRef.current) {
      void loadSummary(setSummary)
    }
    wasActiveRef.current = true
    const timer = window.setInterval(() => { void loadSummary(setSummary) }, 2000)
    return () => { window.clearInterval(timer) }
  }, [isActive, loadSummary])

  const controlLoop = async (phase: 'ARCH' | 'RTL', action: 'pause' | 'resume'): Promise<void> => {
    if (controlBusy) return
    setControlBusy(phase)
    setControlError('')
    try {
      if (action === 'pause') await window.moonglass.agent.pauseDesignReviewLoop(projectId, phase)
      else await window.moonglass.agent.resumeDesignReviewLoop(projectId, phase)
      setSummary(await readSummary())
    } catch (error) {
      setControlError(error instanceof Error ? error.message : String(error))
    } finally {
      setControlBusy(null)
    }
  }

  if (!summary || summary.events.length === 0) return null

  return (
    <section className="mb-3 rounded-lg border border-zinc-200 bg-white p-3">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-800">{t('activity.title')}</h2>
        <span className="text-xs text-zinc-400">{t('activity.subtitle')}</span>
      </div>
      {controlError && <p className="mb-2 text-xs text-red-600">{controlError}</p>}
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {PHASE_ORDER.map((phase) => {
          const item = summary.phases[phase]
          if (item.iteration === 0) return null
          const designLoop = phase === 'ARCH' || phase === 'RTL'
          return (
            <article key={phase} className="rounded border border-zinc-200 bg-zinc-50 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-xs text-zinc-800">{phaseLabel(phase)}</strong>
                <div className="flex items-center gap-2">
                  {designLoop && (item.state === 'reviewing' || item.state === 'fixing') && (
                    <button
                      type="button"
                      disabled={controlBusy !== null}
                      onClick={() => void controlLoop(phase, 'pause')}
                      title={t('activity.control.pauseHint')}
                      className="text-[11px] text-amber-700 hover:underline disabled:opacity-50"
                    >
                      {t('activity.control.pause')}
                    </button>
                  )}
                  {designLoop && item.state === 'paused' && (
                    <button
                      type="button"
                      disabled={controlBusy !== null}
                      onClick={() => void controlLoop(phase, 'resume')}
                      title={t('activity.control.resumeHint')}
                      className="text-[11px] text-blue-700 hover:underline disabled:opacity-50"
                    >
                      {t('activity.control.resume')}
                    </button>
                  )}
                  <span className={`text-[11px] ${item.state === 'stopped' || item.state === 'failed' ? 'text-red-600' : item.state === 'ready' ? 'text-emerald-700' : item.state === 'paused' ? 'text-amber-700' : 'text-blue-700'}`}>
                    {t(`activity.state.${item.state}`)}
                  </span>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-zinc-600">
                <span>{t('activity.reviewCount', { count: item.reviewRound })}</span>
                <span>{t('activity.fixCount', { count: item.fixAttempt })}</span>
                <span>{t('activity.iterationCount', { count: item.iteration })}</span>
              </div>
              {item.pendingMajor !== null && (
                <p className={`mt-1 text-[11px] ${item.pendingMajor > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                  {t('activity.pendingMajor', { count: item.pendingMajor })}
                </p>
              )}
              {item.verification && (
                <div className="mt-2 rounded border border-zinc-200 bg-white p-2">
                  <div className="grid grid-cols-2 gap-1 text-[11px] text-zinc-600">
                    <span>{t('activity.verification.runs', { count: item.verification.runs })}</span>
                    <span>{t('activity.verification.batches', { count: item.verification.batches })}</span>
                    <span>{t('activity.verification.utAttempts', { count: item.verification.utAttempts })}</span>
                    <span>{t('activity.verification.diagnosticAttempts', { count: item.verification.diagnosticAttempts })}</span>
                    <span className="text-emerald-700">{t('activity.verification.passed', { count: item.verification.passed })}</span>
                    <span className="text-red-600">{t('activity.verification.failed', { count: item.verification.failed })}</span>
                  </div>
                  <div className="mt-2 border-t border-zinc-100 pt-1.5 text-[11px] text-zinc-600">
                    {item.verification.coverage ? (
                      <>
                        <p className="text-zinc-400">{t('activity.verification.coverage', { generatedAt: new Date(item.verification.coverage.generatedAt).toLocaleString() })}</p>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {item.verification.coverage.line !== undefined && <span>{t('activity.verification.line', { value: item.verification.coverage.line })}</span>}
                          {item.verification.coverage.branch !== undefined && <span>{t('activity.verification.branch', { value: item.verification.coverage.branch })}</span>}
                          {item.verification.coverage.functional !== undefined && <span>{t('activity.verification.functional', { value: item.verification.coverage.functional })}</span>}
                        </div>
                      </>
                    ) : <p className="text-zinc-400">{t('activity.verification.unavailable')}</p>}
                  </div>
                </div>
              )}
              <p className="mt-1 line-clamp-2 text-[11px] text-zinc-500" title={item.lastMessage}>{item.lastMessage}</p>
            </article>
          )
        })}
      </div>
      <details className="mt-3 rounded border border-zinc-200 bg-zinc-50 px-2.5 py-2">
        <summary className="cursor-pointer text-xs font-medium text-zinc-700">{t('activity.recent')}</summary>
        <ul className="mt-2 space-y-2">
          {summary.events.slice(0, 12).map((event) => (
            <li key={event.id} className="rounded border border-zinc-200 bg-white p-2 text-[11px] text-zinc-600">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-zinc-700">{phaseLabel(event.phase)}</span>
                <span className="text-blue-700">{t(ACTIVITY_KEYS[event.type])}</span>
                <span className="ml-auto text-zinc-400">{new Date(event.at).toLocaleString()}</span>
              </div>
              <p className="mt-1 text-zinc-700">{event.message}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                {event.sessionName && (
                  <button
                    type="button"
                    onClick={() => setPeekSession(event.sessionName!)}
                    title={t('activity.detail.openSession', { name: event.sessionName })}
                    className="text-left text-blue-700 hover:underline"
                  >
                    {t('activity.detail.session')}：{event.sessionName}
                  </button>
                )}
                {event.implementationSessionName && event.implementationSessionName !== event.sessionName && (
                  <button
                    type="button"
                    onClick={() => setPeekSession(event.implementationSessionName!)}
                    title={t('activity.detail.openSession', { name: event.implementationSessionName! })}
                    className="text-left text-blue-700 hover:underline"
                  >
                    {t('activity.detail.implementationSession')}：{event.implementationSessionName}
                  </button>
                )}
                {event.model && <span>{t('activity.detail.model')}：{event.model}</span>}
              </div>
              {event.evidenceRefs.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-start gap-x-3 gap-y-1 border-t border-zinc-100 pt-1.5">
                  <span className="shrink-0 text-zinc-400">{t('activity.detail.evidence')}：</span>
                  {event.evidenceRefs.map((reference) => (
                    <button
                      key={reference}
                      type="button"
                      onClick={() => onOpenFile(reference)}
                      title={t('activity.detail.openEvidence', { path: reference })}
                      className="break-all text-left text-blue-700 hover:underline"
                    >
                      {reference}
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      </details>
      {peekSession && (
        <SessionPeek
          projectId={projectId}
          session={{
            name: peekSession,
            file: '',
            label: peekSession,
            messageCount: 0,
            modelLabel: '',
            selectedModel: null,
            isActive: false,
            isRunning: false
          }}
          onClose={() => setPeekSession(null)}
        />
      )}
    </section>
  )
}
