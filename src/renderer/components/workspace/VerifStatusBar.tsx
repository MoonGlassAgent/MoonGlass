import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, RefreshCw } from 'lucide-react'
import { VerificationGuideCard } from '../../components/VerificationGuideCard'
import { WorkbenchConclusion } from '../../components/WorkbenchConclusion'
import type { VerificationWorkbenchSnapshot } from '@shared/verification-workbench'
import { GlossaryTip } from '../../components/GlossaryTip'
import { deriveVerificationActions, deriveVerificationSteps, type GuidanceState } from '../../verification-guidance'
import { useTranslation } from '../../i18n'
import { RUN_LOOP_ACTIVE_STATES, WAVE_GLOSSARY_KEYS } from './workspace-types.ts'
export function VerifStatusBar({ projectId, agentStreaming, refreshKey, onAction, onPlanEnv, onBasic, onCorner, onSignoff }: { projectId: string; agentStreaming: boolean; refreshKey?: string; onAction: (prompt: string) => void; onPlanEnv: () => void; onBasic: () => void; onCorner: () => void; onSignoff: () => void }): React.JSX.Element {
  const { t } = useTranslation()
  const [state, setState] = useState<GuidanceState | null>(null)
  // 验证结论快照（P1）：主进程侧核对当前 RTL 版本与证据文件，与向导卡共用同一次重载
  const [conclusion, setConclusion] = useState<VerificationWorkbenchSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  // 防重入：进行中的加载不重复进入，期间到达的变更推送合并为一次尾随重载
  const loadingRef = useRef(false)
  const pendingReloadRef = useRef(false)
  const load = useCallback(async () => {
    if (loadingRef.current) { pendingReloadRef.current = true; return }
    loadingRef.current = true
    setLoading(true)
    let data: GuidanceState | null = null
    try {
      data = await window.moonglass.fs.readJson(projectId, 'verification/intelligence/verification-posture.json') as GuidanceState | null
      // posture 是机器可读快照；被 Agent 覆盖成摘要时会缺失 verificationIntents，回退到完整 state.json
      if (data && !Array.isArray(data.verificationIntents)) data = null
    } catch { data = null }
    if (!data) {
      try { data = await window.moonglass.fs.readJson(projectId, 'verification/intelligence/verification-state.json') as GuidanceState | null } catch { data = null }
    }
    setState(data)
    // 结论快照单独取：IPC 失败时置 null（界面显示"暂不可用"），与"尚未生成"区分
    try {
      setConclusion(await window.moonglass.fs.verificationWorkbench(projectId))
    } catch { setConclusion(null) }
    loadingRef.current = false
    setLoading(false)
    if (pendingReloadRef.current) { pendingReloadRef.current = false; void load() }
  }, [projectId])
  useEffect(() => { void load() }, [load, refreshKey])
  const steps = useMemo(() => deriveVerificationSteps(state), [state])
  const actions = useMemo(() => state ? deriveVerificationActions(state) : [], [state])
  return <div className="mt-3 border-t border-line pt-3">
    <div className="flex items-center gap-3">
      <span className="shrink-0 text-xs font-medium text-muted">{t('workspace.verifBar.statusLabel')}</span>
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">{steps.map((step, index) => <div key={step.id} className="flex min-w-0 items-center gap-1.5"><span title={`${step.label}：${step.detail}`} className={`flex min-w-0 items-center gap-1 rounded px-2 py-1 text-[10px] ${step.status === 'completed' ? 'bg-success-soft text-success' : step.status === 'blocked' ? 'bg-danger-soft text-danger' : step.status === 'running' ? 'bg-warning-soft text-warning' : 'bg-subtle text-faint'}`}><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${step.status === 'completed' ? 'bg-success-indicator' : step.status === 'blocked' ? 'bg-danger-indicator' : step.status === 'running' ? 'bg-warning-indicator' : 'bg-line-strong'}`} />{WAVE_GLOSSARY_KEYS[step.id] ? <GlossaryTip tip={t(WAVE_GLOSSARY_KEYS[step.id])} className="truncate">{step.label}</GlossaryTip> : <span className="truncate">{step.label}</span>}</span>{index < steps.length - 1 && <ArrowRight size={10} className="shrink-0 text-faint" />}</div>)}</div>
      <button onClick={() => void load()} disabled={loading} className="rounded border border-line p-1.5 text-faint hover:text-fg-secondary" title={t('workspace.verifBar.refresh')}><RefreshCw size={12} className={loading ? 'animate-spin' : ''} /></button>
    </div>
    {/* 验证向导卡：当前目标/进展/主行动/预期产出/次要行动；波段按钮降权进“专家操作”折叠区（prompt 逻辑不变） */}
    <VerificationGuideCard steps={steps} actions={actions} streaming={agentStreaming} onAction={onAction}
      expertLabel={t('workspace.verifBar.expertActions')} expertHint={t('workspace.verifBar.expertActionsHint')}
      expertActions={<div className="flex overflow-hidden rounded border border-line bg-surface">
        <button onClick={onPlanEnv} disabled={agentStreaming} title={t('workspace.verifBar.planEnvTitle')} className="border-r border-line px-2.5 py-1.5 text-xs text-accent hover:bg-accent-soft disabled:opacity-50">{t('workspace.verifBar.planEnv')}</button>
        <button onClick={onBasic} disabled={agentStreaming} title={t('workspace.verifBar.basicTitle')} className="border-r border-line px-2.5 py-1.5 text-xs text-warning hover:bg-warning-soft disabled:opacity-50">{t('workspace.verifBar.basic')}</button>
        <button onClick={onCorner} disabled={agentStreaming} title={t('workspace.verifBar.cornerTitle')} className="border-r border-line px-2.5 py-1.5 text-xs text-violet hover:bg-violet-soft disabled:opacity-50">{t('workspace.verifBar.corner')}</button>
        <button onClick={onSignoff} disabled={agentStreaming} title={t('workspace.verifBar.signoffTitle')} className="px-2.5 py-1.5 text-xs text-success hover:bg-success-soft disabled:opacity-50">{t('workspace.verifBar.signoff')}</button>
      </div>} />
    {/* 验证结论（P1）：条款计数（记录通过 vs 当前有效通过）+ 证据有效性 + 签核状态；
        只读投影，缺评估/证据过期时显示"未确认"而非绿色就绪 */}
    <WorkbenchConclusion snapshot={conclusion} />
  </div>
}

/** 漂移提醒的 localStorage 确认键：含 projectId + 阶段 + completedAt 指纹。
 *  阶段未来重新完成后再被删除时 completedAt 变化，会重新提醒；同一状态不重复弹。 */