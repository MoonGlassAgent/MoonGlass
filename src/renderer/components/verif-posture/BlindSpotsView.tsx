/**
 * 验证态势页 2.0 —— 主视图 3：覆盖盲点分析（BlindSpotsView）
 *
 * 严格回答「哪些角落还没测透？会不会是假通过？」：
 * A. 顶部「四维防伪总览雷达」（代码覆盖 / 配置空间覆盖 / 规格与负空间 / 防伪检验）
 * B. 可行动的四大覆盖盲区（缺激励 / 缺检查 / 被约束规格工具卡住 / 确认不可达或豁免）
 *    - 主视图不暴露 C1-C6 / W0-W3 内部术语，全部转译为工程行动语言
 *    - 组内 blocking=true 强制置顶标红
 * C. 深度下钻：配置覆盖明细表 + 变异测试面板（MutationPanel）+ 可点击 5 项代码/功能覆盖率卡 + CoverageDetailPanel
 */

import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Compass,
  Eye,
  FileText,
  Lock,
  ShieldCheck,
  ShieldOff,
  Sliders,
  Sparkles,
  Target
} from 'lucide-react'
import type { PostureBlocker, PostureCoverageMetric, PostureView } from '@shared/types'
import { useTranslation, type MessageKey } from '../../i18n'
import { CoverageDetailPanel, type CoverageKind } from '../CoverageDetailPanel'
import { MutationPanel } from '../posture/MutationPanel'
import type { BlindSpotGroup, BlindSpotItem, BlindSpotsRadarSummary, PostureStateSnapshot } from './types'

export interface BlindSpotsViewProps {
  projectId: string
  state: PostureStateSnapshot | null
  view: PostureView | null
  radar: BlindSpotsRadarSummary
  items: BlindSpotItem[]
  onHandOff: (prompt: string, title: string) => void
  onOpenEvidence: (title: string, evidence: string[]) => void
  onApproveWaiver: (blocker: PostureBlocker) => void
  highlightedId?: string | null
  onAskAi?: (item: BlindSpotItem) => void
}

const GROUP_ORDER: readonly BlindSpotGroup[] = ['stimulus', 'observation', 'blocked', 'unreachable']

const GROUP_STYLE: Record<BlindSpotGroup, {
  border: string
  headerBg: string
  badge: string
  icon: React.JSX.Element
}> = {
  stimulus: {
    border: 'border-amber-200',
    headerBg: 'bg-amber-50/70',
    badge: 'bg-amber-100 text-amber-800',
    icon: <Target size={15} className="text-amber-600" />
  },
  observation: {
    border: 'border-red-200',
    headerBg: 'bg-red-50/70',
    badge: 'bg-red-100 text-red-700',
    icon: <Eye size={15} className="text-red-600" />
  },
  blocked: {
    border: 'border-sky-200',
    headerBg: 'bg-sky-50/70',
    badge: 'bg-sky-100 text-sky-800',
    icon: <Lock size={15} className="text-sky-600" />
  },
  unreachable: {
    border: 'border-violet-200',
    headerBg: 'bg-violet-50/70',
    badge: 'bg-violet-100 text-violet-800',
    icon: <ShieldOff size={15} className="text-violet-600" />
  }
}

const THRESHOLDS: Record<PostureCoverageMetric, number> = {
  func: 80,
  line: 90,
  branch: 85,
  expression: 85,
  toggle: 80
}

const METRIC_LABELS: Record<PostureCoverageMetric, MessageKey> = {
  func: 'verificationPosture.metrics.func',
  line: 'verificationPosture.metrics.line',
  branch: 'verificationPosture.metrics.branch',
  expression: 'verificationPosture.metrics.expression',
  toggle: 'verificationPosture.metrics.toggle'
}

const DETAIL_KINDS: Record<PostureCoverageMetric, CoverageKind> = {
  func: 'functional',
  line: 'line',
  branch: 'branch',
  expression: 'expr',
  toggle: 'toggle'
}

