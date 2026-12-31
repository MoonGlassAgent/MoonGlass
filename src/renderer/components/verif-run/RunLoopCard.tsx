/**
 * 外层循环卡（VERIF-RUN-LOOP 批 4，设计文档 §7.1/§9.1/§9.2）。
 *
 * 单卡承载"看状态 + 做控制 + 收请示"：
 * - 状态区：11 态徽标 + 当前波段 + 第 n 拍 + 当前动作（来源徽标 规则=蓝 / LLM=紫 / 人工=绿）
 *   + 预算水位条（拍数/token/墙钟）+ 暂停原因卡（human/breaker + pendingItems）+
 *   lastBeats 迷你时间线（advanced 绿点 / no-progress 灰点）。
 * - 控制区：未运行 → "启动自动验证"（预算对话框 start 模式：四项预算 + 默认值 + 预设 chip +
 *   说明）；运行中 → 暂停/停止；暂停 → 继续（预算对话框 resume 模式：预填账本当前上限、
 *   可抬高后继续，顶部琥珀行显示当前消耗）/停止。按钮经集成方回调走 IPC，失败以卡内错误条提示。
 * - 决策区：decision-ledger 中 status='proposed' 的请示卡片（批准/否决），
 *   已执行决策历史（来源徽标 + outcome 徽标，折叠）。
 *
 * 纯数据 + 回调组件：不自己发 IPC，账本数据由集成方读取落盘 JSON 归一化后传入。
 */

import { useEffect, useState } from 'react'
import { OctagonPause, Play, Repeat, Square } from 'lucide-react'
import type { AutoDecisionRecord, VerifDecisionPolicy, VerifRunLoopLedger, VerifRunLoopStartOptions, VerifRunLoopState } from '@shared/types'
import {
  buildRunSummary,
  computeBudgetWarning,
  type RunBudgetDimension,
  type RunLoopForecast,
  type RunSummaryTone,
  type RunSummaryTranslate
} from '@shared/run-summary'
import { useTranslation, type MessageKey } from '../../i18n'
import { DECISION_SOURCE_META, ProposedDecisionCard } from './ProposedDecisionCard'
import {
  RUN_LOOP_DEFAULT_MAX_BEATS,
  RUN_LOOP_DEFAULT_MAX_TOKENS,
  RUN_LOOP_DEFAULT_MAX_WALL_MINUTES,
  formatVerifTimestamp,
  type VerifRunDecisionEntryView,
  type VerifRunDecisionOutcome
} from './types'

export interface RunLoopCardProps {
  /** 项目 ID（可选；提供时加载并支持一键切换决策策略、查询/撤销自动采纳记录） */
  projectId?: string
  /** 外层循环账本（run-loop.json 归一化结果；null=无循环记录/未加载；closurePlan 随账本透传） */
  runLoop: VerifRunLoopLedger | null
  /** 决策账本条目（decision-ledger.json 归一化结果，新在前） */
  decisions: VerifRunDecisionEntryView[]
  /**
   * 预测（战略层摘要输入；主进程产出，本批渲染端只接 prop 缺省 null）。
   * 数值字段均可 null/缺省，摘要生成器负责归一。
   */
  forecast?: RunLoopForecast | null
  /** 启动循环（四项预算均可选；缺省走主进程默认值） */
  onStart: (options: VerifRunLoopStartOptions) => Promise<void>
  /** 暂停循环（当前拍完成后转 paused） */
  onPause: () => Promise<void>
  /** 恢复循环（可带抬高后的预算上限；墙钟从继续时刻重新开窗） */
  onResume: (options?: VerifRunLoopStartOptions) => Promise<void>
  /** 停止循环（终态） */
  onStop: () => Promise<void>
  /** 裁决决策提案（批准/否决；editedPrompt 批 3 决策层接入后支持改写） */
  onDecide: (decisionId: string, verdict: 'approved' | 'rejected') => Promise<void>
}

