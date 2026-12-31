import { createContext, useContext } from 'react'

/**
 * 保活插件面板当前是否处于前台可交互态（当前激活 Tab 且 document.visibilityState === 'visible'）。
 * 默认 true：独立页面、DSH Web 宿主或未包裹 Provider 的容器保持原有持续活跃行为，功能不降级。
 */
export const PluginPanelActiveContext = createContext(true)

export function usePluginPanelActive(): boolean {
  return useContext(PluginPanelActiveContext)
}

/**
 * 隐藏期副作用门控：非活跃期间事件仅记 stale，不触发静默重拉；
 * 重新激活（false -> true）时立即返回 shouldRefresh=true 补拉一次最新数据并清除 stale。
 */
export class PanelRefreshGate {
  private active: boolean
  private stale = false

  constructor(initialActive: boolean) {
    this.active = initialActive
  }

  isActive(): boolean {
    return this.active
  }

  markStale(): void {
    this.stale = true
  }

  clearStale(): void {
    this.stale = false
  }

  /** 事件到达时返回 true 表示应立即调度刷新；false 表示已转入 stale 等待激活补拉 */
  onRefreshEvent(): boolean {
    if (!this.active) {
      this.stale = true
      return false
    }
    return true
  }

  /** 返回活跃状态是否发生 false -> true 跃迁（需要立即补拉） */
  setActive(next: boolean): boolean {
    const resumed = next && !this.active
    this.active = next
    if (resumed) this.stale = false
    return resumed
  }
}
