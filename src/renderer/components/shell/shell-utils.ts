import type { ChipProject, Phase, ProjectSessionActivity } from '@shared/types'
import { isSharedDesignPhase } from '@shared/workflow-pack'
import type { ManagedRunInfo } from '../../store/managedStore'
import { t, type MessageKey } from '../../i18n'
import type { RightCanvasMode, VerifStageView } from '../../store/workbenchLayoutStore'
import { RUN_LOOP_ACTIVE_STATES, type VerifRunData } from '../workspace/workspace-types'

export const LAST_PROJECT_STORAGE_KEY = 'moonglass:v2-last-project'

export interface RailSessionSummary {
  name: string
  label: string
  file: string
  messageCount: number
  modelLabel: string
  selectedModel: { providerId: string; modelId: string } | null
  isActive: boolean
  isRunning: boolean
  pendingDecisions?: number
}

export function isBatchSessionName(name: string): boolean {
  return name.includes('--batch-') || name.includes('--fix-') || name.includes('--sub-')
}

/** 与服务端 sessionBelongsToPhase 对齐：'main' 为当前阶段主会话别名，支持 shared-design（phase-design）与按阶段前缀 */
export function sessionBelongsToPhaseClient(sessionName: string, phase: Phase): boolean {
  if (sessionName === 'main') return true
  const mainLogicalName = `phase-${phase.toLowerCase()}`
  if (sessionName === mainLogicalName || sessionName.startsWith(`${mainLogicalName}--`)) return true
  if (isSharedDesignPhase(phase) && (sessionName === 'phase-design' || sessionName.startsWith('phase-design--'))) {
    return true
  }
  return false
}

export function partitionProjectSessions<T extends { name: string }>(
  sessions: readonly T[],
  phase: Phase
): { user: T[]; system: T[] } {
  const currentOnly = sessions.filter((session) => sessionBelongsToPhaseClient(session.name, phase))
  return {
    user: currentOnly.filter((session) => !isBatchSessionName(session.name)),
    system: currentOnly.filter((session) => isBatchSessionName(session.name))
  }
}

export type ProjectIndicatorTone = 'running' | 'decision' | 'error' | 'idle'

export function resolveProjectIndicatorTone(
  project: ChipProject,
  activity?: ProjectSessionActivity,
  managed?: ManagedRunInfo
): ProjectIndicatorTone {
  if ((activity?.interrupted?.length ?? 0) > 0 || project.phases[project.currentPhase]?.status === 'blocked') {
    return 'error'
  }
  const pending = (activity?.pendingActions?.decisionRequests ?? 0) + (activity?.pendingActions?.loopDecisions ?? 0)
  if (pending > 0) return 'decision'
  if (activity?.running || managed?.running) return 'running'
  return 'idle'
}

export function pendingActionCount(activity?: ProjectSessionActivity): number {
  return (activity?.pendingActions?.decisionRequests ?? 0) + (activity?.pendingActions?.loopDecisions ?? 0)
}

export function shouldShowContextHealth(percent: number | null | undefined): boolean {
  return typeof percent === 'number' && Number.isFinite(percent) && percent >= 70
}

export type ContextUsageTone = 'normal' | 'warning' | 'danger'

/** 会话上下文占用状态色阶：<70% 常驻中性展示，70%~89% 预警，>=90% 危险 */
export function resolveContextUsageTone(percent: number | null | undefined): ContextUsageTone {
  if (typeof percent !== 'number' || !Number.isFinite(percent)) return 'normal'
  if (percent >= 90) return 'danger'
  if (percent >= 70) return 'warning'
  return 'normal'
}

export interface ShortcutEventLike {
  key: string
  metaKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
  target?: EventTarget | null
  defaultPrevented?: boolean
}

export type ShellShortcutAction = 'toggle-left-rail' | 'toggle-maximize' | 'escape-canvas' | 'open-command-palette' | null

export function isEditableTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== 'string') return false
  const element = target as HTMLElement
  const tag = element.tagName.toUpperCase()
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(element.isContentEditable)
}

export function hasOpenModalDialog(): boolean {
  if (typeof document === 'undefined') return false
  return Boolean(document.querySelector('[role="dialog"][aria-modal="true"], [role="dialog"]'))
}

export function resolveShellShortcut(
  event: ShortcutEventLike,
  options?: { modalOpen?: boolean }
): ShellShortcutAction {
  if (event.defaultPrevented) return null
  const mod = Boolean(event.metaKey || event.ctrlKey)
  const key = event.key.toLowerCase()
  // Cmd/Ctrl+K 在输入框内也直接唤起命令面板
  if (mod && !event.altKey && !event.shiftKey && key === 'k') return 'open-command-palette'
  if (mod && !event.altKey && !event.shiftKey && key === 'b') return 'toggle-left-rail'
  if (mod && !event.altKey && !event.shiftKey && (event.key === '.' || event.key === '·')) return 'toggle-maximize'
  if (event.key === 'Escape' && !mod && !event.altKey) {
    if (options?.modalOpen || isEditableTarget(event.target)) return null
    return 'escape-canvas'
  }
  return null
}

export function resolveEscapeCanvasAction(
  mode: RightCanvasMode,
  pinned: boolean
): 'unmaximize' | 'hide' | null {
  if (mode === 'maximized') return 'unmaximize'
  if (mode === 'split' && !pinned) return 'hide'
  return null
}

/** 最大化仅通过 CSS hidden 隐藏中间对话列（WorkbenchShell 保持挂载同一 Outlet DOM） */
export function isConversationColumnHidden(mode: RightCanvasMode): boolean {
  return mode === 'maximized'
}