/** 11 态徽标配色（蓝=执行、紫=审查、琥珀=等待/修复、红=熔断、绿=闭环、灰=空闲/停止） */
const STATE_META: Record<VerifRunLoopState, { labelKey: MessageKey; cls: string }> = {
  idle: { labelKey: 'verifRun.loop.state.idle', cls: 'bg-subtle text-muted' },
  planning: { labelKey: 'verifRun.loop.state.planning', cls: 'bg-info-soft text-info' },
  running: { labelKey: 'verifRun.loop.state.running', cls: 'bg-info-soft text-info' },
  judging: { labelKey: 'verifRun.loop.state.judging', cls: 'bg-info-soft text-info' },
  repairing: { labelKey: 'verifRun.loop.state.repairing', cls: 'bg-warning-soft text-warning' },
  'paused-human': { labelKey: 'verifRun.loop.state.paused-human', cls: 'bg-warning-soft text-warning' },
  'paused-breaker': { labelKey: 'verifRun.loop.state.paused-breaker', cls: 'bg-danger-soft text-danger' },
  'signoff-review': { labelKey: 'verifRun.loop.state.signoff-review', cls: 'bg-violet-soft text-violet' },
  'gate-check': { labelKey: 'verifRun.loop.state.gate-check', cls: 'bg-violet-soft text-violet' },
  completed: { labelKey: 'verifRun.loop.state.completed', cls: 'bg-success-soft text-success' },
  stopped: { labelKey: 'verifRun.loop.state.stopped', cls: 'bg-subtle text-muted' }
}

/** outcome 徽标（advanced 绿 / no-progress 灰 / failed 红；未回填用状态徽标灰） */
const OUTCOME_META: Record<VerifRunDecisionOutcome, { labelKey: MessageKey; cls: string }> = {
  advanced: { labelKey: 'verifRun.loop.outcome.advanced', cls: 'bg-success-soft text-success' },
  'no-progress': { labelKey: 'verifRun.loop.outcome.no-progress', cls: 'bg-subtle text-muted' },
  failed: { labelKey: 'verifRun.loop.outcome.failed', cls: 'bg-danger-soft text-danger' }
}

/** 摘要语气着色（normal 灰 / strategy 蓝 / warning 琥珀 / blocked 红） */
const SUMMARY_TONE_CLS: Record<RunSummaryTone, string> = {
  normal: 'text-fg-secondary',
  strategy: 'text-info',
  warning: 'text-warning',
  blocked: 'text-danger'
}

/** 预算琥珀警示的维度名 key */
const BUDGET_DIM_LABEL_KEYS: Record<RunBudgetDimension, MessageKey> = {
  steps: 'verifRun.loop.summary.dimSteps',
  tokens: 'verifRun.loop.summary.dimTokens',
  wall: 'verifRun.loop.summary.dimWall'
}

/** 单条预算水位条：≥100% 红、≥85% 琥珀、其余 emerald；max<=0 时按 0% 渲染 */
function BudgetBar({ label, used, max, suffix }: { label: string; used: number; max: number; suffix?: string }): React.JSX.Element {
  const pct = max > 0 ? Math.min(100, (used / max) * 100) : 0
  const cls = pct >= 100 ? 'bg-danger-indicator' : pct >= 85 ? 'bg-warning-indicator' : 'bg-success-indicator'
  return <div>
    <div className="flex items-baseline justify-between text-[11px]">
      <span className="font-medium text-fg-secondary">{label}</span>
      <span className="font-mono text-[10px] text-muted">{used.toLocaleString()} / {max.toLocaleString()}{suffix ?? ''}</span>
    </div>
    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-subtle">
      <div className={`h-full rounded-full ${cls}`} style={{ width: `${pct}%` }} />
    </div>
  </div>
}

/** 预算对话框：start=启动（四项预算，留空/非法回落主进程默认值）；"已在运行"错误给强制停止重启逃生门；
 * resume=预填账本当前上限、可抬高后继续（主进程校验上限须严格大于当前消耗），顶部琥珀行显示当前消耗。 */
