/**
 * 一键托管运行状态（zustand）
 *
 * 托管循环由 WorkspacePage 在渲染进程内编排，离开工作区后循环仍继续执行。
 * 该状态提升到模块级 store，供项目列表页卡片显示「托管中」徽标；
 * 应用重启后托管循环随之终止，状态不持久化，语义一致。
 */

import { create } from 'zustand'
import type { Phase } from '@shared/types'

export interface ManagedRunInfo {
  running: boolean
  /** 当前执行到的阶段（循环推进时更新） */
  phase?: Phase
  /** 托管终点阶段 */
  targetPhase: Phase
  startedAt: string
  /** 是否已收到停止请求（跨组件重挂载共享，切离再切回后仍可停止后台循环） */
  stopRequested?: boolean
}

interface ManagedState {
  byProject: Record<string, ManagedRunInfo>
  start: (projectId: string, targetPhase: Phase) => void
  setPhase: (projectId: string, phase: Phase) => void
  requestStop: (projectId: string) => void
  isStopRequested: (projectId: string) => boolean
  finish: (projectId: string) => void
}

export const useManagedStore = create<ManagedState>((set, get) => ({
  byProject: {},
  start: (projectId, targetPhase) => set((state) => ({
    byProject: { ...state.byProject, [projectId]: { running: true, targetPhase, startedAt: new Date().toISOString(), stopRequested: false } }
  })),
  setPhase: (projectId, phase) => set((state) => {
    const current = state.byProject[projectId]
    if (!current) return state
    return { byProject: { ...state.byProject, [projectId]: { ...current, phase } } }
  }),
  requestStop: (projectId) => set((state) => {
    const current = state.byProject[projectId]
    if (!current) return state
    return { byProject: { ...state.byProject, [projectId]: { ...current, stopRequested: true } } }
  }),
  isStopRequested: (projectId) => Boolean(get().byProject[projectId]?.stopRequested),
  finish: (projectId) => set((state) => {
    if (!(projectId in state.byProject)) return state
    const next = { ...state.byProject }
    delete next[projectId]
    return { byProject: next }
  })
}))
