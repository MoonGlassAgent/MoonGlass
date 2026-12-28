/**
 * 外部插件 → UI pluginRegistry 动态注册桥（仅同步元数据与沙箱组件，不执行第三方 JS）
 */

import { createElement, type ComponentType } from 'react'
import type { ExternalPluginRecord, MoonGlassPluginManifest } from '@shared/plugin-contract'
import { pluginRegistry, type PluginRegistry } from './registry'
import type { PluginCommandDefinition, PluginPanelProps, RegisteredUiPlugin } from './types'
import { SandboxedPluginFrame } from './SandboxedPluginFrame'
import { useWorkbenchLayoutStore } from '../store/workbenchLayoutStore'

function isExternallyActive(record: ExternalPluginRecord): boolean {
  return record.enabled && record.licenseAllowed && record.status !== 'disabled' && record.status !== 'license-blocked'
}

function createExternalPanel(pluginId: string, entry: string): ComponentType<PluginPanelProps> {
  function ExternalPluginPanel(props: PluginPanelProps): React.JSX.Element {
    return createElement(SandboxedPluginFrame, {
      pluginId,
      entry,
      projectId: props.projectId,
      tabId: props.tabId,
      params: props.params,
      maximized: props.maximized,
      isNarrow: props.isNarrow,
      host: props.host
    })
  }
  ExternalPluginPanel.displayName = `ExternalPluginPanel(${pluginId})`
  return ExternalPluginPanel
}

export function buildExternalUiPlugin(
  record: ExternalPluginRecord,
  panelFactory: (id: string, entry: string) => ComponentType<PluginPanelProps> = createExternalPanel
): RegisteredUiPlugin {
  const { manifest } = record
  const sidePanel = manifest.contributes.sidePanel
  const uiManifest: MoonGlassPluginManifest = {
    id: manifest.id,
    version: manifest.version,
    origin: 'external',
    scope: manifest.scope,
    capabilities: [...manifest.capabilities],
    titleKey: `externalPlugin.${manifest.id}.title`,
    fallbackTitle: manifest.name,
    ...(manifest.description !== undefined
      ? { descriptionKey: `externalPlugin.${manifest.id}.description`, fallbackDescription: manifest.description }
      : {}),
    icon: sidePanel?.icon ?? 'Puzzle',
    defaultEnabled: record.enabled,
    removable: true,
    ...(sidePanel?.recommendedPhases !== undefined ? { recommendedPhases: [...sidePanel.recommendedPhases] } : {}),
    ...(manifest.handledEntityKinds !== undefined ? { handledEntityKinds: [...manifest.handledEntityKinds] } : {}),
    order: 500
  }

  const commands: PluginCommandDefinition[] = []
  if (sidePanel) {
    commands.push({
      id: `${manifest.id}.open`,
      fallbackTitle: manifest.name,
      keywords: [manifest.name, manifest.id],
      execute: ({ host, projectId, args }) => {
        host.openPluginPanel({
          pluginId: manifest.id,
          projectId,
          title: manifest.name,
          ...(args ? { params: { args } } : {})
        })
      }
    })
  }
  const seenSlash = new Set<string>()
  for (const slash of manifest.contributes.slashCommands ?? []) {
    if (seenSlash.has(slash.name)) continue
    seenSlash.add(slash.name)
    commands.push({
      id: `${manifest.id}.slash.${slash.name}`,
      fallbackTitle: slash.description,
      slashCommand: slash.name,
      keywords: [slash.name, manifest.name],
      execute: ({ host, projectId, args }) => {
        if (sidePanel) {
          host.openPluginPanel({
            pluginId: manifest.id,
            projectId,
            title: manifest.name,
            ...(args ? { params: { args } } : {})
          })
        }
      }
    })
  }

  const hasPanel = Boolean(sidePanel && manifest.capabilities.includes('side-panel'))
  return {
    manifest: uiManifest,
    ...(hasPanel && sidePanel ? { Panel: panelFactory(manifest.id, sidePanel.entry) } : {}),
    ...(commands.length > 0 ? { commands } : {})
  }
}

export class ExternalPluginBridgeController {
  private readonly signatures = new Map<string, string>()
  private managedIds = new Set<string>()
  private readonly panelCache = new Map<string, { entry: string; component: ComponentType<PluginPanelProps> }>()

  constructor(private readonly registry: PluginRegistry = pluginRegistry) {}

  apply(records: readonly ExternalPluginRecord[]): void {
    const desired = new Map<string, ExternalPluginRecord>()
    const closePluginIds = new Set<string>()
    for (const record of records) {
      if (isExternallyActive(record)) desired.set(record.manifest.id, record)
      else closePluginIds.add(record.manifest.id)
    }

    const nextManaged = new Set<string>()
    for (const id of this.managedIds) {
      if (desired.has(id)) continue
      const existing = this.registry.get(id)
      if (existing?.manifest.origin === 'external') this.registry.unregister(id)
      closePluginIds.add(id)
    }

    for (const [id, record] of desired) {
      const existing = this.registry.get(id)
      if (existing && existing.manifest.origin !== 'external') continue
      const signature = JSON.stringify(record.manifest)
      if (!existing) {
        this.signatures.delete(id)
      } else if (this.signatures.get(id) === signature) {
        nextManaged.add(id)
        continue
      } else {
        this.registry.unregister(id)
        this.signatures.delete(id)
      }

      const entry = record.manifest.contributes.sidePanel?.entry
      let panelFactory: ((panelId: string, panelEntry: string) => ComponentType<PluginPanelProps>) | undefined
      if (entry) {
        const cached = this.panelCache.get(id)
        const component = cached?.entry === entry ? cached.component : createExternalPanel(id, entry)
        this.panelCache.set(id, { entry, component })
        panelFactory = () => component
      }
      this.registry.register(buildExternalUiPlugin(record, panelFactory ?? createExternalPanel))
      this.signatures.set(id, signature)
      nextManaged.add(id)
    }

    this.managedIds = nextManaged
    for (const id of closePluginIds) {
      useWorkbenchLayoutStore.getState().closePluginTabs(id)
    }
  }

  dispose(): void {
    for (const id of this.managedIds) {
      const existing = this.registry.get(id)
      if (existing?.manifest.origin === 'external') this.registry.unregister(id)
      useWorkbenchLayoutStore.getState().closePluginTabs(id)
    }
    this.managedIds.clear()
    this.signatures.clear()
  }
}

/** 挂载工作台级外部插件监听；返回清理函数 */
export function startExternalPluginBridge(): () => void {
  const controller = new ExternalPluginBridgeController(pluginRegistry)
  const api = typeof window !== 'undefined' ? window.moonglass?.plugin : undefined
  if (!api || typeof api.listExternal !== 'function' || typeof api.onExternalChanged !== 'function') {
    return () => controller.dispose()
  }
  let disposed = false
  const off = api.onExternalChanged((records) => {
    if (!disposed) controller.apply(records)
  })
  void api.listExternal()
    .then((records) => { if (!disposed) controller.apply(records) })
    .catch((error) => console.warn('[external-plugin] 初始外部插件列表加载失败', error))
  return () => {
    disposed = true
    off()
    controller.dispose()
  }
}