function BudgetDialog({ mode, initial, initialDecisionPolicy = 'smart-default', consumption, onSubmit, onStop, onClose }: {
  mode: 'start' | 'resume'
  initial?: { maxBeats?: number; maxTokens?: number; maxWallMinutes?: number; noProgressLimit?: number }
  initialDecisionPolicy?: VerifDecisionPolicy
  consumption?: { beats: number; tokensUsed: number; elapsedMinutes: number } | null
  onSubmit: (options: VerifRunLoopStartOptions) => Promise<void>
  onStop: () => Promise<void>
  onClose: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  // resume 模式预填账本当前上限；缺省/非法回落启动默认值
  const initialText = (value: number | undefined, fallback: number): string =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? String(Math.trunc(value)) : String(fallback)
  const [maxBeats, setMaxBeats] = useState(() => initialText(initial?.maxBeats, RUN_LOOP_DEFAULT_MAX_BEATS))
  const [maxTokens, setMaxTokens] = useState(() => initialText(initial?.maxTokens, RUN_LOOP_DEFAULT_MAX_TOKENS))
  const [maxWallMinutes, setMaxWallMinutes] = useState(() => initialText(initial?.maxWallMinutes, RUN_LOOP_DEFAULT_MAX_WALL_MINUTES))
  const [noProgressLimit, setNoProgressLimit] = useState(() => initialText(initial?.noProgressLimit, 3))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [decisionPolicy, setDecisionPolicy] = useState<VerifDecisionPolicy>(initialDecisionPolicy)
  // 正整数解析；留空/非法一律省略该字段，由主进程回落默认值（§6）
  const positive = (text: string): number | undefined => {
    const parsed = Number(text)
    return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : undefined
  }
  const buildOptions = (): VerifRunLoopStartOptions => ({
    maxBeats: positive(maxBeats),
    maxTokens: positive(maxTokens),
    maxWallMinutes: positive(maxWallMinutes),
    noProgressLimit: positive(noProgressLimit),
    decisionPolicy
  })
  const fields: Array<{ key: MessageKey; hintKey: MessageKey; value: string; set: (text: string) => void; presets: Array<{ label: string; value: number }> }> = [
    {
      key: 'verifRun.loop.startDialog.maxBeats', hintKey: 'verifRun.loop.startDialog.maxBeatsHint', value: maxBeats, set: setMaxBeats,
      presets: [50, 100, 200, 500].map((n) => ({ label: String(n), value: n }))
    },
    {
      key: 'verifRun.loop.startDialog.maxTokens', hintKey: 'verifRun.loop.startDialog.maxTokensHint', value: maxTokens, set: setMaxTokens,
      presets: [5, 10, 20, 50].map((n) => ({ label: `${n}M`, value: n * 1_000_000 }))
    },
    {
      key: 'verifRun.loop.startDialog.maxWallMinutes', hintKey: 'verifRun.loop.startDialog.maxWallMinutesHint', value: maxWallMinutes, set: setMaxWallMinutes,
      presets: [120, 240, 480, 720].map((min) => ({ label: t('verifRun.loop.presetHours', { n: min / 60 }), value: min }))
    },
    {
      key: 'verifRun.loop.startDialog.noProgressLimit', hintKey: 'verifRun.loop.startDialog.noProgressLimitHint', value: noProgressLimit, set: setNoProgressLimit,
      presets: [3, 5, 10].map((n) => ({ label: String(n), value: n }))
    }
  ]
  const submit = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await onSubmit(buildOptions())
      onClose()
    } catch (err) {
      setError(t('verifRun.loop.actionFailed', { error: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }
  // 逃生门：主进程报"已在运行"（残留句柄，账本缺失/终态）→ 先停止再重启（仅 start 模式）
  const forceRestart = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await onStop()
      await onSubmit(buildOptions())
      onClose()
    } catch (err) {
      setError(t('verifRun.loop.actionFailed', { error: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }
  const resume = mode === 'resume'
  const titleKey: MessageKey = resume ? 'verifRun.loop.resumeDialog.title' : 'verifRun.loop.startDialog.title'
  const descKey: MessageKey = resume ? 'verifRun.loop.resumeDialog.description' : 'verifRun.loop.startDialog.description'
  const confirmKey: MessageKey = resume ? 'verifRun.loop.resumeDialog.confirm' : 'verifRun.loop.startDialog.confirm'
  return <div className="fixed inset-0 z-[120] flex items-center justify-center bg-overlay p-6">
    <section role="dialog" aria-modal="true" className="w-full max-w-lg rounded-2xl border border-line bg-surface shadow-2xl">
      <header className="border-b border-line px-5 py-4">
        <h2 className="text-base font-semibold text-fg">{t(titleKey)}</h2>
        <p className="mt-1 text-xs leading-5 text-muted">{t(descKey)}</p>
      </header>
      {resume && consumption && <div className="mx-5 mt-4 rounded-xl border border-warning-border bg-warning-soft px-3 py-2 text-xs text-warning">
        {t('verifRun.loop.consumption', { beats: consumption.beats, tokens: consumption.tokensUsed, minutes: consumption.elapsedMinutes })}
      </div>}
      <div className="grid grid-cols-2 gap-4 p-5">
        {fields.map((field) => <label key={field.key} className="block text-xs font-medium text-fg-secondary">
          {t(field.key)}
          <input
            type="number"
            min={1}
            inputMode="numeric"
            value={field.value}
            onChange={(event) => field.set(event.target.value)}
            className="mt-1 w-full rounded-lg border border-line-strong bg-canvas px-3 py-2 font-mono text-sm text-fg outline-none focus:border-accent"
          />
          <span className="mt-1.5 flex flex-wrap gap-1">
            {field.presets.map((preset) => <button
              key={`${field.key}-${preset.value}`}
              type="button"
              onClick={() => field.set(String(preset.value))}
              className="rounded-md border border-line bg-subtle px-1.5 py-0.5 text-[10px] font-mono text-muted hover:border-success-border hover:bg-success-soft hover:text-success"
            >
              {preset.label}
            </button>)}
          </span>
          <span className="mt-1 block text-[10px] font-normal leading-4 text-faint">{t(field.hintKey)}</span>
        </label>)}
      </div>
      <div className="mx-5 mb-3 rounded-xl border border-line bg-subtle p-3 text-xs">
        <div className="font-medium text-fg">{t('verifRun.loop.policyLabel')}</div>
        <div className="mt-2 flex gap-4">
          {(['smart-default', 'advisor'] as const).map((value) => (
            <label key={value} className="inline-flex cursor-pointer items-center gap-1.5 text-fg-secondary">
              <input type="radio" name="run-loop-decision-policy" checked={decisionPolicy === value} onChange={() => setDecisionPolicy(value)} className="accent-blue-600" />
              {t(value === 'smart-default' ? 'verifRun.loop.policySmart' : 'verifRun.loop.policyAdvisor')}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-[10px] leading-4 text-muted">{t(decisionPolicy === 'smart-default' ? 'verifRun.loop.policySmartHint' : 'verifRun.loop.policyAdvisorHint')}</p>
      </div>
      {error && <div className="mx-5 mb-3 rounded-xl border border-danger-border bg-danger-soft px-3 py-2 text-xs text-danger">
        <p>{error}</p>
        {!resume && (error.includes('已在运行') || /already running/i.test(error)) && <button type="button" onClick={() => void forceRestart()} disabled={busy} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-danger-border bg-surface px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger-soft disabled:opacity-50">
          {t('verifRun.loop.forceRestart')}
        </button>}
      </div>}
      <footer className="flex justify-end gap-2 border-t border-line px-5 py-3">
        <button type="button" onClick={onClose} disabled={busy} className="rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs text-muted hover:bg-hover hover:text-fg disabled:opacity-50">{t('common.cancel')}</button>
        <button type="button" onClick={() => void submit()} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-success-solid px-4 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50">
          <Play size={12} />{busy ? t('verifRun.loop.deciding') : t(confirmKey)}
        </button>
      </footer>
    </section>
  </div>
}

/** 外层循环卡（§7.1 看状态/做控制/收请示 三合一）。 */
export function RunLoopCard({ projectId, runLoop, decisions, forecast = null, onStart, onPause, onResume, onStop, onDecide }: RunLoopCardProps): React.JSX.Element {
  const { t } = useTranslation()
  const [dialogMode, setDialogMode] = useState<null | 'start' | 'resume'>(null)
  const [policyMode, setPolicyMode] = useState<VerifDecisionPolicy>(runLoop?.decisionPolicy ?? 'smart-default')
  const [policyBusy, setPolicyBusy] = useState(false)
  const [autoRecords, setAutoRecords] = useState<AutoDecisionRecord[]>([])
  const [showAutoRecords, setShowAutoRecords] = useState(false)
  const [revokingKey, setRevokingKey] = useState<string | null>(null)
  useEffect(() => {
    if (runLoop?.decisionPolicy) setPolicyMode(runLoop.decisionPolicy)
  }, [runLoop?.decisionPolicy])
  useEffect(() => {
    let cancelled = false
    const api = window.moonglass?.agent
    if (!projectId || !api?.getVerifAutonomyPolicy) return undefined
    void api.getVerifAutonomyPolicy(projectId).then((cfg) => {
      if (!cancelled) setPolicyMode(cfg.effectivePolicy ?? cfg.policy)
    }).catch(() => undefined)
    return () => { cancelled = true }
  }, [projectId])
  useEffect(() => {
    let cancelled = false
    const api = window.moonglass?.agent
    if (!projectId || !api?.listAutoDecisions) return undefined
    const load = (): void => {
      void api.listAutoDecisions!(projectId, { includeRevoked: true, limit: 20 }).then((items) => {
        if (!cancelled) setAutoRecords(items)
      }).catch(() => undefined)
    }
    load()
    const timer = policyMode === 'smart-default' ? window.setInterval(load, 15_000) : undefined
    return () => {
      cancelled = true
      if (timer !== undefined) window.clearInterval(timer)
    }
  }, [projectId, policyMode, showAutoRecords])

  const activeAutoCount = autoRecords.filter((item) => !item.revokedAt).length

  const togglePolicyMode = async (): Promise<void> => {
    if (!projectId || policyBusy) return
    const api = window.moonglass?.agent
    if (!api?.setVerifAutonomyPolicy) return
    setPolicyBusy(true)
    setError(null)
    try {
      const next = policyMode === 'smart-default' ? 'advisor' : 'smart-default'
      const result = await api.setVerifAutonomyPolicy(projectId, next)
      setPolicyMode(result.effectivePolicy ?? result.policy)
    } catch (err) {
      setError(t('verifRun.loop.actionFailed', { error: err instanceof Error ? err.message : String(err) }))
    } finally {
      setPolicyBusy(false)
    }
  }

  const revokeAutoRecord = async (dedupeKey: string): Promise<void> => {
    if (!projectId || revokingKey) return
    const api = window.moonglass?.agent
    if (!api?.revokeAutoDecision || !api.listAutoDecisions) return
    setRevokingKey(dedupeKey)
    setError(null)
    try {
      await api.revokeAutoDecision(projectId, dedupeKey)
      const items = await api.listAutoDecisions(projectId, { includeRevoked: true, limit: 20 })
      setAutoRecords(items)
    } catch (err) {
      setError(t('verifRun.loop.autoRevokeFailed', { error: err instanceof Error ? err.message : String(err) }))
    } finally {
      setRevokingKey(null)
    }
  }
  const [busy, setBusy] = useState<null | 'pause' | 'stop'>(null)
  const [error, setError] = useState<string | null>(null)
  // 墙钟水位随时间推进：30s 自刷新（账本文件变化时集成方也会触发重载）
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const state = runLoop?.state ?? 'idle'
  const stateMeta = STATE_META[state]
  // 未运行（无账本或 idle 初态）→ 启动入口；终态（已停止/已完成）→ 重新启动入口（预填上轮预算）；
  // 执行中各态 → 暂停/停止；暂停态 → 继续/停止（§7.2 方向盘唯一）
  const startable = !runLoop || state === 'idle'
  const restartable = state === 'stopped' || state === 'completed'
  const pausable = state === 'planning' || state === 'running' || state === 'judging' || state === 'repairing' || state === 'signoff-review' || state === 'gate-check'
  const pausePending = pausable && runLoop?.pause?.reason === 'user-pause'
  const resumable = state === 'paused-human' || state === 'paused-breaker'
  // 暂停/熔断/停止后按暂停或最后更新时间冻结墙钟，避免停机后墙钟继续无限增长
  const frozenAtMs = !pausable && runLoop ? Date.parse(runLoop.pause?.since || runLoop.updatedAt || '') : NaN
  const effectiveNow = Number.isFinite(frozenAtMs) ? frozenAtMs : now
  const startedAtMs = runLoop ? Date.parse(runLoop.budget.startedAt) : NaN
  const wallUsed = Number.isFinite(startedAtMs)
    ? Math.max(0, Math.floor((effectiveNow - startedAtMs) / 60_000)) + (runLoop?.budget.wallResetBase ?? 0)
    : 0
  const proposed = decisions.filter((decision) => decision.status === 'proposed')
  const history = decisions.filter((decision) => decision.status !== 'proposed')

  // 战略层摘要（一个数 + 一句话）：纯函数内核 + 渲染端 t() 注入（与 verification-guidance 薄壳同口径）。
  // pendingHumanSummary 本批由待人工暂停的 detail 派生；主进程后续批次可在账本内提供专用字段。
  const summaryTr: RunSummaryTranslate = (key, params) => t(key, params)
  const summary = runLoop ? buildRunSummary({
    wave: runLoop.wave,
    covered: runLoop.closurePlan?.metCount ?? null,
    total: runLoop.closurePlan?.totalCount ?? null,
    stale: null,
    forecast: forecast ?? null,
    closurePlan: runLoop.closurePlan ?? null,
    loopState: runLoop.state,
    pendingHumanSummary: runLoop.pause?.kind === 'human' ? runLoop.pause.detail.trim() || null : null,
    budgetWarning: null
  }, summaryTr) : null
  // 预算警示：平时隐藏，任一维度 used/max > 80% 才浮现；超限 (>=100%) 明确报已超限，无预测时不误报"预计够"。
  const budgetWarning = runLoop ? computeBudgetWarning(runLoop.budget, forecast ?? null, effectiveNow) : null
  const budgetWarningExceeded = Boolean(budgetWarning && budgetWarning.max > 0 && budgetWarning.used >= budgetWarning.max)
  const budgetWarningText = (() => {
    if (!budgetWarning) return null
    const dimension = t(BUDGET_DIM_LABEL_KEYS[budgetWarning.dimension])
    const percent = budgetWarning.max > 0 ? Math.round((budgetWarning.used / budgetWarning.max) * 100) : 0
    const used = Math.round(budgetWarning.used).toLocaleString()
    const max = Math.round(budgetWarning.max).toLocaleString()
    if (budgetWarningExceeded) {
      return t('verifRun.loop.summary.budgetExceeded', { dimension, percent, used, max })
    }
    const binding = forecast?.binding ?? 'unknown'
    if (binding === 'insufficient') {
      return t('verifRun.loop.summary.budgetWarning', { dimension, percent, used, max, verdict: t('verifRun.loop.summary.budgetShort') })
    }
    if (binding === 'sufficient' || binding === 'tight') {
      return t('verifRun.loop.summary.budgetWarning', { dimension, percent, used, max, verdict: t('verifRun.loop.summary.budgetEnough') })
    }
    return t('verifRun.loop.summary.budgetWarningNoForecast', { dimension, percent, used, max })
  })()

  const run = async (key: 'pause' | 'stop', action: () => Promise<void>): Promise<void> => {
    setBusy(key)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(t('verifRun.loop.actionFailed', { error: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(null)
    }
  }

  return <section className="rounded-card border border-line bg-surface p-4 shadow-card">
    <div className="flex items-center gap-2">
      <Repeat size={15} className="text-muted" />
      <h3 className="text-sm font-semibold text-fg">{t('verifRun.loop.title')}</h3>
      <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${stateMeta.cls}`}>{t(stateMeta.labelKey)}</span>
      {projectId && <button
        type="button"
        disabled={policyBusy}
        onClick={() => void togglePolicyMode()}
        title={t('verifRun.loop.policySwitchHint')}
        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${policyMode === 'smart-default' ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'}`}
      >
        {t(policyMode === 'smart-default' ? 'verifRun.loop.policyBadgeSmart' : 'verifRun.loop.policyBadgeAdvisor')}
      </button>}
      {runLoop?.updatedAt && <span className="ml-auto text-[10px] text-faint">{t('verifRun.batch.updatedAt', { time: formatVerifTimestamp(runLoop.updatedAt) })}</span>}
    </div>

    {!runLoop ? <p className="mt-3 rounded-xl border border-dashed border-line-strong p-4 text-center text-xs text-muted">{t('verifRun.loop.empty')}</p> : <>
      {summary && <div className="mt-3 rounded-xl border border-line bg-subtle px-3 py-2.5">
        <div className="text-sm font-semibold text-fg">{summary.coverageText}</div>
        <p className={`mt-0.5 text-xs leading-5 ${SUMMARY_TONE_CLS[summary.tone]}`}>{summary.headline}</p>
        {summary.forecastNote && <p className="mt-0.5 text-[10px] text-faint">{summary.forecastNote}</p>}
      </div>}

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="font-medium text-fg">
          {runLoop.wave ? t('verifRun.loop.wave', { wave: runLoop.wave }) : t('verifRun.loop.waveNone')}
        </span>
        <span className="text-muted">{t('verifRun.loop.beat', { n: runLoop.beat })}</span>
      </div>

      <div className="mt-2">
        <div className="text-[11px] font-medium text-muted">{t('verifRun.loop.currentTitle')}</div>
        {runLoop.current ? <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="font-mono text-fg">{runLoop.current.kind || '—'}</span>
          {runLoop.current.actionId && <span className="font-mono text-[11px] text-muted">{runLoop.current.actionId}</span>}
          <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${DECISION_SOURCE_META[runLoop.current.source].cls}`}>{t(DECISION_SOURCE_META[runLoop.current.source].labelKey)}</span>
          {runLoop.current.sessionName && <span className="font-mono text-[10px] text-faint">{t('verifRun.loop.sessionLabel', { name: runLoop.current.sessionName })}</span>}
          {runLoop.current.dispatchedAt && <span className="text-[10px] text-faint">{t('verifRun.batch.dispatchedAt', { time: formatVerifTimestamp(runLoop.current.dispatchedAt) })}</span>}
        </div> : <p className="mt-1 text-[11px] text-faint">{t('verifRun.loop.noCurrent')}</p>}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <BudgetBar label={t('verifRun.loop.beatsBudget')} used={runLoop.budget.beats} max={runLoop.budget.maxBeats} />
        <BudgetBar label={t('verifRun.loop.tokensBudget')} used={Math.round(runLoop.budget.tokensUsed)} max={runLoop.budget.maxTokens} />
        <BudgetBar label={t('verifRun.loop.wallBudget')} used={wallUsed} max={runLoop.budget.maxWallMinutes} suffix={t('verifRun.loop.minutesSuffix')} />
      </div>

      {budgetWarningText && <div className={`mt-2.5 rounded-xl border px-3 py-1.5 text-[11px] ${budgetWarningExceeded ? 'border-danger-border bg-danger-soft text-danger' : 'border-warning-border bg-warning-soft text-warning'}`}>
        {budgetWarningText}
      </div>}

      {runLoop.pause && <div className={`mt-3 rounded-xl border p-3 ${runLoop.pause.kind === 'breaker' ? 'border-danger-border bg-danger-soft' : 'border-warning-border bg-warning-soft'}`}>
        <div className={`text-[11px] font-semibold ${runLoop.pause.kind === 'breaker' ? 'text-danger' : 'text-warning'}`}>
          {runLoop.pause.kind === 'breaker' ? t('verifRun.loop.pauseBreakerTitle') : t('verifRun.loop.pauseHumanTitle')}
          {runLoop.pause.reason && <span className="ml-2 font-mono font-normal">{runLoop.pause.reason}</span>}
        </div>
        {runLoop.pause.detail && <p className="mt-1 text-xs text-fg-secondary">{runLoop.pause.detail}</p>}
        {runLoop.pause.pendingItems.length > 0 && <div className="mt-1.5">
          <div className="text-[10px] font-medium text-muted">{t('verifRun.loop.pendingTitle')}</div>
          <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-[11px] text-fg-secondary">
            {runLoop.pause.pendingItems.map((item, index) => <li key={index}>{item}</li>)}
          </ul>
        </div>}
        {runLoop.pause.since && <p className="mt-1 text-[10px] text-faint">{t('verifRun.loop.pauseSince', { time: formatVerifTimestamp(runLoop.pause.since) })}</p>}
      </div>}

      {runLoop.lastBeats.length > 0 && <div className="mt-3">
        <div className="text-[11px] font-medium text-muted">{t('verifRun.loop.beatsTitle')}</div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {runLoop.lastBeats.map((entry, index) => <span
            key={`${entry.beat}-${index}`}
            title={`#${entry.beat} ${entry.summary}${entry.verdict ? ` · ${entry.verdict}` : ''}`}
            className="inline-flex items-center gap-1 rounded-md border border-line bg-subtle px-1.5 py-0.5 text-[10px] text-fg-secondary"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${entry.advanced ? 'bg-success-indicator' : 'bg-line-strong'}`} />
            #{entry.beat}
          </span>)}
        </div>
      </div>}
    </>}

    <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
      {startable && <button type="button" onClick={() => setDialogMode('start')} className="inline-flex items-center gap-1.5 rounded-lg bg-success-solid px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">
        <Play size={13} />{t('verifRun.loop.start')}
      </button>}
      {restartable && <button type="button" onClick={() => setDialogMode('start')} className="inline-flex items-center gap-1.5 rounded-lg bg-success-solid px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">
        <Play size={13} />{t('verifRun.loop.restart')}
      </button>}
      {pausable && <button type="button" onClick={() => void run('pause', onPause)} disabled={busy !== null || pausePending} className="inline-flex items-center gap-1.5 rounded-lg border border-warning-border bg-surface px-3 py-1.5 text-xs font-medium text-warning hover:bg-warning-soft disabled:opacity-50">
        <OctagonPause size={13} />{t(pausePending ? 'verifRun.loop.pausePending' : 'verifRun.loop.pause')}
      </button>}
      {resumable && <button type="button" onClick={() => setDialogMode('resume')} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-lg border border-success-border bg-surface px-3 py-1.5 text-xs font-medium text-success hover:bg-success-soft disabled:opacity-50">
        <Play size={13} />{t('verifRun.loop.resume')}
      </button>}
      {(pausable || resumable) && <button type="button" onClick={() => void run('stop', onStop)} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-lg border border-danger-border bg-surface px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger-soft disabled:opacity-50">
        <Square size={13} />{t('verifRun.loop.stop')}
      </button>}
    </div>
    {error && <p className="mt-2 rounded-xl border border-danger-border bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>}

    <div className="mt-3 border-t border-line pt-3">
      <div className="text-[11px] font-medium text-muted">{t('verifRun.loop.decisionsTitle')}</div>
      {policyMode === 'smart-default' && autoRecords.length > 0 && <div className="mt-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-emerald-800">{t('verifRun.loop.autoSummary', { count: activeAutoCount })}</span>
          <button type="button" onClick={() => setShowAutoRecords((v) => !v)} className="rounded border border-emerald-300 bg-white px-2 py-0.5 text-[10px] text-emerald-700 hover:bg-emerald-100">
            {t('verifRun.loop.autoExpand')}
          </button>
        </div>
        <p className="mt-1 text-[10px] text-emerald-700/80">{t('verifRun.loop.autoPolicyHint')}</p>
        {showAutoRecords && <ul className="mt-2 space-y-1 border-t border-emerald-200 pt-1.5">
          {autoRecords.map((record) => <li key={record.dedupeKey} className={`flex flex-wrap items-center justify-between gap-2 rounded px-2 py-1 ${record.revokedAt ? 'bg-subtle text-muted' : 'bg-white text-fg'}`}>
            <div className="min-w-0 flex-1">
              <span className="line-clamp-1">{record.summary || record.selectedOptionLabel || record.dedupeKey}</span>
              <span className="ml-1 text-[10px] text-muted">
                {t('verifRun.loop.autoReuseCount', { count: record.reuseCount })}
                {record.revokedAt ? ` · ${t('verifRun.loop.autoRevoked')}` : ''}
              </span>
            </div>
            {!record.revokedAt && <button type="button" disabled={revokingKey === record.dedupeKey} onClick={() => void revokeAutoRecord(record.dedupeKey)} className="shrink-0 rounded border border-line px-2 py-0.5 text-[10px] text-fg-secondary hover:bg-hover disabled:opacity-50">
              {t('verifRun.loop.autoRevoke')}
            </button>}
          </li>)}
        </ul>}
      </div>}
      <div className="mt-1.5 space-y-2">
        {proposed.map((decision) => <ProposedDecisionCard key={decision.id || `${decision.createdAt}-${decision.action.prompt}`} decision={decision} onDecide={onDecide} />)}
        {proposed.length === 0 && <p className="rounded-xl border border-dashed border-line-strong px-3 py-2.5 text-center text-[11px] text-faint">{t('verifRun.loop.proposedEmpty')}</p>}
      </div>
      {history.length > 0 && <details className="mt-2 rounded-xl border border-line bg-subtle">
        <summary className="cursor-pointer px-3 py-1.5 text-[11px] font-medium text-fg-secondary hover:bg-hover">{t('verifRun.loop.historyTitle', { count: history.length })}</summary>
        <div className="divide-y divide-line border-t border-line">
          {history.map((decision) => {
            const source = DECISION_SOURCE_META[decision.source]
            return <div key={decision.id || `${decision.createdAt}-${decision.action.prompt}`} className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5 text-[11px]">
              <span className="font-mono text-fg-secondary">{decision.id || '—'}</span>
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${source.cls}`}>{t(source.labelKey)}</span>
              {decision.approval?.actorType === 'auto-policy' && <span title={decision.approval.ruleId} className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">{t('verifRun.loop.autoPolicyBadge')}</span>}
              {decision.action.actionId && <span className="font-mono text-[10px] text-muted">{decision.action.actionId}</span>}
              {decision.outcome
                ? <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${OUTCOME_META[decision.outcome].cls}`}>{t(OUTCOME_META[decision.outcome].labelKey)}</span>
                : <span className="rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-semibold text-muted">{t('verifRun.loop.outcome.none')}</span>}
              <span className="min-w-0 flex-1 truncate text-muted" title={decision.rationale || decision.action.prompt}>{decision.rationale || decision.action.prompt}</span>
              {decision.createdAt && <span className="shrink-0 text-[10px] text-faint">{formatVerifTimestamp(decision.createdAt)}</span>}
            </div>
          })}
        </div>
      </details>}
    </div>

    {dialogMode !== null && <BudgetDialog
      mode={dialogMode}
      initialDecisionPolicy={runLoop?.decisionPolicy ?? policyMode}
      initial={runLoop ? {
        maxBeats: runLoop.budget.maxBeats,
        maxTokens: runLoop.budget.maxTokens,
        maxWallMinutes: runLoop.budget.maxWallMinutes,
        noProgressLimit: runLoop.budget.noProgressLimit
      } : undefined}
      consumption={dialogMode === 'resume' && runLoop ? {
        beats: runLoop.budget.beats,
        tokensUsed: Math.round(runLoop.budget.tokensUsed),
        elapsedMinutes: wallUsed
      } : null}
      onSubmit={dialogMode === 'resume' ? onResume : onStart}
      onStop={onStop}
      onClose={() => setDialogMode(null)}
    />}
  </section>
}
