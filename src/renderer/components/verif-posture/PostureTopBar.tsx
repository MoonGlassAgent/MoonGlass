/**
 * 验证态势页 2.0 顶部 30 秒态势总览条（PostureTopBar）
 *
 * 固定展示 4 个硬结论，不折叠：
 * 1. 签核状态三态徽标 + 证据新鲜度（RTL hash / 过期提醒）
 * 2. 一句话态势头条 + 唯一主行动按钮 + 审计抽屉入口
 * 3. 三张核心数字卡（计划与进度 / 发现问题情况 / 覆盖盲点分析，点击直接切换主视图）
 * 4. 三级 Tab 导航条
 */

import { AlertTriangle, CheckCircle2, ClipboardList, Download, FileSearch, Play, RefreshCw, ShieldAlert, ShieldCheck, Target } from 'lucide-react'
import { useTranslation } from '../../i18n'
import type { PostureMainTab, PostureMetricsSummary } from './types'

export interface PostureTopBarProps {
  metrics: PostureMetricsSummary
  headline: string
  primaryActionLabel: string
  activeTab: PostureMainTab
  refreshing: boolean
  dispatching?: boolean
  onTabChange: (tab: PostureMainTab) => void
  onPrimaryAction: () => void
  onOpenAudit: () => void
  onRefresh: () => void
  onExport: () => void
}