export function BlindSpotsView({
  projectId,
  state,
  view,
  radar,
  items,
  onHandOff,
  onOpenEvidence,
  onApproveWaiver,
  highlightedId,
  onAskAi
}: BlindSpotsViewProps): React.JSX.Element {
  const { t } = useTranslation()
  const [coverageMetric, setCoverageMetric] = useState<PostureCoverageMetric | null>(null)

  const grouped = useMemo(() => {
    const map: Record<BlindSpotGroup, BlindSpotItem[]> = {
      stimulus: [],
      observation: [],
      blocked: [],
      unreachable: []
    }
    for (const item of items) map[item.group].push(item)
    return map
  }, [items])

  const antiFakeCardCls = radar.antiFakeTone === 'danger'
    ? 'border-red-200 bg-red-50/70'
    : radar.antiFakeTone === 'warn'
      ? 'border-amber-200 bg-amber-50/70'
      : 'border-emerald-200 bg-emerald-50/70'

  const formalToolErrors = (view?.quality.formalResults ?? []).filter((r) => r.outcome === 'TOOL_ERROR').length
  const configCoverage = state?.configCoverage

  return (
    <div className="space-y-4">
      {/* A. 四维防伪总览雷达 */}
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {/* 雷达 1：代码覆盖 */}
        <div className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-fg-secondary">
            <Sparkles size={14} className="text-accent" />
            <span>{t('verification.posture.blindSpots.radar.codeCoverage')}</span>
          </div>
          {radar.codeMetrics.length === 0 ? (
            <p className="mt-2 text-xs text-muted">{t('verification.posture.blindSpots.radar.codeCoverageEmpty')}</p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {radar.codeMetrics.map((m) => (
                <span key={m.key} className="rounded bg-surface-muted px-2 py-1 text-xs font-semibold text-fg">
                  {m.key}: {m.value}%
                </span>
              ))}
            </div>
          )}
          <p className="mt-2 text-[11px] leading-4 text-muted">
            {t('verification.posture.blindSpots.radar.codeCoverageSub', { count: radar.regressionCount })}
          </p>
        </div>

        {/* 雷达 2：配置空间覆盖 */}
        <div className={`rounded-xl border p-3.5 ${radar.configStale ? 'border-amber-200 bg-amber-50/60' : 'border-line bg-surface'}`}>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-fg-secondary">
            <Sliders size={14} className="text-blue-600" />
            <span>{t('verification.posture.blindSpots.radar.configCoverage')}</span>
          </div>
          {!radar.configAvailable ? (
            <p className="mt-2 text-xs text-muted">{t('verification.posture.blindSpots.radar.configCoverageEmpty')}</p>
          ) : (
            <div className="mt-2 flex items-baseline gap-1.5">
              <strong className="text-lg font-bold text-fg">
                {radar.configHitRate !== null ? `${radar.configHitRate}%` : t('verificationPosture.notAvailable')}
              </strong>
              {radar.configStale && (
                <span className="text-[11px] font-medium text-amber-800">
                  {t('verification.posture.blindSpots.radar.configStale')}
                </span>
              )}
            </div>
          )}
          <p className="mt-2 text-[11px] leading-4 text-muted">
            {t('verification.posture.blindSpots.radar.configCoverageSub', {
              cpHit: radar.configCpHit,
              cpTotal: radar.configCpTotal,
              crossHit: radar.configCrossHit,
              crossTotal: radar.configCrossTotal
            })}
          </p>
        </div>

        {/* 雷达 3：规格与负空间 */}
        <div className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-fg-secondary">
            <Compass size={14} className="text-violet-600" />
            <span>{t('verification.posture.blindSpots.radar.spaceAndNegative')}</span>
          </div>
          <strong className="mt-2 block text-lg font-bold text-fg">
            {radar.spacePositive}/{radar.spaceCandidate}
          </strong>
          <p className="mt-1.5 text-[11px] leading-4 text-muted">
            {t('verification.posture.blindSpots.radar.spaceSub', {
              positive: radar.spacePositive,
              candidate: radar.spaceCandidate,
              negative: radar.spaceNegative,
              saturation: radar.saturationStatus
            })}
          </p>
        </div>

        {/* 雷达 4：防伪检验（变异 + 独立裁决） */}
        <div className={`rounded-xl border p-3.5 ${antiFakeCardCls}`}>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-fg-secondary">
            {radar.antiFakeTone === 'good'
              ? <ShieldCheck size={14} className="text-emerald-600" />
              : <AlertTriangle size={14} className={radar.antiFakeTone === 'danger' ? 'text-red-600' : 'text-amber-600'} />}
            <span>{t('verification.posture.blindSpots.radar.antiFake')}</span>
          </div>
          <strong className={`mt-2 block text-lg font-bold ${
            radar.antiFakeTone === 'danger'
              ? 'text-red-800'
              : radar.antiFakeTone === 'warn'
                ? 'text-amber-900'
                : 'text-emerald-800'
          }`}>
            {radar.mutationScore !== null
              ? `${Math.round(radar.mutationScore * 100)}%`
              : t('verification.posture.blindSpots.radar.antiFakeMissing')}
          </strong>
          <p className="mt-1.5 text-[11px] leading-4 text-muted">
            {t('verification.posture.blindSpots.radar.antiFakeSub', {
              status: radar.mutationStatus,
              insufficient: radar.weakOraclesCount,
              conflicts: radar.oracleConflictsCount
            })}
          </p>
        </div>
      </section>

      {/* Formal 缺失或工具错误警示条（确保无 Formal 证据与非 RTL 工具错误可见性不丢） */}
      {view && view.quality.formalResults.length === 0 && (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs">
          <strong className="block text-amber-900">{t('verificationPosture.quality.formalEmptyTitle')}</strong>
          <p className="mt-1 leading-5 text-amber-800">{t('verificationPosture.quality.formalEmptyDetail')}</p>
        </div>
      )}
      {formalToolErrors > 0 && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs">
          <strong className="block text-red-800">
            {t('verificationPosture.quality.formalToolErrorTitle', { count: formalToolErrors })}
          </strong>
          <p className="mt-1 text-red-700">{t('verificationPosture.quality.formalToolErrorDetail')}</p>
        </div>
      )}

      {/* B. 四大可行动覆盖盲区（2×2 网格，组内 blocking 置顶标红） */}
      <section className="grid gap-4 lg:grid-cols-2">
        {GROUP_ORDER.map((group) => {
          const list = grouped[group]
          const style = GROUP_STYLE[group]
          return (
            <div key={group} className={`flex flex-col overflow-hidden rounded-xl border bg-surface ${style.border}`}>
              <div className={`border-b px-4 py-3 ${style.border} ${style.headerBg}`}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
                    {style.icon}
                    <span>{t(`verification.posture.blindSpots.groups.${group}.title`)}</span>
                  </h2>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${style.badge}`}>
                    {list.length}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-5 text-muted">
                  {t(`verification.posture.blindSpots.groups.${group}.desc`)}
                </p>
              </div>

              <div className="flex-1 p-3.5">
                {list.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-line py-6 text-center text-xs text-muted">
                    {t(`verification.posture.blindSpots.groups.${group}.empty`)}
                  </p>
                ) : (
                  <ul className="max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
                    {list.map((item) => (
                      <li
                        key={`${item.group}-${item.id}`}
                        id={`verif-item-${item.id}`}
                        className={`rounded-lg border p-3 text-xs transition-shadow ${
                          item.id === highlightedId
                            ? 'border-accent bg-accent-soft/25 ring-2 ring-accent/50'
                            : item.blocking
                              ? 'border-red-200 bg-red-50/50'
                              : 'border-line bg-surface-muted/35'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {item.blocking && (
                                <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  {t('verification.posture.blindSpots.blockingBadge')}
                                </span>
                              )}
                              <strong className="text-fg">{item.title}</strong>
                            </div>
                            <p className="mt-1 leading-5 text-fg-secondary">{item.detail}</p>
                            {item.target && (
                              <p className="mt-1 break-all font-mono text-[11px] text-muted">{item.target}</p>
                            )}
                          </div>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {onAskAi && (
                            <button
                              type="button"
                              onClick={() => onAskAi(item)}
                              title={t('stage4.askAi.caseTooltip')}
                              className="inline-flex items-center gap-1 rounded border border-accent/30 bg-accent-soft px-2 py-1 text-[11px] font-medium text-accent hover:border-accent"
                            >
                              <Sparkles size={11} />
                              {t('stage4.askAi.analyze')}
                            </button>
                          )}
                          {item.approvableBlocker && (
                            <button
                              type="button"
                              onClick={() => onApproveWaiver(item.approvableBlocker!)}
                              className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                            >
                              {t('verification.posture.issues.approveAction')}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onHandOff(item.prompt, item.actionTitle)}
                            className="rounded bg-accent px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90"
                          >
                            {t(`verification.posture.blindSpots.groups.${group}.action`)}
                          </button>
                          {item.evidence.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenEvidence(item.title, item.evidence)}
                              className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-1 text-[11px] text-fg-secondary hover:bg-surface-muted"
                            >
                              <FileText size={11} />
                              {t('verification.posture.issues.viewEvidence')}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )
        })}
      </section>

      {/* C1. 配置空间覆盖明细（有数据时渲染） */}
      {configCoverage && ((configCoverage.coverpoints?.length ?? 0) > 0 || (configCoverage.crosses?.length ?? 0) > 0) && (
        <section className="rounded-xl border border-line bg-surface p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-fg">{t('verification.posture.blindSpots.configSectionTitle')}</h2>
            {configCoverage.stale && (
              <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                {t('verification.posture.freshness.staleConfig')}
              </span>
            )}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {(configCoverage.coverpoints?.length ?? 0) > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-semibold text-fg-secondary">
                  {t('verification.posture.blindSpots.configCoverpoints', { count: configCoverage.coverpoints.length })}
                </h3>
                <ul className="space-y-2">
                  {configCoverage.coverpoints.map((cp) => {
                    const pct = cp.bucketCount > 0 ? Math.round((cp.hitBuckets * 100) / cp.bucketCount) : 0
                    return (
                      <li key={cp.name} className="rounded-lg border border-line bg-surface-muted/30 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono font-medium text-fg">{cp.name}</span>
                          <span className="shrink-0 font-mono text-[11px] text-muted">
                            {cp.hitBuckets}/{cp.bucketCount} ({pct}%)
                          </span>
                        </div>
                        <span className="mt-1.5 block h-1.5 overflow-hidden rounded bg-surface-muted">
                          <span
                            className={`block h-full ${pct >= 100 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            {(configCoverage.crosses?.length ?? 0) > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-semibold text-fg-secondary">
                  {t('verification.posture.blindSpots.configCrosses', { count: configCoverage.crosses.length })}
                </h3>
                <ul className="space-y-2">
                  {configCoverage.crosses.map((cross) => {
                    const pct = cross.binCount > 0 ? Math.round((cross.hitBins * 100) / cross.binCount) : 0
                    return (
                      <li key={cross.name} className="rounded-lg border border-line bg-surface-muted/30 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono font-medium text-fg">{cross.name}</span>
                          <span className="shrink-0 font-mono text-[11px] text-muted">
                            {cross.hitBins}/{cross.binCount} ({pct}%)
                          </span>
                        </div>
                        <span className="mt-1.5 block h-1.5 overflow-hidden rounded bg-surface-muted">
                          <span
                            className={`block h-full ${pct >= 100 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* C2. 变异测试防伪详情面板（保留完整下钻与等价审批记录） */}
      {view?.quality.mutation && (
        <section className="rounded-xl border border-line bg-surface p-4 text-xs">
          <MutationPanel mutation={view.quality.mutation} onEvidence={onOpenEvidence} />
        </section>
      )}

      {/* C3. 代码与功能覆盖率 5 项指标卡 + 逐行下钻面板 */}
      {view && (
        <section className="space-y-3 rounded-xl border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-fg">{t('verification.posture.blindSpots.coverageDrillTitle')}</h2>
          <div className="grid gap-2 md:grid-cols-5">
            {(Object.keys(THRESHOLDS) as PostureCoverageMetric[]).map((metric) => {
              const value = view.summary.coverage[metric]
              const threshold = THRESHOLDS[metric]
              const warning = value !== null && value < threshold
              const open = coverageMetric === metric
              return (
                <button
                  type="button"
                  key={metric}
                  aria-expanded={open}
                  aria-label={t('verificationPosture.quality.coverageDetails', { metric: t(METRIC_LABELS[metric]) })}
                  onClick={() => setCoverageMetric(open ? null : metric)}
                  className={`rounded-lg border p-3 text-left transition hover:border-accent ${
                    open
                      ? 'border-accent ring-1 ring-accent/30'
                      : warning
                        ? 'border-amber-300 bg-amber-50/70'
                        : 'border-line bg-surface-muted/30'
                  }`}
                >
                  <span className="flex items-center justify-between text-xs font-medium text-muted">
                    {t(METRIC_LABELS[metric])}
                    {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </span>
                  <strong className={`mt-1 block text-lg ${warning ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {value === null ? t('verificationPosture.noRegression') : `${value}%`}
                  </strong>
                  <p className="mt-1 text-[11px] text-muted">
                    {t('verificationPosture.quality.coverageThreshold', { value: value ?? '—', threshold })}
                  </p>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded bg-surface-muted">
                    <span
                      className={`block h-full ${warning ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${Math.min(100, value ?? 0)}%` }}
                    />
                  </span>
                  <span className="mt-2 block text-[10px] text-accent">
                    {t(open ? 'verificationPosture.quality.collapseCoverage' : 'verificationPosture.quality.expandCoverage')}
                  </span>
                </button>
              )
            })}
          </div>

          {coverageMetric && (
            <CoverageDetailPanel
              key={coverageMetric}
              projectId={projectId}
              regressions={state?.regressions ?? []}
              initialKind={DETAIL_KINDS[coverageMetric]}
            />
          )}
        </section>
      )}
    </div>
  )
}
