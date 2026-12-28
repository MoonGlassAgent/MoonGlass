/** 桌面宠物窗口共享契约（主进程菜单与渲染端 i18n 文案的桥接） */

/** 宠物右键菜单文案：由宠物渲染端从 i18n 资源取词后传入，主进程不硬编码界面文案 */
export interface PetContextMenuLabels {
  /** 打开 MoonGlass 主窗口 */
  openMain: string
  /** 让宠物说一句话 */
  say: string
  /** 把宠物重置回主显示器右下角 */
  resetPosition: string
  /** 关闭桌面宠物 */
  closePet: string
}

/** 桌面宠物开关状态 */
export interface PetState {
  /** 是否开启桌面宠物窗口（持久化到 userData） */
  enabled: boolean
}

/** 宠物窗口尺寸（透明无边框窗口，单位：逻辑像素） */
export const PET_WINDOW_SIZE = { width: 172, height: 188 } as const

/** 通知事件 → 宠物气泡短句（纯函数，截断超长摘要避免撑破气泡） */
export function buildPetNotificationLine(
  payload: { projectName?: string; title: string; body?: string },
  maxLength = 96
): string {
  const project = payload.projectName?.trim()
  const detail = (payload.body?.trim() || payload.title.replace(/^MoonGlass：/, '')).replace(/\s+/g, ' ').trim()
  const raw = project ? `${project}：${detail}` : detail
  return raw.length > maxLength ? `${raw.slice(0, Math.max(1, maxLength - 1))}…` : raw
}
