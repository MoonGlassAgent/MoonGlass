/**
 * 桌面宠物窗口（独立透明渲染页）
 *
 * 交互约定：
 * - 单击：弹跳 + 爱心 + 随机台词气泡
 * - 双击：显示并聚焦 MoonGlass 主窗口
 * - 拖拽：pointerdown 后由主进程按全局光标位置移动窗口（渲染端只负责起止与判定）
 * - 右键：原生菜单（打开主窗口 / 说句话 / 重置位置）
 */

import React, { useCallback, useEffect, useRef, useState } from 'react'
import ReactDOM from 'react-dom/client'
import petMascotUrl from './assets/moonglass-pet-3d.png'
import { initializeLocale, t, useTranslation, type MessageKey } from './i18n'
import { THEMES, getTheme, type ThemeId } from './theme'
import './pet.css'

const PETTED_LINES: readonly MessageKey[] = [
  'pet.lines.petted1',
  'pet.lines.petted2',
  'pet.lines.petted3',
  'pet.lines.petted4',
  'pet.lines.petted5'
]

const SAY_LINES: readonly MessageKey[] = ['pet.lines.say1', 'pet.lines.say2', 'pet.lines.say3']

const BUBBLE_DURATION_MS = 3400
const HAPPY_DURATION_MS = 620
const DRAG_THRESHOLD_PX = 4
const DOUBLE_CLICK_MS = 320

interface Heart {
  id: number
  dx: number
  delay: number
}

function randomOf<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

