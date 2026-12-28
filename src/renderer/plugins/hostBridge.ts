/**
 * 插件宿主桥接口：插件与主工作台交互的唯一通道
 */

import type { WorkbenchEntityUri } from '@shared/plugin-contract'

export interface ChatContextChip {
  /** 如 'file' | 'rtl-instance' | 'rtl-signal' | 'verif-blocker' | 'board-task' */
  kind: string
  label: string
  entityUri?: string
  snippet?: string
  metadata?: Record<string, unknown>
}

export interface OpenPluginPanelOptions {
  pluginId: string
  projectId?: string | null
  params?: Record<string, unknown>
  title?: string
  tabId?: string
  pinned?: boolean
  maximized?: boolean
}

export interface SendChatPromptOptions {
  projectId?: string | null
  sessionName?: string
}

export interface PluginHostBridge {
  /** 打开（或激活已有）右侧插件面板 Tab，返回 tabId */
  openPluginPanel(options: OpenPluginPanelOptions): string
  /** 打开 mg:// 实体 URI，定位到对应插件并高亮；无法识别返回 false */
  openEntityUri(uri: string | WorkbenchEntityUri): boolean
  /** 向当前对话输入框注入结构化上下文芯片 */
  injectChatContext(chip: ChatContextChip): void
  /** 直接向当前会话发送提示词 */
  sendChatPrompt(text: string, options?: SendChatPromptOptions): void | Promise<void>
  toggleMaximize(): void
  closeTab(tabId: string): void
  notify(tone: 'info' | 'success' | 'warning' | 'error', title: string, body?: string): void
  setCanvasPinned(pinned: boolean): void
}

/** 默认空实现，供单元测试或独立预览环境兜底 */
export function createNoopPluginHostBridge(): PluginHostBridge {
  return {
    openPluginPanel: (options) => options.tabId ?? `${options.pluginId}::${options.projectId ?? 'global'}`,
    openEntityUri: () => false,
    injectChatContext: () => {},
    sendChatPrompt: () => {},
    toggleMaximize: () => {},
    closeTab: () => {},
    notify: () => {},
    setCanvasPinned: () => {}
  }
}
