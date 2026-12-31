/** 桌面宠物窗口共享契约（主进程菜单与渲染端 i18n 文案的桥接） */

/** 宠物互动动作 ID */
export type PetTrickId =
  | 'rocket'
  | 'cannon'
  | 'cloud'
  | 'blackhole'
  | 'jelly'
  | 'kungfu'
  | 'disco'
  | 'coffee'
  | 'magic'
  | 'ninja'
  | 'lucky'
  | 'fish'
  | 'teleport'
  | 'patrol'

export const PET_TRICKS: readonly PetTrickId[] = [
  'rocket',
  'cannon',
  'cloud',
  'blackhole',
  'jelly',
  'kungfu',
  'disco',
  'coffee',
  'magic',
  'ninja',
  'lucky',
  'fish',
  'teleport',
  'patrol'
]

/** 各动作总时长（毫秒），主进程窗口运动与渲染端动画共用同一时序 */
export const PET_TRICK_DURATION_MS: Record<PetTrickId, number> = {
  rocket: 8600,
  cannon: 6800,
  cloud: 11000,
  blackhole: 7400,
  jelly: 5400,
  kungfu: 7200,
  disco: 7600,
  coffee: 6800,
  magic: 7200,
  ninja: 6800,
  lucky: 6800,
  fish: 8200,
  teleport: 5600,
  patrol: 13600
}

/** 巡视 MoonGlass 界面动作所需的界面截图与坐标上下文 */
export interface PetPatrolContext {
  /** MoonGlass 主窗口截图 data URL（可能为空则渲染端画示意图） */
  snapshotUrl: string
  /** MoonGlass 主窗口内容区在屏幕上的位置与 CSS 尺寸 */
  contentBounds: { x: number; y: number; width: number; height: number }
  /** 放大镜镜片中心在屏幕上的精确坐标（由主进程按停靠点算出） */
  lensScreen: { x: number; y: number }
}

/** 主进程 → 宠物窗口：开始播放指定动作 */
export interface PetTrickEvent {
  id: PetTrickId
  durationMs: number
  patrol?: PetPatrolContext
}

export interface PetSize {
  width: number
  height: number
}

export interface PetPosition {
  x: number
  y: number
}

export interface PetBounds extends PetPosition, PetSize {}

/** 宠物右键菜单文案：仅保留打开主窗口与关闭宠物两项，由渲染端 i18n 传入 */
export interface PetContextMenuLabels {
  /** 打开 MoonGlass 主窗口 */
  openMain: string
  /** 关闭桌面宠物 */
  closePet: string
}

/** 桌面宠物开关状态 */
export interface PetState {
  /** 是否开启桌面宠物窗口（持久化到 userData） */
  enabled: boolean
}

/** 宠物窗口默认尺寸（透明无边框窗口，单位：逻辑像素） */
export const PET_WINDOW_SIZE: PetSize = { width: 280, height: 260 }

/** 整活表演时的扩展舞台尺寸，用于容纳彩虹、炮弹轨迹、火箭特技等大场面 */
export const PET_STAGE_SIZE: PetSize = { width: 520, height: 440 }

/** 巡视 MoonGlass 界面时使用的紧凑窗口尺寸（在界面上走动不遮挡大面积内容） */
export const PET_PATROL_WINDOW_SIZE: PetSize = { width: 320, height: 300 }

/** 放大镜镜片在 520×440 逻辑画布中的中心、半径与放大倍率 */
export const PATROL_LENS_SVG = { x: 330, y: 330 } as const
export const PATROL_LENS_RADIUS = 50
export const PATROL_ZOOM = 2.5

/**
 * 计算放大镜内真实截图的绘制位置与尺寸（SVG 逻辑坐标），使镜片中心正好对准屏幕上的 lensScreen 点。
 */
export function computeMagnifierImagePlacement(
  lensCenterSvg: { x: number; y: number },
  lensScreen: { x: number; y: number },
  contentBounds: { x: number; y: number; width: number; height: number },
  zoom: number = PATROL_ZOOM
): { x: number; y: number; width: number; height: number } {
  const dxScreen = lensScreen.x - contentBounds.x
  const dyScreen = lensScreen.y - contentBounds.y
  return {
    x: lensCenterSvg.x - dxScreen * zoom,
    y: lensCenterSvg.y - dyScreen * zoom,
    width: contentBounds.width * zoom,
    height: contentBounds.height * zoom
  }
}

/**
 * 巡视停靠点窗口左上角屏幕坐标：A 左栏/侧栏、B 中上工作区、C 右侧/主画布右侧区域，home 为出发原位。
 */
