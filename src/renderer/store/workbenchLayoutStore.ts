/**
 * MoonGlass 2.0 工作台布局与右侧插件画布状态机（Zustand）
 *
 * 持久化键：moonglass:v2-layout
 */

import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'
import type { Phase } from '@shared/types'

export const WORKBENCH_KEEP_ALIVE_LIMIT = 3
export const LEFT_RAIL_MIN_WIDTH = 220
export const LEFT_RAIL_MAX_WIDTH = 360
export const LEFT_RAIL_DEFAULT_WIDTH = 260
export const RIGHT_CANVAS_MIN_WIDTH = 360
export const RIGHT_CANVAS_DEFAULT_WIDTH = 540
export const RIGHT_CANVAS_MAX_VIEWPORT_RATIO = 0.75

export type RightCanvasMode = 'hidden' | 'split' | 'maximized'
export type NonMaxCanvasMode = 'hidden' | 'split'
/** VERIF 阶段工作区主舞台视图：验证运行中控台 / 对话 */
export type VerifStageView = 'verifrun' | 'chat'

export interface CanvasTab {
  id: string
  pluginId: string
  title: string
  projectId: string | null
  params?: Record<string, unknown>
  pinned: boolean
  lastActiveAt: number
}

export interface ScopeLayoutSnapshot {
  openTabs: CanvasTab[]
  activeTabId: string | null
  rightCanvasMode: NonMaxCanvasMode
  rightCanvasPinned: boolean
  lastActiveAt: number
}

export interface OpenCanvasTabInput {
  pluginId: string
  title: string
  projectId?: string | null
  params?: Record<string, unknown>
  id?: string
  pinned?: boolean
  tabPinned?: boolean
  maximized?: boolean
}

interface WorkbenchLayoutData {
  leftRailCollapsed: boolean
  leftRailWidth: number
  rightCanvasMode: RightCanvasMode
  rightCanvasPinned: boolean
  rightCanvasWidth: number
  previousNonMaxMode: NonMaxCanvasMode
  openTabs: CanvasTab[]
  activeTabId: string | null
  keepAliveLimit: number
  scopeKey: string
  scopeSnapshots: Record<string, ScopeLayoutSnapshot>
  /** 按项目记忆 VERIF 阶段主区视图（默认优先展示验证运行） */
  verifStageViewByProject: Record<string, VerifStageView>
}

interface WorkbenchLayoutActions {
  setLeftRailCollapsed: (collapsed: boolean) => void
  toggleLeftRail: () => void
  setLeftRailWidth: (width: number) => void
  setRightCanvasWidth: (width: number, viewportWidth?: number) => void
  setRightCanvasPinned: (pinned: boolean) => void
  toggleRightCanvasPinned: () => void
  setVerifStageView: (projectId: string, view: VerifStageView) => void
  openTab: (input: OpenCanvasTabInput) => string
  activateTab: (tabId: string) => void
  closeTab: (tabId: string) => void
  closePluginTabs: (pluginId: string) => void
  setRightCanvasMode: (mode: NonMaxCanvasMode) => void
  toggleMaximize: () => void
  setMaximized: (maximized: boolean) => void
  hideCanvas: () => void
  closeCanvas: () => void
  /** 按“项目 × 阶段”切换右侧画布记忆；全局 Tab 跨作用域保留，预设默认不自动展开右栏 */
  switchScope: (
    projectId: string | null,
    phase?: Phase | null,
    presetTabs?: Array<{ pluginId: string; title: string; tabPinned?: boolean }>,
    options?: boolean | { autoOpenPreset?: boolean }
  ) => void
  switchProject: (projectId: string | null, phase?: Phase | null) => void
}

export type WorkbenchLayoutState = WorkbenchLayoutData & WorkbenchLayoutActions

const LAYOUT_STORAGE_KEY = 'moonglass:v2-layout'

