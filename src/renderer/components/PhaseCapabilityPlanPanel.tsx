import { useEffect, useRef, useState } from 'react'
import { Info } from 'lucide-react'
import type {
  Phase,
  PhaseCapabilityPlan,
  PostureView,
  ProjectCapabilityAdapterStatus,
  ProjectCapabilityEvidenceStatus,
  ProjectSessionActivity,
  UserEnvironmentCapability
} from '@shared/types'
import type { ProjectActivitySummary } from '@shared/activity'
import type { ProjectDashboardSnapshot } from '@shared/project-dashboard'
import { useTranslation, type MessageKey } from '../i18n'
import { PostureDashboardInfo, type RtlPhaseInfoSnapshot } from './posture/PostureDashboardInfo'

interface CapabilityState {
  adapter: ProjectCapabilityAdapterStatus | null
  evidence?: ProjectCapabilityEvidenceStatus
  error?: string
}

interface PhaseCapabilityPlanPanelProps {
  projectId: string
  phase: Phase
  refreshKey?: string
  variant?: 'info' | 'inline'
}

export function PhaseCapabilityPlanPanel({ projectId, phase, refreshKey, variant = 'info' }: PhaseCapabilityPlanPanelProps): React.JSX.Element | null {
  const { t } = useTranslation()
  const [plan, setPlan] = useState<PhaseCapabilityPlan | null>(null)
  const [states, setStates] = useState<Record<string, CapabilityState>>({})
  const [view, setView] = useState<PostureView | null>(null)
  const [activity, setActivity] = useState<ProjectActivitySummary | null>(null)
  const [session, setSession] = useState<ProjectSessionActivity | undefined>()
  const [dashboard, setDashboard] = useState<ProjectDashboardSnapshot | null>(null)
  const [rtlSnapshot, setRtlSnapshot] = useState<RtlPhaseInfoSnapshot | null>(null)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [requestVersion, setRequestVersion] = useState(0)
  const loadedAtRef = useRef(0)

  useEffect(() => {
    loadedAtRef.current = 0
    setPlan(null)
    setStates({})
    setView(null)
    setRtlSnapshot(null)
  }, [projectId, phase, refreshKey])

  useEffect(() => {
    if (variant === 'info' && !expanded) return
    if (Date.now() - loadedAtRef.current < 15_000) return
    let active = true
    const load = async (): Promise<void> => {
      try {
        const nextPlan = await window.moonglass.userEnvironment.phaseCapabilityPlan(projectId, phase)
        const entries = await Promise.all(nextPlan.routes.flatMap((route) => {
          if (route.decision !== 'user-environment') return []
          const capability = route.capability as UserEnvironmentCapability
          return [Promise.resolve().then(async (): Promise<[string, CapabilityState]> => {
            try {
              const adapter = await window.moonglass.userEnvironment.adapter(projectId, capability, phase)
              const evidence = adapter?.manifest.phase === phase
                ? await window.moonglass.userEnvironment.projectEvidence(projectId, phase, capability)
                : undefined
              return [capability, { adapter, evidence }]
            } catch (reason) {
              return [capability, { adapter: null, error: reason instanceof Error ? reason.message : String(reason) }]
            }
          })]
        }))
        if (!active) return
        loadedAtRef.current = Date.now()
        setPlan(nextPlan)
        setStates(Object.fromEntries(entries))
        if (variant === 'info') {
          const needsDashboard = phase === 'RTL' || phase === 'QA' || phase === 'SYNTH'
          const [nextView, nextActivity, sessionActivity, nextDashboard, designJson, filelistRes, rtlReviewJson] = await Promise.all([
            phase === 'RTL'
              ? window.moonglass.posture.view(projectId).catch(() => null)
              : window.moonglass.posture.view(projectId),
            window.moonglass.activity.summary(projectId),
            window.moonglass.agent.getSessionActivity(),
            needsDashboard
              ? window.moonglass.project.dashboardSnapshot(projectId).catch(() => null)
              : Promise.resolve(null),
            phase === 'RTL'
              ? window.moonglass.fs.readJson(projectId, 'rtl/design.json').catch(() => null)
              : Promise.resolve(null),
            phase === 'RTL'
              ? window.moonglass.fs.readFile(projectId, 'rtl/filelist.f').catch(() => null)
              : Promise.resolve(null),
            phase === 'RTL'
              ? window.moonglass.fs.readJson(projectId, 'rtlqa/review/review-findings.json').catch(() => null)
              : Promise.resolve(null)
          ])
          if (!active) return
          setView(nextView)
          setActivity(nextActivity)
          setSession(sessionActivity[projectId])
          setDashboard(nextDashboard)
          if (phase === 'RTL') {
            const design = designJson && typeof designJson === 'object' ? designJson as Record<string, unknown> : null
            const stubRaw = design?.stubOverrides
            const stubOverrideCount = Array.isArray(stubRaw)
              ? stubRaw.length
              : stubRaw && typeof stubRaw === 'object'
                ? Object.keys(stubRaw as Record<string, unknown>).length
                : 0
            const filelistLines = (filelistRes?.content ?? '')
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter((line) => line.length > 0 && !line.startsWith('//') && !line.startsWith('#'))
            const review = rtlReviewJson && typeof rtlReviewJson === 'object' ? rtlReviewJson as Record<string, unknown> : null
            const rawFindings = Array.isArray(review?.findings) ? review.findings : []
            let pendingMajor = 0
            let pendingMinor = 0
            for (const entry of rawFindings) {
              if (!entry || typeof entry !== 'object') continue
              const record = entry as Record<string, unknown>
              const disposition = String(record['处置'] ?? record.disposition ?? record.status ?? 'pending').toLowerCase()
              if (disposition === 'fixed' || disposition === 'resolved' || disposition === 'waived') continue
              const severity = String(record['严重度'] ?? record.severity ?? 'minor').toLowerCase()
              if (severity === 'major' || severity === 'critical' || severity === 'high' || severity === 'error') pendingMajor += 1
              else pendingMinor += 1
            }
            const reviewRounds = Array.isArray(review?.rounds)
              ? review.rounds.length
              : Number(review?.reviewRound ?? 0) || (review ? 1 : 0)
            const rawTops: string[] = []
            if (typeof design?.topModule === 'string' && design.topModule.trim()) rawTops.push(design.topModule.trim())
            if (Array.isArray(design?.topModules)) {
              for (const item of design.topModules) {
                if (typeof item === 'string' && item.trim() && !rawTops.includes(item.trim())) rawTops.push(item.trim())
              }
            }
            const verificationTop = typeof design?.verificationTop === 'string' && design.verificationTop.trim()
              ? design.verificationTop.trim()
              : undefined
            setRtlSnapshot({
              hasDesignJson: Boolean(design),
              topModule: rawTops[0],
              topModules: rawTops,
              verificationTop,
              filelistCount: filelistLines.length,
              stubOverrideCount,
              reviewRounds,
              pendingMajor,
              pendingMinor
            })
          }
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : String(reason))
      }
    }
    setError('')
    void load()
    return () => { active = false }
  }, [projectId, phase, refreshKey, variant, expanded, requestVersion])

  if (error) return <p className="mt-2 rounded border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-700">{t('phaseBoard.environmentPlan.loadFailed', { message: error })}</p>
  if (variant === 'inline' && (!plan || plan.routes.length === 0)) return null

  const adapterLabel = (capability: string): MessageKey => {
    const state = states[capability]
    if (!state?.adapter || state.adapter.manifest.phase !== phase) return 'phaseBoard.environmentPlan.adapterNotCreated'
    if (state.adapter.approvalRequired) return 'phaseBoard.environmentPlan.adapterPending'
    if (state.evidence?.status === 'stale') return 'phaseBoard.environmentPlan.adapterStale'
    if (state.evidence?.status === 'failed') return 'phaseBoard.environmentPlan.adapterFailed'
    return 'phaseBoard.environmentPlan.adapterApproved'
  }

  const content = !plan || plan.routes.length === 0
    ? <p className="text-zinc-400">{t('common.loading')}</p>
    : (
    <>
      <h4 className="mb-2 font-medium text-zinc-700">{t('phaseBoard.environmentPlan.title', { phase })}</h4>
      {plan.adapterErrors && plan.adapterErrors.length > 0 && (
        <p className="mb-2 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-amber-700">
          {t('phaseBoard.environmentPlan.templateError', { message: plan.adapterErrors.map((item) => `${item.capability}: ${item.message}`).join('；') })}
        </p>
      )}
      <ul className="space-y-2">
        {plan.routes.map((route) => {
          const state = states[route.capability]
          const evidence = state?.evidence
          const normalized = evidence?.evidence
          return (
            <li key={route.capability} className="rounded border border-zinc-100 bg-white px-2 py-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <code className="font-semibold text-zinc-800">{route.phase}.{route.capability}</code>
                <span className="text-zinc-600">
                  {route.decision === 'user-environment'
                    ? t('phaseBoard.environmentPlan.sourceCustomer', { name: route.profileName ?? route.profileId ?? '' })
                    : t('phaseBoard.environmentPlan.sourceBuiltin', { tool: route.builtinTool })}
                </span>
                {route.decision === 'user-environment' && (
                  <span className={`rounded px-1.5 py-0.5 ${state?.adapter?.approved && !state.adapter.approvalRequired ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                    {t(adapterLabel(route.capability))}
                  </span>
                )}
                {evidence && (
                  <span className={evidence.status === 'fresh' ? 'text-emerald-700' : 'text-amber-700'}>
                    {t(`phaseBoard.environmentPlan.evidence.${evidence.status}` as MessageKey)}
                  </span>
                )}
              </div>
              {route.fallbackReason && <p className="mt-1 text-zinc-400">{t(`phaseBoard.environmentPlan.fallback.${route.fallbackReason}` as MessageKey)}</p>}
              {state?.error && <p className="mt-1 text-red-600">{state.error}</p>}
              {normalized && (
                <div className="mt-1 text-zinc-500">
                  <p>{t('phaseBoard.environmentPlan.normalized', {
                    fatal: normalized.verdict.fatalCount,
                    error: normalized.verdict.errorCount,
                    warning: normalized.verdict.warningCount
                  })}</p>
                  <p className="mt-0.5 whitespace-pre-wrap break-words">{normalized.verdict.summary}</p>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )

  if (variant === 'inline') {
    return <section className="mt-3 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs" data-phase-environment-plan={phase}>{content}</section>
  }

  const tooltipId = `phase-environment-plan-${phase.toLowerCase()}`
  return (
    <div
      className="group relative inline-flex"
      data-phase-environment-plan={phase}
      onMouseEnter={() => { setExpanded(true); setRequestVersion((version) => version + 1) }}
      onFocus={() => { setExpanded(true); setRequestVersion((version) => version + 1) }}
    >
      <button
        type="button"
        aria-label={t('phaseBoard.environmentPlan.title', { phase })}
        aria-describedby={tooltipId}
        className="flex h-6 w-6 items-center justify-center rounded-full border border-zinc-300 bg-white text-zinc-500 shadow-sm hover:border-blue-400 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-300"
      >
        <Info size={14} />
      </button>
      <div
        id={tooltipId}
        role="tooltip"
        className="invisible absolute left-0 top-full z-[120] mt-1 max-h-[80vh] w-[min(28rem,calc(100vw-2rem))] overflow-auto rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs opacity-0 shadow-xl transition-opacity group-hover:visible group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:visible group-focus-within:pointer-events-auto group-focus-within:opacity-100"
      >
        {(view || phase === 'RTL') && plan && plan.routes.length > 0
          ? <PostureDashboardInfo projectId={projectId} phase={phase} plan={plan} states={states} view={view} activity={activity} session={session} dashboard={dashboard} rtlSnapshot={rtlSnapshot} />
          : <p className="text-zinc-400">{t('common.loading')}</p>}
      </div>
    </div>
  )
}
