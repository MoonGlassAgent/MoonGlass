/**
 * 验证态势页 2.0 —— 右侧审计抽屉（AuditDrawer）
 *
 * 承载原版全部机器签核底层明细、不挤占主视野：
 * 1. 原始机器签核阻断（criticalOpen + blocking holes + unapproved residual risks + view.blockers）
 * 2. Verification Space 原始 6 维快照 + 审计指纹（rtlHash / semanticFingerprint / evidenceManifestHash 等）
 * 3. 历史九项总览指标（grid-cols-3 sm:grid-cols-9）
 * 4. 模块验证策略表（TOP_SIGNOFF / COVERED_BY_TOP / UT_EXCEPTION）
 * 5. 模块风险分布柱状图 & 5×5 风险热力图（复杂度 × 交互度）
 * 6. Verification Intent 前 15 条明细
 * 7. 原始 Spec Gap & Coverage Hole 双栏表 + Formal 属性清单 + 契约变更影响 / 变体重放 / 证据文件清单
 */

import { useEffect, useMemo } from 'react'
import { FileSearch, X } from 'lucide-react'
import type { PostureView } from '@shared/types'
import type { GuidanceRisk } from '@shared/verification-guidance'
import { CLOSED_VERIFICATION_STATUSES } from '@shared/verification-guidance'
import { useTranslation } from '../../i18n'
import type { PostureStateSnapshot } from './types'

export interface AuditDrawerProps {
  open: boolean
  state: PostureStateSnapshot | null
  view: PostureView | null
  risks: GuidanceRisk[]
  onClose: () => void
  onOpenEvidence: (title: string, evidence: string[]) => void
}