export function PostureTopBar({
  metrics,
  headline,
  primaryActionLabel,
  activeTab,
  refreshing,
  dispatching = false,
  onTabChange,
  onPrimaryAction,
  onOpenAudit,
  onRefresh,
  onExport
}: PostureTopBarProps): React.JSX.Element {
  const { t } = useTranslation()

  const statusBadge = metrics.closureStatus === 'READY'
    ? { label: t('verification.posture.status.ready'), cls: 'border-emerald-300 bg-emerald-50 text-emerald-800', icon: <ShieldCheck size={14} className="text-emerald-600" /> }
    : metrics.closureStatus === 'CONDITIONALLY_READY'
      ? { label: t('verification.posture.status.conditional'), cls: 'border-amber-300 bg-amber-50 text-amber-800', icon: <AlertTriangle size={14} className="text-amber-600" /> }
      : metrics.closureStatus === 'NOT_READY'
        ? { label: t('verification.posture.status.notReady'), cls: 'border-red-300 bg-red-50 text-red-800', icon: <ShieldAlert size={14} className="text-red-600" /> }
        : { label: t('verification.posture.status.unknown'), cls: 'border-line bg-surface-muted text-fg-secondary', icon: <AlertTriangle size={14} className="text-muted" /> }

  const shortHash = metrics.rtlHash ? metrics.rtlHash.slice(0, 10) : ''
  const freshnessText = metrics.stalePassedCount > 0
    ? t('verification.posture.freshness.stale', { count: metrics.stalePassedCount })
    : metrics.staleConfig
      ? t('verification.posture.freshness.staleConfig')
      : shortHash
        ? t('verification.posture.freshness.fresh', { hash: shortHash })
        : t('verification.posture.freshness.noHash')

  const totalIssues = metrics.defectsCount + metrics.decisionsCount + metrics.envIssuesCount + metrics.staleFixCount
  const issuesClean = metrics.defectsCount === 0 && metrics.decisionsCount === 0

  const cards: Array<{
    tab: PostureMainTab
    icon: React.JSX.Element
    title: string
    main: string
    sub: string
    tone: 'good' | 'warn' | 'danger' | 'neutral'
  }> = [
    {
      tab: 'plan',
      icon: <ClipboardList size={15} className="text-accent" />,
      title: t('verification.posture.cards.plan.title'),
      main: t('verification.posture.cards.plan.main', {
        closed: metrics.closedIntents,
        total: metrics.totalIntents,
        percent: metrics.closurePercent
      }),
      sub: t('verification.posture.cards.plan.sub', {
        criticalClosed: metrics.criticalClosed,
        criticalTotal: metrics.criticalTotal,
        specCovered: metrics.specCovered,
        specTotal: metrics.specTotal
      }),
      tone: metrics.closurePercent === 100 && metrics.totalIntents > 0 ? 'good' : 'neutral'
    },
    {
      tab: 'issues',
      icon: issuesClean ? <CheckCircle2 size={15} className="text-emerald-600" /> : <ShieldAlert size={15} className="text-red-600" />,
      title: t('verification.posture.cards.issues.title'),
      main: issuesClean
        ? t('verification.posture.cards.issues.clean')
        : t('verification.posture.cards.issues.main', { defects: metrics.defectsCount, decisions: metrics.decisionsCount }),
      sub: t('verification.posture.cards.issues.sub', { env: metrics.envIssuesCount, stale: metrics.staleFixCount }),
      tone: metrics.defectsCount > 0 ? 'danger' : metrics.decisionsCount > 0 || metrics.envIssuesCount > 0 || metrics.staleFixCount > 0 ? 'warn' : 'good'
    },
    {
      tab: 'blindSpots',
      icon: <Target size={15} className="text-amber-600" />,
      title: t('verification.posture.cards.blindSpots.title'),
      main: t('verification.posture.cards.blindSpots.main', {
        blocking: metrics.blockingBlindSpotsCount,
        mutation: metrics.mutationText ?? t('verificationPosture.notAvailable')
      }),
      sub: t('verification.posture.cards.blindSpots.sub', {
        holes: metrics.holesCount,
        configUncovered: metrics.configUncoveredCount
      }),
      tone: metrics.blockingBlindSpotsCount > 0 ? 'danger' : metrics.holesCount > 0 || metrics.configUncoveredCount > 0 ? 'warn' : 'good'
    }
  ]

  const cardToneClass = (tone: 'good' | 'warn' | 'danger' | 'neutral', selected: boolean): string => {
    const ring = selected ? 'ring-2 ring-accent border-accent' : ''
    if (tone === 'danger') return `border-red-200 bg-red-50/70 hover:bg-red-50 ${ring}`
    if (tone === 'warn') return `border-amber-200 bg-amber-50/70 hover:bg-amber-50 ${ring}`
    if (tone === 'good') return `border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50 ${ring}`
    return `border-line bg-surface-muted/60 hover:bg-surface-muted ${ring}`
  }

  const tabs: Array<{ id: PostureMainTab; count: number }> = [
    { id: 'plan', count: metrics.totalIntents },
    { id: 'issues', count: totalIssues },
    { id: 'blindSpots', count: metrics.totalBlindSpotsCount }
  ]

  return (
    <section className="mb-4 rounded-xl border border-line bg-surface p-4 shadow-sm">
      {/* 行 1：签核状态徽标 + 证据新鲜度 + 操作按钮组 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-base font-bold text-fg">{t('verificationPosture.title')}</h1>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge.cls}`}>
            {statusBadge.icon}
            {statusBadge.label}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              metrics.hasStaleEvidence
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : 'border-line bg-surface-muted text-muted'
            }`}
          >
            {metrics.hasStaleEvidence && <AlertTriangle size={12} className="text-amber-600" />}
            {freshnessText}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={dispatching}
            onClick={onPrimaryAction}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Play size={12} />
            {dispatching ? t('verification.posture.actions.dispatching') : primaryActionLabel}
          </button>
          <button
            type="button"
            onClick={onOpenAudit}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-fg-secondary transition-colors hover:border-accent hover:text-accent"
          >
            <FileSearch size={13} />
            {t('verification.posture.audit.openButton')}
          </button>
          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-fg-secondary transition-colors hover:bg-surface-muted"
            title={t('verificationPosture.export')}
          >
            <Download size={13} />
            {t('verificationPosture.export')}
          </button>
          <button
            type="button"
            disabled={refreshing}
            onClick={onRefresh}
            className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-fg-secondary transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            {t('verificationPosture.refresh')}
          </button>
        </div>
      </div>

      {/* 行 2：一句话态势头条 */}
      <p className="mt-2.5 text-sm font-medium leading-5 text-fg">{headline}</p>

      {/* 行 3：三大核心数字卡 */}
      <div className="mt-3.5 grid gap-3 md:grid-cols-3">
        {cards.map((card) => (
          <button
            key={card.tab}
            type="button"
            onClick={() => onTabChange(card.tab)}
            className={`rounded-lg border px-3.5 py-3 text-left transition-all ${cardToneClass(card.tone, activeTab === card.tab)}`}
          >
            <div className="flex items-center gap-1.5 text-xs font-medium text-fg-secondary">
              {card.icon}
              <span>{card.title}</span>
            </div>
            <strong className={`mt-1.5 block text-sm font-bold ${
              card.tone === 'danger' ? 'text-red-800' : card.tone === 'good' ? 'text-emerald-800' : 'text-fg'
            }`}>
              {card.main}
            </strong>
            <span className="mt-1 block text-[11px] leading-4 text-muted">{card.sub}</span>
          </button>
        ))}
      </div>

      {/* 行 4：三级主视图 Tab 导航条 */}
      <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-line pt-3" role="tablist">
        {tabs.map((item) => {
          const selected = activeTab === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onTabChange(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                selected
                  ? 'bg-accent text-white shadow-sm'
                  : 'bg-surface-muted text-fg-secondary hover:bg-surface-hover'
              }`}
            >
              <span>{t(`verification.posture.tabs.${item.id}`)}</span>
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                selected ? 'bg-white/20 text-white' : 'bg-surface text-muted'
              }`}>
                {item.count}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
