import type { ChatContextChip, PluginHostBridge } from './hostBridge'
import { useWorkbenchLayoutStore } from '../store/workbenchLayoutStore'

/**
 * 「问 AI」统一入口：若右侧画布处于最大化态，先恢复分屏让用户看见输入框，再注入芯片并聚焦。
 */
export function askAiWithContext(host: PluginHostBridge | undefined, chip: ChatContextChip): void {
  const deliver = (): void => {
    if (host) host.injectChatContext(chip)
    else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<ChatContextChip>('moonglass:inject-chat-context', { detail: chip }))
    }
  }
  if (useWorkbenchLayoutStore.getState().rightCanvasMode === 'maximized') {
    useWorkbenchLayoutStore.getState().setMaximized(false)
    window.setTimeout(deliver, 40)
  } else {
    deliver()
  }
}