export function AuditDrawer({
  open,
  state,
  view,
  risks,
  onClose,
  onOpenEvidence
}: AuditDrawerProps): React.JSX.Element | null {
  const { t } = useTranslation()

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  // 聚合原始机器签核阻断
  const rawBlockers = useMemo(() => {
    const rows: Array<{ id: string; kind: string; title: string; detail: string; evidence: string[] }> = []
    const seen = new Set<string>()
    for (const blocker of view?.blockers ?? []) {
      seen.add(blocker.id)
      rows.push({
        id: blocker.id,
        kind: blocker.kind,
        title: blocker.title,
        detail: blocker.technicalDetail || blocker.detail,
        evidence: blocker.evidence
      })
    }
    for (const id of state?.criticalOpen ?? []) {
      if (seen.has(id)) continue
      seen.add(id)
      rows.push({ id, kind: 'critical-open', title: id, detail: id, evidence: [] })
    }
    for (const hole of state?.coverageHoles ?? []) {
      if (!hole.blocking) continue
      const key = `hole-${hole.scenarioId}-${hole.classification}`
      if (seen.has(key)) continue
      seen.add(key)
      rows.push({
        id: key,
        kind: hole.classification,
        title: hole.scenarioTitle || hole.scenarioId,
        detail: hole.reason,
        evidence: hole.closureEvidence ?? []
      })
    }
    for (const rr of state?.residualRiskRegister ?? []) {
      if (!rr.approvalRequired || rr.approved || seen.has(rr.id)) continue
      seen.add(rr.id)
      rows.push({
        id: rr.id,
        kind: 'residual-risk',
        title: rr.title,
        detail: rr.reason || rr.title,
        evidence: rr.evidence ?? []
      })
    }
    return rows
  }, [state, view])

  // 模块风险分布（按 object 聚合最高分与数量）
  const moduleRiskBars = useMemo(() => {
    const byMod = new Map<string, { module: string; count: number; maxScore: number }>()
    for (const risk of risks) {
      const mod = (risk.object || 'top').split('.')[0] || 'top'
      const cur = byMod.get(mod) ?? { module: mod, count: 0, maxScore: 0 }
      cur.count += 1
      cur.maxScore = Math.max(cur.maxScore, risk.riskScore)
      byMod.set(mod, cur)
    }
    return [...byMod.values()].sort((a, b) => b.maxScore - a.maxScore || b.count - a.count).slice(0, 10)
  }, [risks])

  // 5×5 风险热力图矩阵（行：复杂度 5→1，列：交互度 1→5）
  const heatmap = useMemo(() => {
    const grid = Array.from({ length: 5 }, () => Array<number>(5).fill(0))
    for (const risk of risks) {
      // 复杂度按 riskScore(0..100) 分 5 档；交互度按 features.length 分 5 档
      const scoreNorm = risk.riskScore <= 1 ? risk.riskScore * 100 : risk.riskScore
      const compIdx = Math.min(4, Math.max(0, Math.floor(scoreNorm / 20)))
      const interIdx = Math.min(4, Math.max(0, (risk.features?.length ?? 1) - 1))
      grid[4 - compIdx]![interIdx]! += 1
    }
    const maxCell = Math.max(1, ...grid.flat())
    return { grid, maxCell }
  }, [risks])

  if (!open) return null

  const intents = state?.verificationIntents ?? []
  const closedIntents = intents.filter((i) => CLOSED_VERIFICATION_STATUSES.has(i.status)).length
  const space = state?.verificationSpace
  const audit = view?.audit
  const rawGaps = state?.specGaps ?? []
  const rawHoles = state?.coverageHoles ?? []
  const moduleStrategies = state?.moduleVerificationStrategy?.modules ?? []
  const formalResults = view?.quality.formalResults ?? []

  const legacyMetrics: Array<{ key: 'scenarios' | 'intents' | 'closedIntents' | 'criticalOpen' | 'regressions' | 'formal' | 'specGaps' | 'holes' | 'residualRisks'; value: number }> = [
    { key: 'scenarios', value: state?.scenarioCount ?? state?.scenarios?.length ?? 0 },
    { key: 'intents', value: intents.length },
    { key: 'closedIntents', value: closedIntents },
    { key: 'criticalOpen', value: state?.criticalOpen?.length ?? 0 },
    { key: 'regressions', value: state?.regressions?.length ?? view?.summary.quality.regression.total ?? 0 },
    { key: 'formal', value: formalResults.length || (state?.formalResults?.length ?? 0) },
    { key: 'specGaps', value: rawGaps.length || (view?.specGapActive.length ?? 0) },
    { key: 'holes', value: rawHoles.length || (view?.quality.coverageHoles.length ?? 0) },
    { key: 'residualRisks', value: state?.residualRiskRegister?.length ?? 0 }
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={t('verification.posture.audit.title')}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <aside className="flex h-full w-full max-w-5xl flex-col border-l border-line bg-surface shadow-2xl">
        {/* 抽屉顶栏 */}
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-fg">
              <FileSearch size={17} className="text-accent" />
              <span>{t('verification.posture.audit.title')}</span>
            </h2>
            <p className="mt-1 text-xs text-muted">{t('verification.posture.audit.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('verification.posture.audit.close')}
            className="rounded-md p-1.5 text-muted hover:bg-surface-muted hover:text-fg"
          >
            <X size={18} />
          </button>
        </header>

        {/* 抽屉正文 */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {/* 1. 原始机器签核阻断 */}
          <section className="rounded-xl border border-line bg-surface-muted/30 p-4">
            <h3 className="text-sm font-semibold text-fg">
              {t('verification.posture.audit.rawBlockersTitle', { count: rawBlockers.length })}
            </h3>
            {rawBlockers.length === 0 ? (
              <p className="mt-2 text-muted">{t('verification.posture.audit.rawBlockersEmpty')}</p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {rawBlockers.map((item) => (
                  <li key={item.id} className="rounded-lg border border-red-200 bg-surface p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-700">
                          {item.kind}
                        </span>
                        <strong className="ml-2 text-fg">{item.title}</strong>
                      </div>
                      {item.evidence.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenEvidence(item.title, item.evidence)}
                          className="text-accent hover:underline"
                        >
                          {t('verificationPosture.openEvidence')}
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-muted">{item.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 2. Verification Space 6 维原始快照 + 审计指纹 */}
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-line bg-surface-muted/30 p-4">
              <h3 className="text-sm font-semibold text-fg">{t('verification.posture.audit.spaceTitle')}</h3>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {([
                  ['candidate', space?.candidateCount ?? 0],
                  ['positive', space?.positiveCount ?? 0],
                  ['negative', space?.negativeCount ?? 0],
                  ['covered', space?.coveredCount ?? 0],
                  ['uncovered', space?.uncoveredCount ?? 0],
                  ['unobserved', space?.unobservedCount ?? 0]
                ] as const).map(([dim, val]) => (
                  <div key={dim} className="rounded-lg border border-line bg-surface px-2.5 py-2 text-center">
                    <strong className="block text-base font-bold text-fg">{val}</strong>
                    <span className="text-[11px] text-muted">{t(`verification.posture.audit.spaceDims.${dim}`)}</span>
                  </div>
                ))}
              </div>
            </div>

            {audit && (
              <div className="rounded-xl border border-line bg-surface-muted/30 p-4">
                <h3 className="text-sm font-semibold text-fg">{t('verificationPosture.audit.fingerprints')}</h3>
                <dl className="mt-2.5 space-y-1.5 break-all font-mono text-[11px]">
                  <div>
                    <dt className="inline text-muted">{t('verificationPosture.audit.rtlHash')}: </dt>
                    <dd className="inline text-fg">{audit.rtlHash}</dd>
                  </div>
                  <div>
                    <dt className="inline text-muted">{t('verificationPosture.audit.semanticFingerprint')}: </dt>
                    <dd className="inline text-fg">{audit.semanticFingerprint}</dd>
                  </div>
                  <div>
                    <dt className="inline text-muted">{t('verificationPosture.audit.evidenceManifestHash')}: </dt>
                    <dd className="inline text-fg">{audit.evidenceManifestHash}</dd>
                  </div>
                  {audit.contractSourceHash && (
                    <div>
                      <dt className="inline text-muted">{t('verificationPosture.audit.contractSourceHash')}: </dt>
                      <dd className="inline text-fg">{audit.contractSourceHash}</dd>
                    </div>
                  )}
                  {audit.traceGraphHash && (
                    <div>
                      <dt className="inline text-muted">{t('verificationPosture.audit.traceGraphHash')}: </dt>
                      <dd className="inline text-fg">{audit.traceGraphHash}</dd>
                    </div>
                  )}
                </dl>
                <p className="mt-2 text-[11px] text-muted">
                  {t('verificationPosture.audit.exploration', {
                    status: audit.explorationHistory.saturation.status,
                    count: audit.explorationHistory.saturation.completedRounds
                  })}
                </p>
              </div>
            )}
          </section>

          {/* 3. 历史 9 项总览指标条 */}
          <section className="rounded-xl border border-line bg-surface-muted/30 p-4">
            <h3 className="mb-3 text-sm font-semibold text-fg">{t('verification.posture.audit.legacyMetricsTitle')}</h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-9">
              {legacyMetrics.map((m) => (
                <div key={m.key} className="rounded-lg border border-line bg-surface px-2 py-2 text-center">
                  <strong className="block text-base font-bold text-fg">{m.value}</strong>
                  <span className="text-[10px] text-muted">{t(`verification.posture.audit.metrics.${m.key}`)}</span>
                </div>
              ))}
            </div>
          </section>

          {/* 4. 模块验证策略表 */}
          {moduleStrategies.length > 0 && (
            <section className="rounded-xl border border-line bg-surface-muted/30 p-4">
              <h3 className="mb-2.5 text-sm font-semibold text-fg">
                {t('verification.posture.audit.moduleStrategyTitle', { count: moduleStrategies.length })}
              </h3>
              <div className="overflow-x-auto rounded-lg border border-line bg-surface">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead className="border-b border-line bg-surface-muted/60 text-muted">
                    <tr>
                      <th className="px-3 py-2 font-medium">{t('verification.posture.audit.moduleCol')}</th>
                      <th className="px-3 py-2 font-medium">{t('verification.posture.audit.tierCol')}</th>
                      <th className="px-3 py-2 font-medium">{t('verification.posture.audit.standaloneCol')}</th>
                      <th className="px-3 py-2 font-medium">{t('verification.posture.audit.checksCol')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {moduleStrategies.map((mod) => (
                      <tr key={mod.module} className="border-t border-line">
                        <td className="px-3 py-2 font-mono font-medium text-fg">{mod.module}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-fg-secondary">{mod.level}</td>
                        <td className="px-3 py-2">{mod.standaloneTestbench ? 'YES' : 'NO'}</td>
                        <td className="px-3 py-2 text-muted">{mod.requiredChecks.join(', ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 5. 模块风险分布柱状图 & 5×5 风险热力图 */}
          {risks.length > 0 && (
            <section className="rounded-xl border border-line bg-surface-muted/30 p-4">
              <h3 className="mb-3 text-sm font-semibold text-fg">{t('verification.posture.audit.riskDistributionTitle')}</h3>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-2 rounded-lg border border-line bg-surface p-3">
                  {moduleRiskBars.map((item) => {
                    const pct = Math.min(100, item.maxScore <= 1 ? Math.round(item.maxScore * 100) : Math.round(item.maxScore))
                    return (
                      <div key={item.module}>
                        <div className="flex justify-between text-[11px]">
                          <span className="truncate font-mono text-fg">{item.module}</span>
                          <span className="text-muted">{item.count} · {pct}</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded bg-surface-muted">
                          <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="rounded-lg border border-line bg-surface p-3">
                  <p className="mb-2 text-[11px] font-medium text-muted">{t('verification.posture.audit.riskHeatmapTitle')}</p>
                  <div className="grid grid-cols-5 gap-1">
                    {heatmap.grid.map((row, rIdx) => row.map((count, cIdx) => {
                      const intensity = count / heatmap.maxCell
                      const bg = count === 0
                        ? 'bg-surface-muted/50 text-muted'
                        : intensity > 0.66
                          ? 'bg-red-500 text-white'
                          : intensity > 0.33
                            ? 'bg-amber-400 text-zinc-900'
                            : 'bg-amber-100 text-amber-900'
                      return (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className={`flex h-9 items-center justify-center rounded font-mono text-xs font-semibold ${bg}`}
                          title={`C${5 - rIdx} × I${cIdx + 1}: ${count}`}
                        >
                          {count}
                        </div>
                      )
                    }))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 6. Verification Intent 前 15 条明细 */}
          {intents.length > 0 && (
            <section className="rounded-xl border border-line bg-surface-muted/30 p-4">
              <h3 className="mb-2.5 text-sm font-semibold text-fg">
                {t('verification.posture.audit.intentsTitle', { total: intents.length })}
              </h3>
              <ul className="space-y-1.5">
                {intents.slice(0, 15).map((intent) => (
                  <li key={intent.id} className="rounded-lg border border-line bg-surface px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-fg">
                        {intent.id} · {intent.scenarioId}
                      </span>
                      <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-secondary">
                        {intent.status} · P{intent.priority}
                      </span>
                    </div>
                    <p className="mt-1 text-fg-secondary">{intent.objective}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 7. 原始 Spec Gap & Coverage Hole 双栏表 + Formal 属性表 + 契约影响与证据文件 */}
          <section className="rounded-xl border border-line bg-surface-muted/30 p-4">
            <h3 className="mb-3 text-sm font-semibold text-fg">{t('verification.posture.audit.rawGapsHolesTitle')}</h3>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-line bg-surface p-3">
                <h4 className="mb-2 text-xs font-semibold text-fg-secondary">
                  {t('verification.posture.audit.rawGapsCol', { count: rawGaps.length })}
                </h4>
                <ul className="max-h-60 space-y-1.5 overflow-y-auto">
                  {rawGaps.slice(0, 30).map((gap) => (
                    <li key={gap.id} className="rounded border border-line bg-surface-muted/30 p-2">
                      <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-muted">
                        <span>{gap.id}</span>
                        <span>{gap.confidence}</span>
                      </div>
                      <p className="mt-0.5 text-fg">{gap.title}</p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-line bg-surface p-3">
                <h4 className="mb-2 text-xs font-semibold text-fg-secondary">
                  {t('verification.posture.audit.rawHolesCol', { count: rawHoles.length })}
                </h4>
                <ul className="max-h-60 space-y-1.5 overflow-y-auto">
                  {rawHoles.slice(0, 30).map((hole, idx) => (
                    <li key={`${hole.scenarioId}-${hole.classification}-${idx}`} className="rounded border border-line bg-surface-muted/30 p-2">
                      <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                        <span className="text-fg">{hole.scenarioId}</span>
                        <span className={hole.blocking ? 'font-semibold text-red-700' : 'text-muted'}>
                          {hole.classification}
                        </span>
                      </div>
                      <p className="mt-0.5 text-fg-secondary">{hole.reason}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* Formal 属性清单（完整保留原 QualityTab 能力） */}
          <section className="rounded-xl border border-line bg-surface-muted/30 p-4">
            <h3 className="mb-2 text-sm font-semibold text-fg">{t('verificationPosture.quality.formalProperties')}</h3>
            {formalResults.length === 0 ? (
              <p className="text-muted">{t('verificationPosture.quality.formalEmptyTitle')}</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-line bg-surface">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="border-b border-line bg-surface-muted/60 text-muted">
                    <tr>
                      <th className="px-3 py-2 font-medium">{t('verificationPosture.quality.property')}</th>
                      <th className="px-3 py-2 font-medium">{t('verificationPosture.quality.outcome')}</th>
                      <th className="px-3 py-2 font-medium">{t('verificationPosture.quality.mode')}</th>
                      <th className="px-3 py-2 font-medium">{t('verificationPosture.evidence')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {formalResults.map((result) => (
                      <tr key={result.propertyName} className="border-t border-line">
                        <td className="px-3 py-2 font-medium text-fg">{result.propertyName}</td>
                        <td className={`px-3 py-2 font-semibold ${
                          result.outcome === 'PROVEN' || result.outcome === 'COVERED'
                            ? 'text-emerald-700'
                            : result.outcome === 'TOOL_ERROR' || result.outcome === 'COUNTEREXAMPLE'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}>
                          {result.outcome}
                        </td>
                        <td className="px-3 py-2 text-muted">{result.mode}</td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => onOpenEvidence(result.propertyName, [result.resultFile, ...result.propertyFiles, ...result.traces])}
                            className="text-accent hover:underline"
                          >
                            {t('verificationPosture.openEvidence')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 契约变更影响 / 变体重放 / 原始证据文件清单 */}
          {audit?.contractChangeImpact && (
            <section className="rounded-xl border border-line bg-surface-muted/30 p-4">
              <h3 className="text-sm font-semibold text-fg">
                {t('verificationPosture.audit.impactTitle', { count: audit.contractChangeImpact.changes.length })}
              </h3>
              <p className="mt-1 text-muted">
                {t('verificationPosture.audit.impactStatus', {
                  status: audit.contractChangeImpact.status,
                  count: audit.contractChangeImpact.requiredRegressionScenarioIds.length
                })}
              </p>
              <p className="mt-1 break-all font-mono text-[11px] text-fg-secondary">
                {audit.contractChangeImpact.requiredRegressionScenarioIds.join(t('common.listSeparator')) || t('verificationPosture.audit.noRegression')}
              </p>
            </section>
          )}

          {audit?.variantReplay && (
            <section className="rounded-xl border border-line bg-surface-muted/30 p-4">
              <h3 className="text-sm font-semibold text-fg">{t('verificationPosture.audit.variantReplayTitle')}</h3>
              <p className="mt-1 text-muted">
                {t('verificationPosture.audit.variantReplaySummary', {
                  status: audit.variantReplay.status,
                  divergences: audit.variantReplay.divergences.length,
                  invalid: audit.variantReplay.invalidRuns.length
                })}
              </p>
            </section>
          )}

          {audit && (
            <section className="rounded-xl border border-line bg-surface-muted/30 p-4">
              <h3 className="text-sm font-semibold text-fg">
                {t('verificationPosture.audit.evidenceFiles', { count: audit.evidenceFiles.length })}
              </h3>
              {audit.evidenceFiles.length === 0 ? (
                <p className="mt-1.5 text-muted">{t('verificationPosture.audit.noEvidenceFiles')}</p>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenEvidence(
                    t('verificationPosture.audit.evidenceFiles', { count: audit.evidenceFiles.length }),
                    audit.evidenceFiles
                  )}
                  className="mt-2 text-accent hover:underline"
                >
                  {t('verificationPosture.openEvidence')}
                </button>
              )}
            </section>
          )}
        </div>
      </aside>
    </div>
  )
}
