/**
 * 桌面宠物开关状态（全局唯一订阅）
 *
 * 与主进程 PetWindowService 双向同步：
 * - 主界面顶栏、左栏外观弹窗、命令面板与设置页共用同一份状态；
 * - 从宠物自身右键菜单关闭时，通过 IPC 广播自动刷新主界面全部开关。
 */

import { create } from 'zustand'

interface PetStoreState {
  enabled: boolean
  loaded: boolean
  busy: boolean
  initialize: () => () => void
  setEnabled: (enabled: boolean) => Promise<void>
  toggle: () => Promise<void>
}

export const usePetStore = create<PetStoreState>((set, get) => ({
  enabled: true,
  loaded: false,
  busy: false,

  initialize: () => {
    const api = window.moonglass?.pet
    if (!api?.getState) {
      set({ enabled: false, loaded: true })
      return () => {}
    }
    let active = true
    void api.getState()
      .then((state) => {
        if (active) set({ enabled: state.enabled, loaded: true })
      })
      .catch(() => {
        if (active) set({ loaded: true })
      })
    const unsubscribe = api.onStateChanged((state) => {
      set({ enabled: state.enabled, loaded: true })
    })
    return () => {
      active = false
      unsubscribe()
    }
  },

  setEnabled: async (enabled: boolean) => {
    const api = window.moonglass?.pet
    if (!api?.setEnabled || get().busy) return
    const previous = get().enabled
    set({ enabled, busy: true })
    try {
      const next = await api.setEnabled(enabled)
      set({ enabled: next.enabled, loaded: true })
    } catch {
      set({ enabled: previous })
    } finally {
      set({ busy: false })
    }
  },

  toggle: async () => {
    await get().setEnabled(!get().enabled)
  }
}))
