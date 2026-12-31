import type { ComponentType, LazyExoticComponent } from 'react'
import type { MoonGlassPluginManifest } from '@shared/plugin-contract'
import type { PluginHostBridge } from './hostBridge'

export interface PluginPanelProps {
  projectId: string | null
  tabId: string
  params?: Record<string, unknown>
  maximized: boolean
  isNarrow: boolean
  host: PluginHostBridge
}

export interface PluginInlineCardProps {
  cardType?: string
  payload: Record<string, unknown>
  projectId: string | null
  entityUri?: string
  host: PluginHostBridge
}

export interface PluginCommandContext {
  projectId: string | null
  host: PluginHostBridge
  args?: string
}

export interface PluginCommandDefinition {
  id: string
  titleKey?: string
  fallbackTitle: string
  /** 斜杠命令名（不含 /，如 'board'） */
  slashCommand?: string
  keywords?: string[]
  execute: (context: PluginCommandContext) => void | Promise<void>
}

export interface RegisteredUiPlugin {
  manifest: MoonGlassPluginManifest
  /** 右侧画布面板组件（side-panel 能力） */
  Panel?: ComponentType<PluginPanelProps> | LazyExoticComponent<ComponentType<PluginPanelProps>>
  /** 对话流内交互卡片组件（inline-card 能力），可按 cardType 在组件内分支 */
  InlineCard?: ComponentType<PluginInlineCardProps>
  commands?: PluginCommandDefinition[]
}
