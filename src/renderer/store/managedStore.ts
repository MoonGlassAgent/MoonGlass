/**
 * 一键托管运行状态（zustand）
 *
 * 托管循环由主进程 ManagedRunService 执行，渲染端仅订阅运行快照。
 * 该状态供项目列表页卡片显示「托管中」徽标；应用重启后托管转为 interrupted。
 */

import { create } from 'zustand'
import type { Phase } from '@shared/types'
import type { ManagedRunSnapshot } from '@shared/managed-run'

export interface ManagedRunInfo {
  running: boolean
  /** 当前执行到的阶段（循环推进时更新） */
  phase?: Phase
  /** 托管终点阶段 */
  targetPhase: Phase
  startedAt: string
}

interface ManagedState {
  byProject: Record<string, ManagedRunInfo>
  start: (projectId: string, targetPhase: Phase) => void
  setPhase: (projectId: string, phase: Phase) => void
  finish: (projectId: string) => void
  applySnapshot: (snapshot: ManagedRunSnapshot) => void
}

export const useManagedStore = create<ManagedState>((set) => ({
  byProject: {},
  start: (projectId, targetPhase) => set((state) => ({
    byProject: { ...state.byProject, [projectId]: { running: true, targetPhase, startedAt: new Date().toISOString() } }
  })),
  setPhase: (projectId, phase) => set((state) => {
    const current = state.byProject[projectId]
    if (!current) return state
    return { byProject: { ...state.byProject, [projectId]: { ...current, phase } } }
  }),
  finish: (projectId) => set((state) => {
    if (!(projectId in state.byProject)) return state
    const next = { ...state.byProject }
    delete next[projectId]
    return { byProject: next }
  }),
  applySnapshot: (snapshot) => set((state) => {
    const next = { ...state.byProject }
    if (snapshot.running) {
      next[snapshot.projectId] = {
        running: true,
        phase: snapshot.currentPhase,
        targetPhase: snapshot.endPhase,
        startedAt: snapshot.startedAt
      }
    } else delete next[snapshot.projectId]
    return { byProject: next }
  })
}))
