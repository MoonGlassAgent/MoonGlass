import { PHASE_ORDER, type ChipProject, type Phase, type ProjectSessionActivity } from '@shared/types'
import type { ExternalAgentInterruptView } from '@shared/external-agent'
import { phaseLabel, t } from '../../i18n'

export type AttentionItemKind = 'decision' | 'loop-decision' | 'interrupt' | 'blocked-phase' | 'change-pending'

export interface AttentionInboxItem {
  key: string
  kind: AttentionItemKind
  projectId: string
  projectName: string
  title: string
  detail?: string
  phase?: Phase
  sessionName?: string
  count?: number
  severity: 'high' | 'warning'
  targetTab: 'chat' | 'verifrun'
}

export interface AttentionInboxSources {
  projects: readonly ChipProject[]
  activityByProject: Record<string, ProjectSessionActivity | undefined>
  interrupts?: readonly Pick<ExternalAgentInterruptView, 'id' | 'projectId' | 'title' | 'humanSummary' | 'status' | 'phase'>[]
}

const KIND_ORDER: Record<AttentionItemKind, number> = {
  interrupt: 0,
  decision: 1,
  'loop-decision': 2,
  'blocked-phase': 3,
  'change-pending': 4
}

/** 跨项目聚合待人处理项并按优先级稳定排序（中断 → 会话决策 → 循环提案 → 阶段阻断 → 未确认变更） */
export function collectAttentionInboxItems(sources: AttentionInboxSources): AttentionInboxItem[] {
  const projectById = new Map(sources.projects.map((project) => [project.id, project]))
  const items: AttentionInboxItem[] = []

  for (const project of sources.projects) {
    const activity = sources.activityByProject[project.id]
    const pending = activity?.pendingActions
    if (pending) {
      if (pending.decisionRequests > 0) {
        items.push({
          key: `${project.id}:decision`,
          kind: 'decision',
          projectId: project.id,
          projectName: project.name,
          title: pending.titles[0] || t('stage4.inbox.kinds.decision'),
          detail: pending.titles.length > 1 ? pending.titles.slice(1, 4).join('；') : undefined,
          count: pending.decisionRequests,
          severity: 'warning',
          targetTab: 'chat'
        })
      }
      if (pending.loopDecisions > 0) {
        items.push({
          key: `${project.id}:loop-decision`,
          kind: 'loop-decision',
          projectId: project.id,
          projectName: project.name,
          title: pending.titles[pending.decisionRequests] || pending.titles[0] || t('stage4.inbox.kinds.loopDecision'),
          count: pending.loopDecisions,
          severity: 'warning',
          targetTab: 'verifrun'
        })
      }
    }

    for (const phase of PHASE_ORDER) {
      const state = project.phases[phase]
      if (!state) continue
      if (state.status === 'blocked') {
        items.push({
          key: `${project.id}:${phase}:blocked`,
          kind: 'blocked-phase',
          projectId: project.id,
          projectName: project.name,
          phase,
          title: `${phaseLabel(phase)} · ${t('stage4.inbox.kinds.blockedPhase')}`,
          severity: 'high',
          targetTab: 'chat'
        })
      }
      if (state.changeNotice?.status === 'pending') {
        items.push({
          key: `${project.id}:${phase}:change`,
          kind: 'change-pending',
          projectId: project.id,
          projectName: project.name,
          phase,
          detail: state.changeNotice.reason,
          title: `${phaseLabel(phase)} · ${t('stage4.inbox.kinds.changePending')}`,
          severity: 'warning',
          targetTab: 'chat'
        })
      }
    }
  }

  for (const interrupt of sources.interrupts ?? []) {
    if (interrupt.status !== 'pending' && interrupt.status !== 'escalated-to-human') continue
    const projectName = projectById.get(interrupt.projectId)?.name ?? interrupt.projectId
    items.push({
      key: `${interrupt.projectId}:interrupt:${interrupt.id}`,
      kind: 'interrupt',
      projectId: interrupt.projectId,
      projectName,
      title: interrupt.title,
      detail: interrupt.humanSummary,
      phase: interrupt.phase,
      severity: 'high',
      targetTab: 'chat'
    })
  }

  return items.sort((a, b) => {
    const kindDiff = KIND_ORDER[a.kind] - KIND_ORDER[b.kind]
    if (kindDiff !== 0) return kindDiff
    if (a.severity !== b.severity) return a.severity === 'high' ? -1 : 1
    const projDiff = a.projectName.localeCompare(b.projectName)
    if (projDiff !== 0) return projDiff
    const aPhase = a.phase ? PHASE_ORDER.indexOf(a.phase) : -1
    const bPhase = b.phase ? PHASE_ORDER.indexOf(b.phase) : -1
    if (aPhase !== bPhase) return aPhase - bPhase
    return a.key.localeCompare(b.key)
  })
}