function PetApp(): React.JSX.Element {
  const { t: tr } = useTranslation()
  const [line, setLine] = useState<string | null>(null)
  const [lineSeq, setLineSeq] = useState(0)
  const [happy, setHappy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [hearts, setHearts] = useState<Heart[]>([])
  const [themeId, setThemeId] = useState<ThemeId>(() => getTheme())

  const bubbleTimer = useRef<number | undefined>(undefined)
  const happyTimer = useRef<number | undefined>(undefined)
  const heartTimers = useRef<number[]>([])
  const pointer = useRef({ active: false, moved: false, startX: 0, startY: 0 })
  const lastClickAt = useRef(0)
  const heartSeq = useRef(0)

  const showLine = useCallback((text: string): void => {
    setLine(text)
    setLineSeq((seq) => seq + 1)
    window.clearTimeout(bubbleTimer.current)
    bubbleTimer.current = window.setTimeout(() => setLine(null), BUBBLE_DURATION_MS)
  }, [])

  const spawnHearts = useCallback((): void => {
    const created: Heart[] = Array.from({ length: 3 }, () => ({
      id: ++heartSeq.current,
      dx: (Math.random() - 0.5) * 44,
      delay: Math.random() * 120
    }))
    setHearts((prev) => [...prev, ...created])
    const timer = window.setTimeout(() => {
      setHearts((prev) => prev.filter((item) => !created.some((c) => c.id === item.id)))
    }, 1300)
    heartTimers.current.push(timer)
  }, [])

  const react = useCallback((): void => {
    setHappy(true)
    spawnHearts()
    window.clearTimeout(happyTimer.current)
    happyTimer.current = window.setTimeout(() => setHappy(false), HAPPY_DURATION_MS)
  }, [spawnHearts])

  // 启动问候
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLine(t('pet.lines.hello'))
      setLineSeq((seq) => seq + 1)
      window.clearTimeout(bubbleTimer.current)
      bubbleTimer.current = window.setTimeout(() => setLine(null), BUBBLE_DURATION_MS)
    }, 600)
    return () => window.clearTimeout(timer)
  }, [])

  // 主进程右键菜单“说句话”或通知冒泡短句
  useEffect(() => {
    return window.moonglass.pet.onSayLine((customLine) => {
      react()
      showLine(customLine?.trim() || t(randomOf(SAY_LINES)))
    })
  }, [react, showLine])

  // 主题（主窗口切换主题后同步宠物配色）
  useEffect(() => {
    const onStorage = (event: StorageEvent): void => {
      if (event.key === 'moonglass-theme') setThemeId(getTheme())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    return () => {
      window.clearTimeout(bubbleTimer.current)
      window.clearTimeout(happyTimer.current)
      for (const timer of heartTimers.current) window.clearTimeout(timer)
    }
  }, [])

  function handleClick(): void {
    const now = Date.now()
    if (now - lastClickAt.current < DOUBLE_CLICK_MS) {
      lastClickAt.current = 0
      react()
      showLine(tr('pet.lines.openMain'))
      void window.moonglass.pet.showMainWindow()
      return
    }
    lastClickAt.current = now
    react()
    showLine(tr(randomOf(PETTED_LINES)))
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>): void {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    pointer.current = {
      active: true,
      moved: false,
      startX: event.screenX,
      startY: event.screenY
    }
    void window.moonglass.pet.beginDrag()
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    const state = pointer.current
    if (!state.active || state.moved) return
    if (Math.hypot(event.screenX - state.startX, event.screenY - state.startY) > DRAG_THRESHOLD_PX) {
      state.moved = true
      lastClickAt.current = 0
      setDragging(true)
      setLine(null)
    }
  }

  function finishPointer(event: React.PointerEvent<HTMLDivElement>, cancelled: boolean): void {
    const state = pointer.current
    if (!state.active) return
    state.active = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    void window.moonglass.pet.endDrag()
    if (state.moved) {
      setDragging(false)
      if (!cancelled) showLine(tr('pet.lines.dropped'))
      return
    }
    if (!cancelled) handleClick()
  }

  function onContextMenu(event: React.MouseEvent<HTMLDivElement>): void {
    event.preventDefault()
    void window.moonglass.pet.showContextMenu({
      openMain: tr('pet.menu.openMain'),
      say: tr('pet.menu.say'),
      resetPosition: tr('pet.menu.resetPosition'),
      closePet: tr('pet.menu.closePet')
    })
  }

  const accent = THEMES.find((item) => item.id === themeId)?.color ?? THEMES[0].color

  return (
    <div className="pet-stage" onContextMenu={onContextMenu}>
      {line !== null && (
        <div key={lineSeq} className="pet-bubble" role="status" aria-live="polite">
          {line}
        </div>
      )}
      <div
        className={`pet-character${happy ? ' is-happy' : ''}${dragging ? ' is-dragging' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={tr('pet.a11y')}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => finishPointer(event, false)}
        onPointerCancel={(event) => finishPointer(event, true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            handleClick()
          }
        }}
      >
        {hearts.map((heart) => (
          <span
            key={heart.id}
            className="pet-heart"
            style={{ '--dx': `${heart.dx}px`, animationDelay: `${heart.delay}ms` } as React.CSSProperties}
          >
            ♥
          </span>
        ))}
        <svg className="pet-svg" viewBox="0 0 120 124" aria-hidden="true">
          <defs>
            <radialGradient id="pet-aura-gradient" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
              <stop offset="65%" stopColor="#c4b5fd" stopOpacity="0.12" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* 地面阴影 */}
          <ellipse className="pet-shadow" cx="58" cy="118" rx="34" ry="5" fill="rgb(15 23 42 / 22%)" />

          {/* 主题同步柔光光晕 */}
          <circle className="pet-aura" cx="60" cy="62" r="52" fill="url(#pet-aura-gradient)" />

          {/* 星星点缀 */}
          <path
            className="pet-sparkle"
            d="M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4 Z"
            transform="translate(88 20) scale(0.95)"
            fill="#fde68a"
          />
          <path
            className="pet-sparkle delay-1"
            d="M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4 Z"
            transform="translate(14 28) scale(0.75)"
            fill="#c7d2fe"
          />
          <path
            className="pet-sparkle delay-2"
            d="M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4 Z"
            transform="translate(108 94) scale(0.7)"
            fill="#fde68a"
          />

          {/* MoonGlass 立体化形象（3D 透明底） */}
          <image
            className="pet-logo"
            href={petMascotUrl}
            x="3"
            y="4"
            width="114"
            height="114"
            preserveAspectRatio="xMidYMid meet"
          />

          {/* 镜片交互光效与微表情（坐标与 moonglass-pet-3d.png 左右镜片中心精准对齐） */}
          {dragging ? (
            <g className="pet-lens-expr" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M38.2 61.6 L45.4 65.4 L38.2 69.2" />
              <path d="M80.3 61.6 L73.1 65.4 L80.3 69.2" />
            </g>
          ) : happy ? (
            <g className="pet-lens-expr" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round">
              <path d="M36.2 66.8 Q42.0 59.8 47.8 66.8" />
              <path d="M70.7 66.8 Q76.5 59.8 82.3 66.8" />
            </g>
          ) : (
            <g className="pet-lens-glint">
              <circle cx="38.2" cy="61.5" r="2.2" fill="#ffffff" />
              <circle cx="72.7" cy="61.5" r="2.2" fill="#ffffff" />
            </g>
          )}
        </svg>
      </div>
    </div>
  )
}

initializeLocale()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PetApp />
  </React.StrictMode>
)

window.addEventListener('error', (event) => console.error('[pet-window-error]', event.error ?? event.message))
window.addEventListener('unhandledrejection', (event) => console.error('[pet-unhandled-rejection]', event.reason))