export function computePatrolStopPositions(
  contentBounds: { x: number; y: number; width: number; height: number },
  windowSize: PetSize = PET_PATROL_WINDOW_SIZE
): { a: PetPosition; b: PetPosition; c: PetPosition } {
  const w = windowSize.width
  const h = windowSize.height
  // 月灵本体中心在窗口内的位置：x = w/2，y = h - 96（由 520×440 画布 bottom:-6 换算）
  const moonOffsetX = w / 2
  const moonOffsetY = h - 96
  // 放大镜镜片中心在窗口内的位置
  const lensOffsetX = w / 2 + (PATROL_LENS_SVG.x - 260)
  const lensOffsetY = h - 434 + PATROL_LENS_SVG.y
  return {
    a: {
      x: Math.round(contentBounds.x + contentBounds.width * 0.075 - moonOffsetX),
      y: Math.round(contentBounds.y + contentBounds.height * 0.44 - moonOffsetY)
    },
    b: {
      x: Math.round(contentBounds.x + contentBounds.width * 0.42 - moonOffsetX),
      y: Math.round(contentBounds.y + contentBounds.height * 0.36 - moonOffsetY)
    },
    c: {
      x: Math.round(contentBounds.x + contentBounds.width * 0.3 - lensOffsetX),
      y: Math.round(contentBounds.y + contentBounds.height * 0.45 - lensOffsetY)
    }
  }
}

/** 按停靠点计算放大镜镜片中心对应的屏幕坐标（与渲染端 520×440 画布几何严格对应） */
export function computePatrolLensScreen(
  stopWindowPos: PetPosition,
  windowSize: PetSize = PET_PATROL_WINDOW_SIZE
): PetPosition {
  return {
    x: stopWindowPos.x + windowSize.width / 2 + (PATROL_LENS_SVG.x - 260),
    y: stopWindowPos.y + (windowSize.height - 434) + PATROL_LENS_SVG.y
  }
}

/** 巡视窗口沿 A（左看摸找）→ B（探针）→ C（放大镜）→ 原位的位移轨迹（相对 home） */
export function computePatrolOffset(
  progress: number,
  home: PetPosition,
  stops: { a: PetPosition; b: PetPosition; c: PetPosition }
): { dx: number; dy: number } {
  const a = { dx: stops.a.x - home.x, dy: stops.a.y - home.y }
  const b = { dx: stops.b.x - home.x, dy: stops.b.y - home.y }
  const c = { dx: stops.c.x - home.x, dy: stops.c.y - home.y }
  return sampleTrack(
    [
      { t: 0, dx: 0, dy: 0 },
      { t: 0.09, dx: a.dx, dy: a.dy },
      { t: 0.21, dx: a.dx, dy: a.dy },
      { t: 0.28, dx: b.dx, dy: b.dy },
      { t: 0.5, dx: b.dx, dy: b.dy },
      { t: 0.57, dx: c.dx, dy: c.dy },
      { t: 0.86, dx: c.dx, dy: c.dy },
      { t: 1, dx: 0, dy: 0 }
    ],
    progress
  )
}

/** 窗口缩放或拉伸时保持底部中心（宠物脚下锚点）不动 */
export function computeAnchoredWindowBounds(
  current: PetBounds,
  nextSize: PetSize,
  workArea?: PetBounds
): PetBounds {
  const centerX = current.x + current.width / 2
  const bottom = current.y + current.height
  let x = Math.round(centerX - nextSize.width / 2)
  let y = Math.round(bottom - nextSize.height)
  if (workArea) {
    const maxX = workArea.x + Math.max(0, workArea.width - nextSize.width)
    const maxY = workArea.y + Math.max(0, workArea.height - nextSize.height)
    x = Math.min(Math.max(x, workArea.x), maxX)
    y = Math.min(Math.max(y, workArea.y), maxY)
  }
  return { x, y, width: nextSize.width, height: nextSize.height }
}

interface MotionKey {
  t: number
  dx: number
  dy: number
}

function smoothStep(t: number): number {
  return t * t * (3 - 2 * t)
}

function sampleTrack(track: readonly MotionKey[], progress: number): { dx: number; dy: number } {
  const p = Math.min(1, Math.max(0, progress))
  for (let i = 1; i < track.length; i += 1) {
    const prev = track[i - 1]
    const next = track[i]
    if (p <= next.t) {
      const span = next.t - prev.t
      const local = span <= 0 ? 1 : smoothStep((p - prev.t) / span)
      return {
        dx: prev.dx + (next.dx - prev.dx) * local,
        dy: prev.dy + (next.dy - prev.dy) * local
      }
    }
  }
  const last = track[track.length - 1]
  return { dx: last.dx, dy: last.dy }
}

function windowShake(progress: number, from: number, to: number, amplitude: number): { dx: number; dy: number } {
  if (progress < from || progress > to) return { dx: 0, dy: 0 }
  const envelope = Math.sin(((progress - from) / (to - from)) * Math.PI)
  return {
    dx: Math.sin(progress * 997) * amplitude * envelope,
    dy: Math.cos(progress * 1289) * amplitude * 0.7 * envelope
  }
}

/**
 * 计算整活过程中窗口相对起始位置（常规尺寸左上角）的位移偏移。
 * 纯函数：所有轨迹在 progress=0 与 progress=1 时均回到 (0, 0)，保证表演结束归位。
 * maxUp 为起点上方可用于升空的最大像素高度（主进程按屏幕工作区计算后传入）。
 */