/** Agent 请求自动唤起画布时的护注意力判定：用户处于最大化态时不强行切换 Tab/抢焦点 */
export function shouldAutoOpenPresentedPanel(mode: RightCanvasMode): boolean {
  return mode !== 'maximized'
}

export interface WorkbenchCanvasBridgeInput {
  activeProjectId: string | null
  workflowProjectId?: string
  workflowPhase?: Phase
  mainTab: string
  activeFilePath?: string
  activeFileRevealKey?: number
}

export type WorkbenchCanvasBridgeTarget =
  | { plugin: 'files'; path: string }
  | { plugin: 'verifrun' }

/** 仅当桥接签名变化时产出打开目标；切回 chat 或离开当前项目工作流时重置签名 */
export function resolveWorkbenchCanvasBridge(
  input: WorkbenchCanvasBridgeInput,
  previousSignature: string | null
): { signature: string | null; target: WorkbenchCanvasBridgeTarget | null } {
  if (input.mainTab === 'chat') return { signature: null, target: null }
  if (!input.activeProjectId || input.workflowProjectId !== input.activeProjectId) {
    return { signature: null, target: null }
  }
  const signature = JSON.stringify([
    input.activeProjectId,
    input.mainTab,
    input.activeFilePath ?? null,
    input.activeFileRevealKey ?? null
  ])
  if (signature === previousSignature) return { signature, target: null }
  if (input.mainTab === 'verifrun' && input.workflowPhase === 'VERIF') {
    return { signature, target: { plugin: 'verifrun' } }
  }
  if (input.activeFilePath && input.mainTab === input.activeFilePath) {
    return { signature, target: { plugin: 'files', path: input.mainTab } }
  }
  return { signature: previousSignature, target: null }
}

export function formatContextTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`
  return String(value)
}

export function resolvePluginTitle(titleKey: string, fallbackTitle?: string): string {
  const translated = t(titleKey as MessageKey)
  return translated === titleKey ? (fallbackTitle ?? titleKey) : translated
}

/**
 * 解析当前项目主工作区视图：
 * 非 VERIF 阶段固定展示对话；VERIF 阶段默认优先展示验证运行中控台，并记忆用户的显式切换。
 */
export function resolveProjectStageView(
  projectId: string | null | undefined,
  phase: Phase | null | undefined,
  savedMap: Record<string, VerifStageView>
): VerifStageView {
  if (!projectId || phase !== 'VERIF') return 'chat'
  return savedMap[projectId] ?? 'verifrun'
}

export type VerifRunIndicatorTone = 'breaker' | 'decision' | 'running' | 'idle'

export interface VerifRunIndicator {
  tone: VerifRunIndicatorTone
  pendingDecisions: number
}

/** 汇总验证运行页实时指示状态（优先级：熔断 > 待决策/待人工 > 运行中/UT 进行中 > 空闲） */
export function resolveVerifRunIndicator(verifRunData: VerifRunData | null | undefined): VerifRunIndicator {
  const pendingDecisions = (verifRunData?.decisions ?? []).filter((decision) => decision.status === 'proposed').length
  const runLoop = verifRunData?.runLoop
  const batchLoop = verifRunData?.batchLoop
  const utActive = verifRunData?.ut?.active ?? 0

  if (runLoop?.state === 'paused-breaker' || batchLoop?.state === 'circuit-broken') {
    return { tone: 'breaker', pendingDecisions }
  }
  if (pendingDecisions > 0 || runLoop?.state === 'paused-human') {
    return { tone: 'decision', pendingDecisions }
  }
  if (
    (runLoop && RUN_LOOP_ACTIVE_STATES.includes(runLoop.state)) ||
    batchLoop?.state === 'running' ||
    utActive > 0
  ) {
    return { tone: 'running', pendingDecisions }
  }
  return { tone: 'idle', pendingDecisions }
}

function sameStringList(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  if (a === b) return true
  if (!a || !b || a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

/** activity 轮询浅比较：字段完全一致时返回 true，供 setState 复用旧引用。 */
export function sameSessionActivityMap(
  previous: Record<string, ProjectSessionActivity>,
  next: Record<string, ProjectSessionActivity>
): boolean {
  const keys = Object.keys(previous)
  if (keys.length !== Object.keys(next).length) return false
  for (const key of keys) {
    const a = previous[key]
    const b = next[key]
    if (!b || a.hasSession !== b.hasSession || a.running !== b.running) return false
    if (!sameStringList(a.runningSessions, b.runningSessions) || !sameStringList(a.interrupted, b.interrupted)) return false
    const pa = a.pendingActions
    const pb = b.pendingActions
    if (pa !== pb) {
      if (!pa || !pb || pa.decisionRequests !== pb.decisionRequests || pa.loopDecisions !== pb.loopDecisions) return false
      if (!sameStringList(pa.titles, pb.titles)) return false
    }
  }
  return true
}

/** 左栏会话列表浅比较：覆盖展示与选中态字段，selectedModel 按值比较。 */
export function sameRailSessionList(a: readonly RailSessionSummary[], b: readonly RailSessionSummary[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    const x = a[i]
    const y = b[i]
    if (!y) return false
    const mx = x.selectedModel
    const my = y.selectedModel
    const modelSame = mx === my || Boolean(mx && my && mx.providerId === my.providerId && mx.modelId === my.modelId)
    if (
      x.name !== y.name || x.label !== y.label || x.file !== y.file || x.messageCount !== y.messageCount
      || x.modelLabel !== y.modelLabel || x.isActive !== y.isActive || x.isRunning !== y.isRunning
      || x.pendingDecisions !== y.pendingDecisions || !modelSame
    ) return false
  }
  return true
}
