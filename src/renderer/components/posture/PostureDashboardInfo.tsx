import { Link } from '@tanstack/react-router'
import type { ProjectActivitySummary } from '@shared/activity'
import type { ProjectDashboardSnapshot } from '@shared/project-dashboard'
import type {
  GateCheckResult,
  Phase,
  PhaseCapabilityPlan,
  PostureView,
  ProjectCapabilityAdapterStatus,
  ProjectCapabilityEvidenceStatus,
  ProjectSessionActivity
} from '@shared/types'
import { gateCheckName, useTranslation } from '../../i18n'

export interface DashboardCapabilityState {
  adapter: ProjectCapabilityAdapterStatus | null
  evidence?: ProjectCapabilityEvidenceStatus
  error?: string
}

export interface RtlPhaseInfoSnapshot {
  hasDesignJson: boolean
  topModule?: string
  topModules?: string[]
  verificationTop?: string
  filelistCount: number
  stubOverrideCount: number
  reviewRounds: number
  pendingMajor: number
  pendingMinor: number
}

interface PostureDashboardInfoProps {
  projectId: string
  phase: Phase
  plan: PhaseCapabilityPlan
  states: Record<string, DashboardCapabilityState>
  view: PostureView | null
  activity: ProjectActivitySummary | null
  session: ProjectSessionActivity | undefined
  dashboard?: ProjectDashboardSnapshot | null
  rtlSnapshot?: RtlPhaseInfoSnapshot | null
}

type StatusTone = 'emerald' | 'blue' | 'amber' | 'red' | 'zinc'

interface MainlineRow {
  id: string
  label: string
  tone: StatusTone
  detail: string
}

interface AlertItem {
  id: string
  text: string
  severity: 'error' | 'warning'
}

function dotToneClass(tone: StatusTone): string {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-500'
    case 'blue':
      return 'bg-blue-500'
    case 'amber':
      return 'bg-amber-500'
    case 'red':
      return 'bg-red-500'
    default:
      return 'bg-zinc-300'
  }
}

function compactText(text: string, maxLength = 92): string {
  const firstLine = text.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? text.trim()
  if (firstLine.length <= maxLength) return firstLine
  return `${firstLine.slice(0, maxLength - 1)}…`
}

function formatPercent(value: number | null | undefined): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '--'
  return Number.isInteger(value) ? `${value}%` : `${value.toFixed(1)}%`
}

function hasTextValue(value: string | undefined): boolean {
  return Boolean(value && value.trim() && value.trim() !== '暂无' && value.trim() !== '未定义')
}

function displaySentinel(value: string, t: ReturnType<typeof useTranslation>['t']): string {
  if (value === '暂无') return t('projectDashboard.verification.unavailable')
  if (value === '未定义') return t('common.notDefined')
  if (value === '未记录') return t('common.notRecorded')
  return value
}

