import { create } from 'zustand'
import type { Phase } from '@shared/types'
import {
  createDefaultPluginUserConfig,
  type MoonGlassPluginManifest,
  type PluginUserConfigState
} from '@shared/plugin-contract'
import { pluginRegistry, type PluginRegistry } from '../plugins/registry'
import { useWorkbenchLayoutStore, type CanvasTab } from './workbenchLayoutStore'

type PluginConfigApi = Window['moonglass']['plugin']

interface PluginConfigStoreState {
  config: PluginUserConfigState
  loaded: boolean
  loading: boolean
  error: string | null
  initialize: () => void
  load: () => Promise<void>
  applyExternalConfig: (config: PluginUserConfigState) => void
  setEnabled: (pluginId: string, enabled: boolean) => Promise<void>
  updateOrder: (pluginIds: string[]) => Promise<void>
  updateSettings: (pluginId: string, settings: Record<string, unknown>) => Promise<void>
  setStagePreset: (phase: Phase, pluginIds: string[] | null) => Promise<void>
}

function getPluginApi(): PluginConfigApi | null {
  if (typeof window === 'undefined') return null
  return window.moonglass?.plugin ?? null
}

export function isPluginEnabled(
  manifest: Pick<MoonGlassPluginManifest, 'id' | 'defaultEnabled' | 'removable'>,
  config: PluginUserConfigState
): boolean {
  if (manifest.removable === false) return true
  return config.enabledOverrides[manifest.id] ?? manifest.defaultEnabled
}

export function sortPluginsByConfig<T extends { manifest: MoonGlassPluginManifest }>(
  plugins: readonly T[],
  config: PluginUserConfigState
): T[] {
  const orderIndex = new Map(config.toolbarOrder.map((id, index) => [id, index]))
  return [...plugins].sort((a, b) => {
    const aOrder = orderIndex.get(a.manifest.id)
    const bOrder = orderIndex.get(b.manifest.id)
    if (aOrder !== undefined && bOrder !== undefined) return aOrder - bOrder
    if (aOrder !== undefined) return -1
    if (bOrder !== undefined) return 1
    return (a.manifest.order ?? 100) - (b.manifest.order ?? 100) || a.manifest.id.localeCompare(b.manifest.id)
  })
}

export function resolveStagePresetPluginIds(
  phase: Phase,
  plugins: ReadonlyArray<{ manifest: MoonGlassPluginManifest }>,
  config: PluginUserConfigState
): string[] {
  const enabledIds = new Set(
    plugins
      .filter((plugin) => isPluginEnabled(plugin.manifest, config))
      .map((plugin) => plugin.manifest.id)
  )
  const custom = config.stagePresets[phase]
  if (custom) return custom.filter((id) => enabledIds.has(id))
  return plugins
    .filter((plugin) => enabledIds.has(plugin.manifest.id) && (plugin.manifest.recommendedPhases?.includes(phase) ?? false))
    .map((plugin) => plugin.manifest.id)
}

export function collectDisabledOpenTabIds(
  openTabs: readonly Pick<CanvasTab, 'id' | 'pluginId'>[],
  config: PluginUserConfigState,
  registry: Pick<PluginRegistry, 'get'> = pluginRegistry
): string[] {
  return openTabs
    .filter((tab) => {
      const manifest = registry.get(tab.pluginId)?.manifest
      return manifest ? !isPluginEnabled(manifest, config) : false
    })
    .map((tab) => tab.id)
}

export function closeDisabledPluginTabs(
  config: PluginUserConfigState,
  registry: Pick<PluginRegistry, 'get'> = pluginRegistry
): string[] {
  const layout = useWorkbenchLayoutStore.getState()
  const ids = collectDisabledOpenTabIds(layout.openTabs, config, registry)
  for (const tabId of ids) layout.closeTab(tabId)
  return ids
}

function replaceConfig(config: PluginUserConfigState): void {
  usePluginConfigStore.setState({ config, loaded: true, error: null })
  closeDisabledPluginTabs(config)
}

let subscriptionActive = false

export const usePluginConfigStore = create<PluginConfigStoreState>((set, get) => ({
  config: createDefaultPluginUserConfig(),
  loaded: false,
  loading: false,
  error: null,

  initialize: () => {
    const api = getPluginApi()
    if (!api) return
    if (!subscriptionActive) {
      subscriptionActive = true
      api.onChanged((next) => get().applyExternalConfig(next))
    }
    void get().load()
  },

  load: async () => {
    const api = getPluginApi()
    if (!api) return
    set({ loading: true })
    try {
      const config = await api.getConfig()
      replaceConfig(config)
    } catch (reason) {
      set({ error: reason instanceof Error ? reason.message : String(reason) })
    } finally {
      set({ loading: false })
    }
  },

  applyExternalConfig: (config) => replaceConfig(config),

  setEnabled: async (pluginId, enabled) => {
    const manifest = pluginRegistry.get(pluginId)?.manifest
    if (manifest?.removable === false && !enabled) return
    const api = getPluginApi()
    if (!api) return
    try {
      const config = await api.setEnabled(pluginId, enabled)
      replaceConfig(config)
    } catch (reason) {
      set({ error: reason instanceof Error ? reason.message : String(reason) })
    }
  },

  updateOrder: async (pluginIds) => {
    const api = getPluginApi()
    if (!api) return
    try {
      const config = await api.updateOrder(pluginIds)
      replaceConfig(config)
    } catch (reason) {
      set({ error: reason instanceof Error ? reason.message : String(reason) })
    }
  },

  updateSettings: async (pluginId, settings) => {
    const api = getPluginApi()
    if (!api) return
    try {
      const config = await api.updateSettings(pluginId, settings)
      replaceConfig(config)
    } catch (reason) {
      set({ error: reason instanceof Error ? reason.message : String(reason) })
    }
  },

  setStagePreset: async (phase, pluginIds) => {
    const api = getPluginApi()
    if (!api) return
    try {
      const config = await api.setStagePreset(phase, pluginIds)
      replaceConfig(config)
    } catch (reason) {
      set({ error: reason instanceof Error ? reason.message : String(reason) })
    }
  }
}))