function createMemoryStorage(): StateStorage {
  const store = new Map<string, string>()
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => { store.set(key, value) },
    removeItem: (key) => { store.delete(key) }
  }
}

function resolveStorage(): StateStorage {
  try {
    if (typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage) {
      const probeKey = '__moonglass_storage_probe__'
      globalThis.localStorage.setItem(probeKey, '1')
      globalThis.localStorage.removeItem(probeKey)
      return globalThis.localStorage
    }
  } catch {
    // localStorage 不可用时使用内存存储
  }
  return createMemoryStorage()
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

function viewportWidth(): number {
  return typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1440
}

export function makeScopeKey(projectId: string | null, phase?: Phase | null): string {
  return `${projectId ?? 'global'}::${phase ?? '*'}`
}

export function defaultCanvasTabId(pluginId: string, projectId: string | null): string {
  return `${pluginId}::${projectId ?? 'global'}`
}

let lastTimestamp = 0
function nextTimestamp(): number {
  const now = Date.now()
  lastTimestamp = now > lastTimestamp ? now : lastTimestamp + 1
  return lastTimestamp
}

function buildPresetTabs(
  presets: Array<{ pluginId: string; title: string; tabPinned?: boolean }>,
  projectId: string | null
): { tabs: CanvasTab[]; activeTabId: string | null } {
  const tabs = presets.map((preset) => ({
    id: defaultCanvasTabId(preset.pluginId, projectId),
    pluginId: preset.pluginId,
    title: preset.title,
    projectId,
    pinned: preset.tabPinned ?? true,
    lastActiveAt: nextTimestamp()
  }))
  return { tabs, activeTabId: tabs[0]?.id ?? null }
}

function mergeUniqueTabs(...groups: CanvasTab[][]): CanvasTab[] {
  const seen = new Set<string>()
  const merged: CanvasTab[] = []
  for (const group of groups) {
    for (const tab of group) {
      if (seen.has(tab.id)) continue
      seen.add(tab.id)
      merged.push(tab)
    }
  }
  return merged
}

export const useWorkbenchLayoutStore = create<WorkbenchLayoutState>()(
  persist(
    (set, get) => ({
      leftRailCollapsed: false,
      leftRailWidth: LEFT_RAIL_DEFAULT_WIDTH,
      rightCanvasMode: 'hidden',
      rightCanvasPinned: false,
      rightCanvasWidth: RIGHT_CANVAS_DEFAULT_WIDTH,
      previousNonMaxMode: 'hidden',
      openTabs: [],
      activeTabId: null,
      keepAliveLimit: WORKBENCH_KEEP_ALIVE_LIMIT,
      scopeKey: makeScopeKey(null, null),
      scopeSnapshots: {},
      verifStageViewByProject: {},

      setLeftRailCollapsed: (collapsed) => set({ leftRailCollapsed: collapsed }),
      toggleLeftRail: () => set((state) => ({ leftRailCollapsed: !state.leftRailCollapsed })),
      setLeftRailWidth: (width) =>
        set({ leftRailWidth: clamp(Math.round(width), LEFT_RAIL_MIN_WIDTH, LEFT_RAIL_MAX_WIDTH) }),
      setRightCanvasWidth: (width, viewport) => {
        const maxWidth = Math.max(RIGHT_CANVAS_MIN_WIDTH, Math.round((viewport ?? viewportWidth()) * RIGHT_CANVAS_MAX_VIEWPORT_RATIO))
        set({ rightCanvasWidth: clamp(Math.round(width), RIGHT_CANVAS_MIN_WIDTH, maxWidth) })
      },
      setRightCanvasPinned: (pinned) => set({ rightCanvasPinned: pinned }),
      toggleRightCanvasPinned: () => set((state) => ({ rightCanvasPinned: !state.rightCanvasPinned })),
      setVerifStageView: (projectId, view) =>
        set((state) => {
          if (!projectId || state.verifStageViewByProject[projectId] === view) return state
          return {
            verifStageViewByProject: {
              ...state.verifStageViewByProject,
              [projectId]: view
            }
          }
        }),

      openTab: (input) => {
        const projectId = input.projectId ?? null
        const tabId = input.id ?? defaultCanvasTabId(input.pluginId, projectId)
        set((state) => {
          const timestamp = nextTimestamp()
          const existing = state.openTabs.find((tab) => tab.id === tabId)
          const nextTabs = existing
            ? state.openTabs.map((tab) =>
                tab.id === tabId
                  ? {
                      ...tab,
                      title: input.title || tab.title,
                      params: input.params ? { ...tab.params, ...input.params } : tab.params,
                      pinned: input.tabPinned ?? tab.pinned,
                      lastActiveAt: timestamp
                    }
                  : tab
              )
            : [
                ...state.openTabs,
                {
                  id: tabId,
                  pluginId: input.pluginId,
                  title: input.title,
                  projectId,
                  ...(input.params ? { params: input.params } : {}),
                  pinned: input.tabPinned ?? true,
                  lastActiveAt: timestamp
                }
              ]

          let rightCanvasMode: RightCanvasMode = state.rightCanvasMode
          let previousNonMaxMode = state.previousNonMaxMode
          if (input.maximized === true) {
            previousNonMaxMode = state.rightCanvasMode === 'split'
              ? 'split'
              : state.rightCanvasMode === 'maximized'
                ? state.previousNonMaxMode
                : 'split'
            rightCanvasMode = 'maximized'
          } else if (rightCanvasMode === 'hidden') {
            rightCanvasMode = 'split'
            previousNonMaxMode = 'split'
          }

          return {
            openTabs: nextTabs,
            activeTabId: tabId,
            rightCanvasMode,
            previousNonMaxMode,
            rightCanvasPinned: input.pinned ?? state.rightCanvasPinned
          }
        })
        return tabId
      },

      activateTab: (tabId) =>
        set((state) => {
          if (!state.openTabs.some((tab) => tab.id === tabId)) return state
          return {
            activeTabId: tabId,
            openTabs: state.openTabs.map((tab) =>
              tab.id === tabId ? { ...tab, lastActiveAt: nextTimestamp() } : tab
            ),
            rightCanvasMode: state.rightCanvasMode === 'hidden' ? 'split' : state.rightCanvasMode,
            previousNonMaxMode: state.rightCanvasMode === 'hidden' ? 'split' : state.previousNonMaxMode
          }
        }),

      closeTab: (tabId) =>
        set((state) => {
          const remaining = state.openTabs.filter((tab) => tab.id !== tabId)
          if (remaining.length === 0) {
            return {
              openTabs: [],
              activeTabId: null,
              rightCanvasMode: 'hidden',
              previousNonMaxMode: 'hidden',
              rightCanvasPinned: false
            }
          }
          const activeTabId = state.activeTabId === tabId || !remaining.some((tab) => tab.id === state.activeTabId)
            ? remaining.reduce((latest, tab) => (tab.lastActiveAt > latest.lastActiveAt ? tab : latest), remaining[0]).id
            : state.activeTabId
          return { openTabs: remaining, activeTabId }
        }),

      closePluginTabs: (pluginId) =>
        set((state) => {
          const remaining = state.openTabs.filter((tab) => tab.pluginId !== pluginId)
          const activeTabId = remaining.length === 0
            ? null
            : remaining.some((tab) => tab.id === state.activeTabId)
              ? state.activeTabId
              : remaining.reduce((latest, tab) => (tab.lastActiveAt > latest.lastActiveAt ? tab : latest), remaining[0]).id
          const scopeSnapshots = Object.fromEntries(Object.entries(state.scopeSnapshots).map(([key, snapshot]) => {
            const tabs = snapshot.openTabs.filter((tab) => tab.pluginId !== pluginId)
            return [key, {
              ...snapshot,
              openTabs: tabs,
              activeTabId: tabs.some((tab) => tab.id === snapshot.activeTabId) ? snapshot.activeTabId : (tabs[0]?.id ?? null),
              rightCanvasMode: tabs.length === 0 ? 'hidden' : snapshot.rightCanvasMode
            }]
          }))
          return {
            openTabs: remaining,
            activeTabId,
            rightCanvasMode: remaining.length === 0 ? 'hidden' : state.rightCanvasMode,
            rightCanvasPinned: remaining.length === 0 ? false : state.rightCanvasPinned,
            scopeSnapshots
          }
        }),

      setRightCanvasMode: (mode) =>
        set((state) => {
          const nextActiveTabId =
            mode === 'hidden' ? state.activeTabId : state.activeTabId ?? state.openTabs[state.openTabs.length - 1]?.id ?? null
          const usesFallback = mode !== 'hidden' && state.activeTabId === null && nextActiveTabId !== null
          return {
            rightCanvasMode: mode,
            previousNonMaxMode: mode,
            activeTabId: nextActiveTabId,
            ...(usesFallback
              ? {
                  openTabs: state.openTabs.map((tab) =>
                    tab.id === nextActiveTabId ? { ...tab, lastActiveAt: nextTimestamp() } : tab
                  )
                }
              : {})
          }
        }),

      toggleMaximize: () =>
        set((state) => {
          if (state.rightCanvasMode === 'maximized') {
            const restored = state.previousNonMaxMode
            return { rightCanvasMode: restored, previousNonMaxMode: restored }
          }
          if (state.openTabs.length === 0) return state
          return {
            previousNonMaxMode: state.rightCanvasMode,
            rightCanvasMode: 'maximized'
          }
        }),

      setMaximized: (maximized) => {
        if ((get().rightCanvasMode === 'maximized') !== maximized) get().toggleMaximize()
      },

      hideCanvas: () =>
        set((state) => ({
          rightCanvasMode: 'hidden',
          previousNonMaxMode: state.rightCanvasMode === 'maximized' ? state.previousNonMaxMode : 'hidden'
        })),

      closeCanvas: () =>
        set({
          rightCanvasMode: 'hidden',
          previousNonMaxMode: 'hidden'
        }),

      switchScope: (projectId, phase, presetTabs, options) => {
        const nextKey = makeScopeKey(projectId ?? null, phase ?? null)
        const autoOpenPreset = typeof options === 'boolean' ? options : options?.autoOpenPreset === true
        set((state) => {
          if (state.scopeKey === nextKey) return state
          const currentNonMaxMode: NonMaxCanvasMode = state.rightCanvasMode === 'maximized'
            ? state.previousNonMaxMode
            : state.rightCanvasMode
          const snapshots = {
            ...state.scopeSnapshots,
            [state.scopeKey]: {
              openTabs: state.openTabs.filter((tab) => tab.projectId !== null),
              activeTabId: state.activeTabId,
              rightCanvasMode: currentNonMaxMode,
              rightCanvasPinned: state.rightCanvasPinned,
              lastActiveAt: nextTimestamp()
            }
          }
          // 防止快照无限增长：仅保留最近 20 个作用域记忆
          const snapshotEntries = Object.entries(snapshots)
            .sort((a, b) => b[1].lastActiveAt - a[1].lastActiveAt)
            .slice(0, 20)
          const trimmedSnapshots = Object.fromEntries(snapshotEntries)
          const saved = trimmedSnapshots[nextKey]
          const keptGlobalTabs = state.openTabs.filter((tab) => tab.projectId === null)

          let openTabs: CanvasTab[]
          let activeTabId: string | null
          let rightCanvasMode: RightCanvasMode
          let previousNonMaxMode: NonMaxCanvasMode
          let rightCanvasPinned: boolean

          if (saved) {
            const projectTabs = saved.openTabs.filter(
              (tab) => tab.projectId !== null && tab.projectId === (projectId ?? null)
            )
            openTabs = mergeUniqueTabs(keptGlobalTabs, projectTabs)
            activeTabId = openTabs.some((tab) => tab.id === saved.activeTabId)
              ? saved.activeTabId
              : openTabs[0]?.id ?? null
            rightCanvasMode = openTabs.length > 0 ? saved.rightCanvasMode : 'hidden'
            previousNonMaxMode = openTabs.length > 0 ? saved.rightCanvasMode : 'hidden'
            rightCanvasPinned = saved.rightCanvasPinned && openTabs.length > 0
          } else {
            const built = presetTabs && presetTabs.length > 0 ? buildPresetTabs(presetTabs, projectId ?? null) : null
            openTabs = built ? mergeUniqueTabs(keptGlobalTabs, built.tabs) : keptGlobalTabs
            activeTabId = built?.activeTabId ?? openTabs[0]?.id ?? null
            const shouldAutoOpen = autoOpenPreset && Boolean(built?.tabs.length) && openTabs.length > 0
            rightCanvasMode = shouldAutoOpen ? 'split' : 'hidden'
            previousNonMaxMode = rightCanvasMode
            rightCanvasPinned = shouldAutoOpen
          }

          return {
            scopeKey: nextKey,
            scopeSnapshots: trimmedSnapshots,
            openTabs,
            activeTabId,
            rightCanvasMode,
            previousNonMaxMode,
            rightCanvasPinned
          }
        })
      },

      switchProject: (projectId, phase) => get().switchScope(projectId, phase ?? null)
    }),
    {
      name: LAYOUT_STORAGE_KEY,
      storage: createJSONStorage(resolveStorage),
      partialize: (state): Partial<WorkbenchLayoutState> => ({
        leftRailCollapsed: state.leftRailCollapsed,
        leftRailWidth: state.leftRailWidth,
        rightCanvasMode: state.rightCanvasMode,
        rightCanvasPinned: state.rightCanvasPinned,
        rightCanvasWidth: state.rightCanvasWidth,
        previousNonMaxMode: state.previousNonMaxMode,
        openTabs: state.openTabs,
        activeTabId: state.activeTabId,
        scopeKey: state.scopeKey,
        scopeSnapshots: state.scopeSnapshots,
        verifStageViewByProject: state.verifStageViewByProject
      })
    }
  )
)

let cachedOpenTabs: CanvasTab[] | null = null
let cachedActiveTabId: string | null = null
let cachedLimit: number | null = null
let cachedKeepAliveIds: string[] = []

/** LRU 保活 selector：最多返回 keepAliveLimit 个最近活跃 Tab 的 ID（引用缓存避免多余重渲染） */
export function selectKeepAliveTabIds(state: {
  openTabs: CanvasTab[]
  activeTabId: string | null
  keepAliveLimit?: number
}): string[] {
  const limit = Math.max(0, Math.trunc(state.keepAliveLimit ?? WORKBENCH_KEEP_ALIVE_LIMIT))
  if (cachedOpenTabs === state.openTabs && cachedActiveTabId === state.activeTabId && cachedLimit === limit) {
    return cachedKeepAliveIds
  }
  const activeTab = state.activeTabId ? state.openTabs.find((tab) => tab.id === state.activeTabId) : undefined
  const activeIds = activeTab && limit > 0 ? [activeTab.id] : []
  const sorted = [...state.openTabs]
    .filter((tab) => tab.id !== activeTab?.id)
    .sort((a, b) => b.lastActiveAt - a.lastActiveAt)
  const ids = [...activeIds, ...sorted.slice(0, Math.max(0, limit - activeIds.length)).map((tab) => tab.id)]
  cachedOpenTabs = state.openTabs
  cachedActiveTabId = state.activeTabId
  cachedLimit = limit
  cachedKeepAliveIds = ids
  return ids
}
