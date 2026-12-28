/**
 * 渲染端 UI 插件注册中心（单实例 pluginRegistry）
 */

import type { Phase } from '@shared/types'
import { isValidPluginId, type PluginScope, type WorkbenchEntityKind } from '@shared/plugin-contract'
import type { RegisteredUiPlugin } from './types'

type RegistryListener = () => void

export class PluginRegistry {
  private plugins = new Map<string, RegisteredUiPlugin>()
  private listeners = new Set<RegistryListener>()
  private version = 0
  private cachedList: RegisteredUiPlugin[] | null = null

  register(plugin: RegisteredUiPlugin): void {
    if (!plugin || !plugin.manifest || !isValidPluginId(plugin.manifest.id)) {
      throw new Error(`插件 manifest 非法或 ID 不合法: ${String(plugin?.manifest?.id)}`)
    }
    const { id } = plugin.manifest
    if (this.plugins.has(id)) {
      throw new Error(`插件重复注册: ${id}`)
    }
    this.plugins.set(id, plugin)
    this.notify()
  }

  unregister(id: string): boolean {
    const deleted = this.plugins.delete(id)
    if (deleted) this.notify()
    return deleted
  }

  get(id: string): RegisteredUiPlugin | undefined {
    return this.plugins.get(id)
  }

  has(id: string): boolean {
    return this.plugins.has(id)
  }

  list(): RegisteredUiPlugin[] {
    if (!this.cachedList) {
      this.cachedList = [...this.plugins.values()].sort(
        (a, b) => (a.manifest.order ?? 100) - (b.manifest.order ?? 100) || a.manifest.id.localeCompare(b.manifest.id)
      )
    }
    return this.cachedList
  }

  listByScope(scope: PluginScope): RegisteredUiPlugin[] {
    return this.list().filter((plugin) => plugin.manifest.scope === scope)
  }

  listByPhase(phase: Phase, scope?: PluginScope): RegisteredUiPlugin[] {
    return this.list().filter(
      (plugin) =>
        (scope === undefined || plugin.manifest.scope === scope) &&
        (plugin.manifest.recommendedPhases?.includes(phase) ?? false)
    )
  }

  listByEntityKind(kind: WorkbenchEntityKind): RegisteredUiPlugin[] {
    return this.list().filter((plugin) => plugin.manifest.handledEntityKinds?.includes(kind) ?? false)
  }

  listCommands(): Array<{ pluginId: string; command: NonNullable<RegisteredUiPlugin['commands']>[number] }> {
    return this.list().flatMap((plugin) =>
      (plugin.commands ?? []).map((command) => ({ pluginId: plugin.manifest.id, command }))
    )
  }

  subscribe(listener: RegistryListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getVersion(): number {
    return this.version
  }

  clear(): void {
    if (this.plugins.size === 0) return
    this.plugins.clear()
    this.notify()
  }

  private notify(): void {
    this.cachedList = null
    this.version += 1
    for (const listener of this.listeners) listener()
  }
}

export const pluginRegistry = new PluginRegistry()