export function computePetWindowOffset(
  trick: PetTrickId,
  progress: number,
  maxUp = 420
): { dx: number; dy: number } {
  const p = Math.min(1, Math.max(0, progress))
  const up = Math.max(80, Math.min(560, maxUp))

  switch (trick) {
    case 'rocket': {
      const track = sampleTrack(
        [
          { t: 0, dx: 0, dy: 0 },
          { t: 0.14, dx: 0, dy: 0 },
          { t: 0.28, dx: 24, dy: -up },
          { t: 0.44, dx: 150, dy: -up * 0.82 },
          { t: 0.6, dx: 20, dy: -up * 0.66 },
          { t: 0.74, dx: -56, dy: -up * 0.9 },
          { t: 0.87, dx: 0, dy: -up * 0.4 },
          { t: 1, dx: 0, dy: 0 }
        ],
        p
      )
      if (p < 0.14) {
        const jitter = windowShake(p, 0, 0.14, 3.5)
        return { dx: track.dx + jitter.dx, dy: track.dy + jitter.dy }
      }
      if (p > 0.85) {
        const sway = Math.sin(((p - 0.85) / 0.15) * Math.PI * 4) * 8 * (1 - (p - 0.85) / 0.15)
        return { dx: track.dx + sway, dy: track.dy }
      }
      return track
    }
    case 'cannon': {
      let dx = 0
      let dy = 0
      for (const shot of [0.12, 0.25, 0.38, 0.51]) {
        if (p >= shot && p <= shot + 0.08) {
          const u = (p - shot) / 0.08
          dx -= Math.sin(u * Math.PI) * 18
          dy -= Math.sin(u * Math.PI) * 5
        }
      }
      return { dx, dy }
    }
    case 'cloud': {
      const envelope = Math.sin(p * Math.PI)
      const swayX = Math.sin(p * Math.PI * 6) * 16 * envelope
      const swayY = Math.cos(p * Math.PI * 10) * 3 * envelope
      const thunder1 = windowShake(p, 0.12, 0.155, 5)
      const thunder2 = windowShake(p, 0.21, 0.25, 5)
      const thunder3 = windowShake(p, 0.3, 0.34, 6)
      return {
        dx: swayX + thunder1.dx + thunder2.dx + thunder3.dx,
        dy: swayY + thunder1.dy + thunder2.dy + thunder3.dy
      }
    }
    case 'blackhole': {
      const envelope = Math.sin(p * Math.PI)
      return {
        dx: Math.sin(p * Math.PI * 16) * 5 * envelope,
        dy: -Math.sin(p * Math.PI) * 16 + Math.sin(p * Math.PI * 24) * 3 * envelope
      }
    }
    case 'jelly': {
      const envelope = Math.sin(p * Math.PI)
      return {
        dx: Math.sin(p * Math.PI * 6) * 28 * envelope,
        dy: -Math.abs(Math.sin(p * Math.PI * 5)) * 46 * (1 - p * 0.35) * (p < 0.96 ? 1 : (1 - p) / 0.04)
      }
    }
    case 'kungfu':
      return {
        dx: Math.sin(p * Math.PI * 10) * 26 * Math.sin(p * Math.PI),
        dy: -Math.abs(Math.sin(p * Math.PI * 10)) * 6 * Math.sin(p * Math.PI)
      }
    case 'disco': {
      const envelope = Math.sin(p * Math.PI)
      return {
        dx: Math.sin(p * Math.PI * 12) * 26 * envelope,
        dy: -Math.abs(Math.sin(p * Math.PI * 24)) * 9 * envelope
      }
    }
    case 'coffee':
      return windowShake(p, 0.62, 0.96, 2.2)
    case 'magic':
      return {
        dx: Math.sin(p * Math.PI * 4) * 8 * Math.sin(p * Math.PI),
        dy: -Math.sin(p * Math.PI) * 14
      }
    case 'ninja':
      return {
        dx: 0,
        dy: -Math.abs(Math.sin(p * Math.PI * 6)) * 10 * Math.sin(p * Math.PI)
      }
    case 'lucky':
      return {
        dx: Math.sin(p * Math.PI * 8) * 8 * Math.sin(p * Math.PI),
        dy: -Math.abs(Math.sin(p * Math.PI * 8)) * 12 * Math.sin(p * Math.PI)
      }
    case 'fish':
      return { dx: Math.sin(p * Math.PI * 4) * 4 * Math.sin(p * Math.PI), dy: 0 }
    case 'teleport': {
      if (p < 0.2) return { dx: 0, dy: 0 }
      if (p < 0.42) return { dx: 170, dy: -70 }
      if (p < 0.64) return { dx: -150, dy: -40 }
      return { dx: 0, dy: 0 }
    }
    case 'patrol':
      return computePatrolOffset(p, { x: 0, y: 0 }, {
        a: { x: -80, y: -40 },
        b: { x: 20, y: -60 },
        c: { x: 100, y: -20 }
      })
  }
}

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