export function PostureDashboardInfo({
  projectId,
  phase,
  plan,
  states,
  view,
  activity,
  session,
  dashboard,
  rtlSnapshot
}: PostureDashboardInfoProps): React.JSX.Element {
  const { t } = useTranslation()
  const isRtl = phase === 'RTL'
  const isQa = phase === 'QA'
  const isSynth = phase === 'SYNTH'
  const isSpecializedPhase = isRtl || isQa || isSynth

  const allEvents = activity?.events ?? []
  const phaseEvents = isSpecializedPhase ? allEvents.filter((event) => event.phase === phase) : allEvents
  const runningEvent = [...phaseEvents].reverse().find((event) => event.status === 'running')
    ?? [...allEvents].reverse().find((event) => event.status === 'running')
  const latestResult = [...phaseEvents].reverse().find((event) =>
    event.status === 'passed' || event.status === 'failed' || (isSpecializedPhase && event.type === 'gate-check')
  ) ?? (isSpecializedPhase ? undefined : [...allEvents].reverse().find((event) => event.status === 'passed' || event.status === 'failed'))
  const pendingTitle = session?.pendingActions?.titles[0]
  const now = session?.running
    ? { tone: 'blue' as const, text: t('verificationPosture.dashboard.nowRunning', { action: runningEvent?.message ?? 'Agent' }) }
    : pendingTitle
      ? { tone: 'amber' as const, text: t('verificationPosture.dashboard.nowWaiting', { action: pendingTitle }) }
      : (isSpecializedPhase ? phaseEvents.length : allEvents.length)
        ? { tone: 'zinc' as const, text: t('verificationPosture.dashboard.nowIdle') }
        : { tone: 'zinc' as const, text: t('verificationPosture.dashboard.nowUnknown') }

  // 汇总客户环境适配器与证据的阻断/预警条目
  const collectEnvironmentAlerts = (): AlertItem[] => {
    const items: AlertItem[] = []
    for (const adapterError of plan.adapterErrors ?? []) {
      items.push({
        id: `adapter-error-${adapterError.capability}`,
        text: `${adapterError.capability}: ${compactText(adapterError.message)}`,
        severity: 'warning'
      })
    }
    for (const route of plan.routes) {
      if (route.decision !== 'user-environment') continue
      const state = states[route.capability]
      if (state?.error) {
        items.push({
          id: `env-error-${route.capability}`,
          text: `${route.capability}: ${compactText(state.error)}`,
          severity: 'error'
        })
      } else if (state?.adapter?.approvalRequired) {
        items.push({
          id: `env-pending-${route.capability}`,
          text: `${route.capability}: ${t('verificationPosture.dashboard.adapterPending')}`,
          severity: 'warning'
        })
      } else if (state?.evidence?.status === 'failed') {
        items.push({
          id: `env-failed-${route.capability}`,
          text: `${route.capability}: ${compactText(state.evidence.message || t('verificationPosture.dashboard.evidenceFailed'))}`,
          severity: 'error'
        })
      } else if (state?.evidence?.status === 'stale') {
        items.push({
          id: `env-stale-${route.capability}`,
          text: `${route.capability}: ${t('verificationPosture.dashboard.evidenceStale')}`,
          severity: 'warning'
        })
      }
    }
    return items
  }

  const renderEnvironmentSection = (): React.JSX.Element => (
    <section className="pt-2">
      <h4 className="mb-1 font-semibold text-zinc-700">{t('verificationPosture.dashboard.environment')}</h4>
      <ul className="space-y-1">
        {plan.routes.map((route) => {
          const state = states[route.capability]
          const normalized = state?.evidence?.evidence
          const status = state?.adapter?.approvalRequired
            ? t('verificationPosture.dashboard.adapterPending')
            : !state?.adapter
              ? t('verificationPosture.dashboard.adapterMissing')
              : state.evidence?.status === 'fresh'
                ? t('verificationPosture.dashboard.evidenceFresh')
                : state.evidence?.status === 'stale'
                  ? t('verificationPosture.dashboard.evidenceStale')
                  : state.evidence?.status === 'failed'
                    ? t('verificationPosture.dashboard.evidenceFailed')
                    : state.evidence?.status === 'missing'
                      ? t('verificationPosture.dashboard.evidenceMissing')
                      : t('verificationPosture.dashboard.adapterApproved')
          return (
            <li key={route.capability} className="space-y-0.5">
              <div className="flex items-start justify-between gap-3">
                <code>{route.capability}</code>
                <span className="text-right text-zinc-500">
                  {route.decision === 'user-environment'
                    ? `${route.profileName ?? route.profileId} · ${status}`
                    : t('verificationPosture.dashboard.defaultFallback')}
                </span>
              </div>
              {route.decision === 'user-environment' && normalized && (
                <p className="text-[11px] text-zinc-400">
                  {t('verificationPosture.dashboard.normalizedCounts', {
                    fatal: normalized.verdict.fatalCount,
                    error: normalized.verdict.errorCount,
                    warning: normalized.verdict.warningCount
                  })}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {isRtl ? (
          <>
            <Link to="/design-browser/$projectId" params={{ projectId }} className="inline-block text-blue-700 hover:underline">
              {t('verificationPosture.dashboard.openDesignBrowser')}
            </Link>
            <Link to="/project-dashboard/$projectId" params={{ projectId }} className="inline-block text-blue-700 hover:underline">
              {t('verificationPosture.dashboard.openDashboard')}
            </Link>
            <Link to="/board/$projectId" params={{ projectId }} className="inline-block text-blue-700 hover:underline">
              {t('verificationPosture.dashboard.openBoard')}
            </Link>
          </>
        ) : (
          <>
            {isSpecializedPhase && (
              <Link to="/project-dashboard/$projectId" params={{ projectId }} className="inline-block text-blue-700 hover:underline">
                {t('verificationPosture.dashboard.openDashboard')}
              </Link>
            )}
            <Link to="/verification-posture/$projectId" params={{ projectId }} className="inline-block text-blue-700 hover:underline">
              {t('verificationPosture.dashboard.openPosture')}
            </Link>
          </>
        )}
      </div>
    </section>
  )

  const renderHeaderSection = (): React.JSX.Element => (
    <section className="border-b border-zinc-200 pb-2">
      <div className="flex items-start gap-2">
        <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${now.tone === 'blue' ? 'bg-blue-500' : now.tone === 'amber' ? 'bg-amber-500' : 'bg-zinc-400'}`} />
        <div>
          <strong className="font-semibold text-zinc-800">{now.text}</strong>
          {latestResult && (
            <p className="mt-0.5 text-zinc-500">{t('verificationPosture.dashboard.latestResult', {
              message: latestResult.message,
              time: new Date(latestResult.at).toLocaleTimeString()
            })}</p>
          )}
        </div>
      </div>
    </section>
  )

  const renderAlertsSection = (items: AlertItem[], emptyText: string): React.JSX.Element => (
    <section className="border-b border-zinc-200 py-2">
      <h4 className="mb-1 font-semibold text-zinc-700">{t('verificationPosture.dashboard.alerts', { count: items.length })}</h4>
      {items.length === 0 ? (
        <p className="text-emerald-700">{emptyText}</p>
      ) : (
        <ul className="space-y-1">
          {items.map((alert) => (
            <li
              key={alert.id}
              className={`rounded px-2 py-1 ${alert.severity === 'error' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}
            >
              {alert.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  )

  // ==================== RTL 阶段专属悬浮卡片 ====================
  if (isRtl) {
    const overview = dashboard?.overview
    const rtlPhase = overview?.phases.find((item) => item.phase === 'RTL')
    const rtlGates = rtlPhase?.gates ?? []
    const gateById = new Map<string, GateCheckResult>(rtlGates.map((gate) => [gate.checkId, gate]))
    const allReports = overview?.reports ?? []
    const rtlFileCount = overview?.rtl.fileCount ?? 0
    const rtlModuleCount = overview?.rtl.modules.length ?? 0
    const rtlLineCount = overview?.rtl.lineCount ?? 0
    const hasDesignJson = rtlSnapshot?.hasDesignJson ?? false
    const topModule = rtlSnapshot?.topModule
    const filelistCount = rtlSnapshot?.filelistCount ?? 0
    const stubOverrideCount = rtlSnapshot?.stubOverrideCount ?? 0
    const reviewRounds = rtlSnapshot?.reviewRounds ?? 0
    const pendingMajor = rtlSnapshot?.pendingMajor ?? 0
    const pendingMinor = rtlSnapshot?.pendingMinor ?? 0
    const rtlChangeNotice = overview?.project.phases.RTL.changeNotice

    // 1. RTL 源码与清单开发情况
    const sourcesRow: { tone: StatusTone; detail: string } = rtlFileCount === 0
      ? { tone: 'zinc', detail: t('verificationPosture.dashboard.rtl.sourceEmpty') }
      : {
          tone: !hasDesignJson || filelistCount === 0 || stubOverrideCount > 0 ? 'amber' : 'emerald',
          detail: t('verificationPosture.dashboard.rtl.sourceMetrics', {
            files: rtlFileCount,
            modules: rtlModuleCount,
            lines: rtlLineCount.toLocaleString()
          })
        }

    // 2. 编译与端口一致性
    const compileGate = gateById.get('port-consistency') ?? gateById.get('user-environment-compile')
    const compileEvidence = states.compile?.evidence
    const compileRow: { tone: StatusTone; detail: string } = compileGate
      ? {
          tone: compileGate.passed ? 'emerald' : 'red',
          detail: t(`verificationPosture.dashboard.rtl.${compileGate.passed ? 'passed' : 'failed'}`)
        }
      : compileEvidence?.status === 'fresh' && compileEvidence.evidence?.passed
        ? { tone: 'emerald', detail: t('verificationPosture.dashboard.rtl.passed') }
        : compileEvidence?.status === 'failed'
          ? { tone: 'red', detail: t('verificationPosture.dashboard.rtl.failed') }
          : compileEvidence?.status === 'stale'
            ? { tone: 'amber', detail: t('verificationPosture.dashboard.evidenceStale') }
            : { tone: 'zinc', detail: t('verificationPosture.dashboard.rtl.pending') }

    // 3. Lint 静态检查
    const lintGate = gateById.get('verible-lint-zero-error') ?? gateById.get('user-environment-lint')
    const lintEvidence = states.lint?.evidence
    const hasLintReport = allReports.some((file) => file.startsWith('rtlqa/lint/') || /lint/i.test(file))
    const lintRow: { tone: StatusTone; detail: string } = lintGate
      ? {
          tone: lintGate.passed ? 'emerald' : 'red',
          detail: t(`verificationPosture.dashboard.rtl.${lintGate.passed ? 'passed' : 'failed'}`)
        }
      : lintEvidence?.status === 'fresh' && lintEvidence.evidence?.passed
        ? { tone: 'emerald', detail: t('verificationPosture.dashboard.rtl.passed') }
        : lintEvidence?.status === 'failed'
          ? { tone: 'red', detail: t('verificationPosture.dashboard.rtl.failed') }
          : lintEvidence?.status === 'stale'
            ? { tone: 'amber', detail: t('verificationPosture.dashboard.evidenceStale') }
            : hasLintReport
              ? { tone: 'amber', detail: t('verificationPosture.dashboard.rtl.readyToCheck') }
              : { tone: 'zinc', detail: t('verificationPosture.dashboard.rtl.pending') }

    // 4. 死逻辑 / CDC 静态预检
    const deadLogicEvidence = states['dead-logic']?.evidence
    const hasDeadLogicOrCdcReport = allReports.some((file) => file.startsWith('rtlqa/cdc/') || /dead[_-]?logic|cdc/i.test(file))
    const deadLogicRow: { tone: StatusTone; detail: string } = deadLogicEvidence?.status === 'fresh' && deadLogicEvidence.evidence?.passed
      ? { tone: 'emerald', detail: t('verificationPosture.dashboard.rtl.passed') }
      : deadLogicEvidence?.status === 'failed'
        ? { tone: 'red', detail: t('verificationPosture.dashboard.rtl.failed') }
        : hasDeadLogicOrCdcReport
          ? { tone: 'amber', detail: t('verificationPosture.dashboard.rtl.readyToCheck') }
          : { tone: 'zinc', detail: t('verificationPosture.dashboard.rtl.pending') }

    // 5. RTL 语义 Review
    const reviewGate = gateById.get('rtl-semantic-review')
    const reviewRow: { tone: StatusTone; detail: string } = reviewRounds > 0
      ? {
          tone: pendingMajor > 0 ? 'red' : pendingMinor > 0 ? 'amber' : 'emerald',
          detail: pendingMajor === 0 && pendingMinor === 0
            ? t('verificationPosture.dashboard.rtl.reviewClean', { rounds: reviewRounds })
            : t('verificationPosture.dashboard.rtl.reviewProgress', { rounds: reviewRounds, major: pendingMajor, minor: pendingMinor })
        }
      : reviewGate
        ? {
            tone: reviewGate.passed ? 'emerald' : reviewGate.severity === 'error' ? 'red' : 'amber',
            detail: t(`verificationPosture.dashboard.rtl.${reviewGate.passed ? 'passed' : 'failed'}`)
          }
        : { tone: 'zinc', detail: t('verificationPosture.dashboard.rtl.notStarted') }

    const rtlRows: MainlineRow[] = [
      { id: 'sources', label: t('verificationPosture.dashboard.rtl.sources'), ...sourcesRow },
      { id: 'compile', label: t('verificationPosture.dashboard.rtl.compileAndPort'), ...compileRow },
      { id: 'lint', label: t('verificationPosture.dashboard.rtl.lintCheck'), ...lintRow },
      { id: 'dead-logic', label: t('verificationPosture.dashboard.rtl.deadLogicAndCdc'), ...deadLogicRow },
      { id: 'review', label: t('verificationPosture.dashboard.rtl.semanticReview'), ...reviewRow }
    ]

    const rtlAlerts: AlertItem[] = []
    if (rtlChangeNotice?.status === 'pending') {
      rtlAlerts.push({
        id: 'rtl-change-pending',
        text: t('verificationPosture.dashboard.rtl.changePendingAlert', {
          source: rtlChangeNotice.sourcePhase,
          reason: compactText(rtlChangeNotice.reason, 64)
        }),
        severity: 'warning'
      })
    }
    for (const gate of rtlGates.filter((item) => !item.passed).slice(0, 3)) {
      rtlAlerts.push({
        id: `rtl-gate-${gate.checkId}`,
        text: `${gateCheckName(gate.checkId, gate.checkName)}: ${compactText(gate.message)}`,
        severity: gate.severity === 'warning' ? 'warning' : 'error'
      })
    }
    if (rtlFileCount > 0 && !hasDesignJson) {
      rtlAlerts.push({ id: 'rtl-design-json-missing', text: t('verificationPosture.dashboard.rtl.designJsonMissingAlert'), severity: 'warning' })
    } else if (rtlFileCount > 0 && filelistCount === 0) {
      rtlAlerts.push({ id: 'rtl-filelist-missing', text: t('verificationPosture.dashboard.rtl.filelistMissingAlert'), severity: 'warning' })
    }
    if (stubOverrideCount > 0) {
      rtlAlerts.push({
        id: 'rtl-stub-overrides',
        text: t('verificationPosture.dashboard.rtl.stubOverridesAlert', { count: stubOverrideCount }),
        severity: 'warning'
      })
    }
    if (pendingMajor > 0 && !rtlAlerts.some((item) => item.id === 'rtl-gate-rtl-semantic-review')) {
      rtlAlerts.push({
        id: 'rtl-review-major',
        text: t('verificationPosture.dashboard.rtl.majorReviewAlert', { count: pendingMajor }),
        severity: 'error'
      })
    }
    const mergedRtlAlerts = [...rtlAlerts, ...collectEnvironmentAlerts()].slice(0, 4)
    const topModules = rtlSnapshot?.topModules?.length
      ? rtlSnapshot.topModules
      : topModule
        ? [topModule]
        : []
    const verificationTop = rtlSnapshot?.verificationTop
    const hasDistinctDut = Boolean(verificationTop && (topModules.length > 1 || verificationTop !== topModules[0]))
    const metaText = hasDesignJson && topModules.length > 0
      ? hasDistinctDut && verificationTop
        ? t('verificationPosture.dashboard.rtl.topModuleSummaryWithDut', { top: topModules.join(', '), dut: verificationTop, listed: filelistCount })
        : t('verificationPosture.dashboard.rtl.topModuleSummary', { top: topModules.join(', '), listed: filelistCount })
      : t('verificationPosture.dashboard.rtl.topModuleMissing')

    return (
      <div className="w-[26rem] max-w-[calc(100vw-2rem)] text-xs" data-phase-info-panel="RTL">
        {renderHeaderSection()}

        <section className="border-b border-zinc-200 py-2">
          <h4 className="mb-1 font-semibold text-zinc-700">{t('verificationPosture.dashboard.rtl.mainline')}</h4>
          <ul className="space-y-1">
            {rtlRows.map((row) => (
              <li key={row.id} className="flex items-start justify-between gap-3">
                <span className="flex items-center gap-1.5 text-zinc-700">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotToneClass(row.tone)}`} />
                  {row.label}
                </span>
                <span className="text-right text-zinc-500">{row.detail}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-zinc-500">
            {rtlGates.length > 0
              ? t('verificationPosture.dashboard.rtl.summaryWithGates', {
                  passed: rtlGates.filter((gate) => gate.passed).length,
                  total: rtlGates.length,
                  meta: metaText
                })
              : t('verificationPosture.dashboard.rtl.summaryNoGates', { meta: metaText })}
          </p>
          {stubOverrideCount > 0 && (
            <p className="mt-0.5 text-amber-700">
              {t('verificationPosture.dashboard.rtl.stubWarning', { count: stubOverrideCount })}
            </p>
          )}
        </section>

        {renderAlertsSection(mergedRtlAlerts, t('verificationPosture.dashboard.rtl.noAlerts'))}
        {renderEnvironmentSection()}
      </div>
    )
  }

  // ==================== QA 阶段专属悬浮卡片 ====================
  if (isQa) {
    const overview = dashboard?.overview
    const qaPhase = overview?.phases.find((item) => item.phase === 'QA')
    const qaGates = qaPhase?.gates ?? []
    const gateById = new Map<string, GateCheckResult>(qaGates.map((gate) => [gate.checkId, gate]))
    const allFiles = Array.from(new Set([...(overview?.documents ?? []), ...(overview?.reports ?? [])]))
    const qaReportFiles = allFiles.filter((file) =>
      file.startsWith('docs/06_validation/')
      || file.startsWith('rtlqa/')
      || /(?:qa|lint|cdc|reset_review|code-review|dead_logic|spec-implementation-review)/i.test(file)
    )

    const evaluateGateGroup = (ids: string[], fallback?: { detected: boolean; detail?: string; tone?: StatusTone }): { tone: StatusTone; detail: string } => {
      const matched = ids.map((id) => gateById.get(id)).filter((gate): gate is GateCheckResult => Boolean(gate))
      if (matched.length > 0) {
        const passedCount = matched.filter((gate) => gate.passed).length
        const allPassed = passedCount === matched.length
        return {
          tone: allPassed ? 'emerald' : 'red',
          detail: `${t('verificationPosture.dashboard.qa.gateRatio', { passed: passedCount, total: matched.length })} · ${t(`verificationPosture.dashboard.qa.${allPassed ? 'passed' : 'failed'}`)}`
        }
      }
      if (fallback?.detected) {
        return {
          tone: fallback.tone ?? 'amber',
          detail: fallback.detail ?? t('verificationPosture.dashboard.qa.readyToCheck')
        }
      }
      return { tone: 'zinc', detail: t('verificationPosture.dashboard.qa.pending') }
    }

    const lintEvidence = states.lint?.evidence
    const staticFallback = lintEvidence?.status === 'fresh' && lintEvidence.evidence?.passed
      ? { detected: true, tone: 'emerald' as const, detail: t('verificationPosture.dashboard.qa.passed') }
      : lintEvidence?.status === 'failed'
        ? { detected: true, tone: 'red' as const, detail: t('verificationPosture.dashboard.qa.failed') }
        : qaReportFiles.some((file) => /(?:lint|cdc)/i.test(file))
          ? { detected: true, tone: 'amber' as const, detail: t('verificationPosture.dashboard.qa.readyToCheck') }
          : undefined
    const staticRow = evaluateGateGroup(
      ['verible-zero-error', 'yosys-synthesizable', 'cdc-passed', 'user-environment-lint'],
      staticFallback
    )

    const funcCov = view?.summary.coverage.func ?? overview?.verification.coverage.functional ?? null
    const lineCov = view?.summary.coverage.line ?? overview?.verification.coverage.line ?? null
    const branchCov = view?.summary.coverage.branch ?? overview?.verification.coverage.branch ?? null
    const hasCoverage = funcCov !== null || lineCov !== null || branchCov !== null
    const covGates = ['line-coverage-gte-90', 'branch-coverage-gte-85', 'func-coverage-gte-80']
      .map((id) => gateById.get(id))
      .filter((gate): gate is GateCheckResult => Boolean(gate))
    const covSummary = t('verificationPosture.dashboard.qa.coverageSummary', {
      func: formatPercent(funcCov),
      line: formatPercent(lineCov),
      branch: formatPercent(branchCov)
    })
    const coverageRow: { tone: StatusTone; detail: string } = covGates.length > 0
      ? {
          tone: covGates.every((gate) => gate.passed) ? 'emerald' : 'red',
          detail: hasCoverage
            ? covSummary
            : t('verificationPosture.dashboard.qa.gateRatio', { passed: covGates.filter((gate) => gate.passed).length, total: covGates.length })
        }
      : hasCoverage
        ? {
            tone: (funcCov === null || funcCov >= 80) && (lineCov === null || lineCov >= 90) && (branchCov === null || branchCov >= 85) ? 'emerald' : 'amber',
            detail: covSummary
          }
        : { tone: 'zinc', detail: t('verificationPosture.dashboard.qa.pending') }

    const semanticRow = evaluateGateGroup(
      ['qa-spec-implementation-reviewed', 'qa-verification-completeness'],
      { detected: qaReportFiles.some((file) => /spec-implementation-review/i.test(file)) }
    )

    const reviewReportMatches = qaReportFiles.filter((file) =>
      /(?:code-review|reset_review|dead_logic|docs\/06_validation\/)/i.test(file)
    )
    const codeReviewRow = evaluateGateGroup(
      ['qa-code-review-done', 'qa-reset-review-documented', 'qa-dead-logic-adjudicated'],
      reviewReportMatches.length > 0
        ? { detected: true, detail: t('verificationPosture.dashboard.qa.reportCount', { count: reviewReportMatches.length }) }
        : undefined
    )

    const qaRows: MainlineRow[] = [
      { id: 'static', label: t('verificationPosture.dashboard.qa.staticChecks'), ...staticRow },
      { id: 'coverage', label: t('verificationPosture.dashboard.qa.coverageCheck'), ...coverageRow },
      { id: 'semantic', label: t('verificationPosture.dashboard.qa.semanticAudit'), ...semanticRow },
      { id: 'review', label: t('verificationPosture.dashboard.qa.codeAndResetReview'), ...codeReviewRow }
    ]

    const failedQaAlerts: AlertItem[] = qaGates
      .filter((gate) => !gate.passed)
      .slice(0, 3)
      .map((gate) => ({
        id: `qa-gate-${gate.checkId}`,
        text: `${gateCheckName(gate.checkId, gate.checkName)}: ${compactText(gate.message)}`,
        severity: gate.severity === 'warning' ? 'warning' : 'error'
      }))
    const qaAlerts = [...failedQaAlerts, ...collectEnvironmentAlerts()].slice(0, 4)

    return (
      <div className="w-[26rem] max-w-[calc(100vw-2rem)] text-xs" data-phase-info-panel="QA">
        {renderHeaderSection()}

        <section className="border-b border-zinc-200 py-2">
          <h4 className="mb-1 font-semibold text-zinc-700">{t('verificationPosture.dashboard.qa.mainline')}</h4>
          <ul className="space-y-1">
            {qaRows.map((row) => (
              <li key={row.id} className="flex items-start justify-between gap-3">
                <span className="flex items-center gap-1.5 text-zinc-700">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotToneClass(row.tone)}`} />
                  {row.label}
                </span>
                <span className="text-right text-zinc-500">{row.detail}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-zinc-500">
            {qaGates.length > 0
              ? t('verificationPosture.dashboard.qa.summaryWithGates', {
                  passed: qaGates.filter((gate) => gate.passed).length,
                  total: qaGates.length,
                  reports: qaReportFiles.length
                })
              : t('verificationPosture.dashboard.qa.summaryNoGates', { reports: qaReportFiles.length })}
          </p>
        </section>

        {renderAlertsSection(qaAlerts, t('verificationPosture.dashboard.qa.noAlerts'))}
        {renderEnvironmentSection()}
      </div>
    )
  }

  // ==================== SYNTH 阶段专属悬浮卡片 ====================
  if (isSynth) {
    const overview = dashboard?.overview
    const synthPhase = overview?.phases.find((item) => item.phase === 'SYNTH')
    const synthGates = synthPhase?.gates ?? []
    const gateById = new Map<string, GateCheckResult>(synthGates.map((gate) => [gate.checkId, gate]))
    const synthCompleted = synthPhase?.status === 'completed'

    const synthRoute = plan.routes.find((route) => route.capability === 'synthesize')
    const synthState = states.synthesize
    const synthEvidence = synthState?.evidence
    const synthNormalized = synthEvidence?.evidence

    const allFiles = Array.from(new Set([...(overview?.documents ?? []), ...(overview?.reports ?? [])]))
    const hasAnalysisReport = allFiles.some((file) =>
      file === 'docs/05_implementation/synthesis_report.md' || file.endsWith('/synthesis_report.md')
    )
    const hasLegacySynthReport = hasTextValue(overview?.synthesis.report)

    const synthRunGate = gateById.get('user-environment-synthesize')
    const synthRunRow: { tone: StatusTone; detail: string } = synthRunGate
      ? {
          tone: synthRunGate.passed ? 'emerald' : 'red',
          detail: t(`verificationPosture.dashboard.synth.${synthRunGate.passed ? 'passed' : 'failed'}`)
        }
      : synthRoute?.decision === 'user-environment'
        ? synthEvidence?.status === 'fresh' && synthNormalized?.passed
          ? { tone: 'emerald', detail: t('verificationPosture.dashboard.synth.passed') }
          : synthEvidence?.status === 'failed'
            ? { tone: 'red', detail: t('verificationPosture.dashboard.synth.failed') }
            : synthEvidence?.status === 'stale'
              ? { tone: 'amber', detail: t('verificationPosture.dashboard.evidenceStale') }
              : synthState?.adapter?.approvalRequired
                ? { tone: 'amber', detail: t('verificationPosture.dashboard.adapterPending') }
                : { tone: 'zinc', detail: t('verificationPosture.dashboard.synth.pending') }
        : hasLegacySynthReport || hasAnalysisReport || synthCompleted
          ? { tone: 'emerald', detail: t('verificationPosture.dashboard.synth.passed') }
          : { tone: 'zinc', detail: t('verificationPosture.dashboard.synth.pending') }

    const reportGate = gateById.get('synth-analysis-report')
    const analysisReportRow: { tone: StatusTone; detail: string } = reportGate
      ? {
          tone: reportGate.passed ? 'emerald' : 'red',
          detail: t(`verificationPosture.dashboard.synth.${reportGate.passed ? 'passed' : 'failed'}`)
        }
      : hasAnalysisReport
        ? {
            tone: synthCompleted ? 'emerald' : 'amber',
            detail: t(`verificationPosture.dashboard.synth.${synthCompleted ? 'passed' : 'generated'}`)
          }
        : { tone: 'zinc', detail: t('verificationPosture.dashboard.synth.missing') }

    const ppaClauses = view?.traceRows.filter((row) => row.acceptancePhase === 'SYNTH') ?? []
    const ppaTotal = Math.max(ppaClauses.length, view?.summary.spec.deferredToSynth ?? 0)
    const ppaClosed = ppaClauses.filter((row) => row.status === 'PASSED' || row.status === 'WAIVED').length
    const ppaOpen = Math.max(0, ppaTotal - ppaClosed)
    const ppaGate = gateById.get('synth-ppa-clauses')
    const ppaRow: { tone: StatusTone; detail: string } = ppaTotal === 0
      ? {
          tone: ppaGate && !ppaGate.passed ? 'red' : 'emerald',
          detail: ppaGate && !ppaGate.passed
            ? t('verificationPosture.dashboard.synth.failed')
            : t('verificationPosture.dashboard.synth.noPpa')
        }
      : {
          tone: ppaGate ? (ppaGate.passed ? 'emerald' : 'red') : (ppaOpen === 0 ? 'emerald' : 'amber'),
          detail: t('verificationPosture.dashboard.synth.ppaProgress', {
            closed: ppaGate?.passed ? ppaTotal : ppaClosed,
            total: ppaTotal
          })
        }

    const specTargetRow: { tone: StatusTone; detail: string } = {
      tone: synthCompleted ? 'emerald' : 'blue',
      detail: t(`verificationPosture.dashboard.synth.${synthCompleted ? 'completed' : 'active'}`)
    }

    const synthRows: MainlineRow[] = [
      { id: 'run', label: t('verificationPosture.dashboard.synth.synthesisRun'), ...synthRunRow },
      { id: 'report', label: t('verificationPosture.dashboard.synth.analysisReport'), ...analysisReportRow },
      { id: 'ppa', label: t('verificationPosture.dashboard.synth.ppaClosure'), ...ppaRow },
      { id: 'targets', label: t('verificationPosture.dashboard.synth.specTargets'), ...specTargetRow }
    ]

    const synthAlerts: AlertItem[] = []
    for (const gate of synthGates.filter((item) => !item.passed).slice(0, 3)) {
      synthAlerts.push({
        id: `synth-gate-${gate.checkId}`,
        text: `${gateCheckName(gate.checkId, gate.checkName)}: ${compactText(gate.message)}`,
        severity: gate.severity === 'warning' ? 'warning' : 'error'
      })
    }
    if (!reportGate && !hasAnalysisReport && !synthCompleted) {
      synthAlerts.push({
        id: 'synth-report-missing',
        text: t('verificationPosture.dashboard.synth.reportMissingAlert'),
        severity: 'warning'
      })
    }
    if (!ppaGate && ppaOpen > 0 && !synthCompleted) {
      synthAlerts.push({
        id: 'synth-ppa-open',
        text: t('verificationPosture.dashboard.synth.ppaOpenAlert', { count: ppaOpen }),
        severity: 'warning'
      })
    }
    const mergedSynthAlerts = [...synthAlerts, ...collectEnvironmentAlerts()].slice(0, 4)

    const hasMetrics = Boolean(
      overview?.synthesis && (
        hasTextValue(overview.synthesis.cells)
        || hasTextValue(overview.synthesis.area)
        || hasTextValue(overview.synthesis.slack)
      )
    )

    return (
      <div className="w-[26rem] max-w-[calc(100vw-2rem)] text-xs" data-phase-info-panel="SYNTH">
        {renderHeaderSection()}

        <section className="border-b border-zinc-200 py-2">
          <h4 className="mb-1 font-semibold text-zinc-700">{t('verificationPosture.dashboard.synth.mainline')}</h4>
          <ul className="space-y-1">
            {synthRows.map((row) => (
              <li key={row.id} className="flex items-start justify-between gap-3">
                <span className="flex items-center gap-1.5 text-zinc-700">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotToneClass(row.tone)}`} />
                  {row.label}
                </span>
                <span className="text-right text-zinc-500">{row.detail}</span>
              </li>
            ))}
          </ul>
          {overview?.specifications && (
            <p className="mt-1.5 text-zinc-500">
              {t('verificationPosture.dashboard.synth.specSummary', {
                process: displaySentinel(overview.specifications.process, t),
                frequency: displaySentinel(overview.specifications.frequency, t),
                area: displaySentinel(overview.specifications.area, t)
              })}
            </p>
          )}
          {hasMetrics && overview?.synthesis && (
            <p className="mt-0.5 text-zinc-500">
              {t('verificationPosture.dashboard.synth.metricsSummary', {
                cells: displaySentinel(overview.synthesis.cells, t),
                area: displaySentinel(overview.synthesis.area, t),
                slack: displaySentinel(overview.synthesis.slack, t)
              })}
            </p>
          )}
          {synthNormalized && (
            <p className="mt-0.5 text-zinc-500">
              {t('verificationPosture.dashboard.synth.customerRunSummary', {
                runId: synthNormalized.runId,
                warning: synthNormalized.verdict.warningCount,
                artifacts: synthNormalized.hardFacts.artifacts.length
              })}
            </p>
          )}
          {synthGates.length > 0 && (
            <p className="mt-0.5 text-zinc-500">
              {t('verificationPosture.dashboard.synth.gateSummary', {
                passed: synthGates.filter((gate) => gate.passed).length,
                total: synthGates.length
              })}
            </p>
          )}
        </section>

        {renderAlertsSection(mergedSynthAlerts, t('verificationPosture.dashboard.synth.noAlerts'))}
        {renderEnvironmentSection()}
      </div>
    )
  }

  // ==================== 默认（VERIF）验证态势悬浮卡片 ====================
  if (!view) {
    return (
      <div className="w-[26rem] max-w-[calc(100vw-2rem)] text-xs" data-phase-info-panel={phase}>
        {renderHeaderSection()}
        {renderEnvironmentSection()}
      </div>
    )
  }
  const waves = [
    { id: 'basic', key: 'w1' as const },
    { id: 'corner', key: 'w2' as const },
    { id: 'signoff', key: 'w3' as const }
  ]
  const alerts: AlertItem[] = [...view.blockers.slice(0, 2), ...view.warnings.slice(0, 1)].map((alert) => ({
    id: alert.id,
    text: alert.title,
    severity: 'error'
  }))

  return (
    <div className="w-[26rem] max-w-[calc(100vw-2rem)] text-xs" data-phase-info-panel={phase}>
      {renderHeaderSection()}

      <section className="border-b border-zinc-200 py-2">
        <h4 className="mb-1 font-semibold text-zinc-700">{t('verificationPosture.dashboard.mainline')}</h4>
        <ul className="space-y-1">
          {waves.map((wave) => {
            const progress = view.summary.execution.byWave[wave.id] ?? { closed: 0, total: 0 }
            const done = progress.total > 0 && progress.closed >= progress.total
            const running = progress.closed > 0 && !done
            return (
              <li key={wave.id} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5">
                  <span className={`h-1.5 w-1.5 rounded-full ${done ? 'bg-emerald-500' : running ? 'bg-blue-500' : 'bg-zinc-300'}`} />
                  {t(`verificationPosture.dashboard.${wave.key}`)}
                </span>
                <span className="text-zinc-500">{progress.closed}/{progress.total} · {t(`verificationPosture.dashboard.${done ? 'done' : running ? 'running' : 'pending'}`)}</span>
              </li>
            )
          })}
        </ul>
        <p className="mt-1.5 text-zinc-500">{t('verificationPosture.dashboard.specSummary', {
          covered: view.summary.spec.covered,
          total: view.summary.spec.total,
          deferred: view.summary.spec.deferredToSynth,
          passed: view.summary.quality.regression.passed,
          regressionTotal: view.summary.quality.regression.total
        })}</p>
      </section>

      {renderAlertsSection(alerts, t('verificationPosture.dashboard.noAlerts'))}
      {renderEnvironmentSection()}
    </div>
  )
}
