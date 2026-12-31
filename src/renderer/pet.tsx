/**
 * 桌面宠物窗口（独立透明渲染页）
 *
 * 交互约定（说话与整活均在互动过程中随机自然触发，不设专门菜单项）：
 * - 单击：随机说一句话或随机表演一段才艺（短暂延迟与双击区分）
 * - 表演途中轻点：冒爱心并搭一句话，不打断正在进行的表演
 * - 双击：取消待执行的单击互动，显示并聚焦 MoonGlass 主窗口
 * - 拖拽：移动超过阈值才由主进程移动窗口；整活途中拖动会原地收势跟随光标
 * - 闲置：每隔一段时间在桌面上自发地说句话或偶尔露一手
 * - 键盘：Enter / Space 随机互动一次
 * - 右键：仅“打开 MoonGlass”与“关闭桌宠”两项
 */

import React, { useCallback, useEffect, useRef, useState } from 'react'
import ReactDOM from 'react-dom/client'
import type { PetPatrolContext, PetTrickId } from '@shared/pet'
import petMascotUrl from './assets/moonglass-pet-3d.png'
import { initializeLocale, t, useTranslation, type MessageKey } from './i18n'
import { THEMES, getTheme, type ThemeId } from './theme'
import {
  PETTED_LINES,
  PET_TRICK_SPEECH_CUES,
  SAY_LINES,
  bubbleDurationMs
} from './pet/petLines'
import {
  TrickBackLayer,
  TrickBodyOverlay,
  TrickDefs,
  TrickFrontLayer
} from './pet/PetTrickScenes'
import './pet.css'

type PetMood = 'normal' | 'happy' | 'shock' | 'dizzy' | 'star'

const TRICK_START_MOOD: Partial<Record<PetTrickId, PetMood>> = {
  rocket: 'happy',
  cannon: 'shock',
  jelly: 'happy',
  kungfu: 'normal',
  disco: 'happy',
  coffee: 'star',
  magic: 'happy',
  lucky: 'happy',
  fish: 'normal'
}

const DOUBLE_CLICK_MS = 280
const DRAG_THRESHOLD_PX = 4
const TRICK_CLICK_CHANCE = 0.38
const AMBIENT_TRICK_CHANCE = 0.26

interface Heart {
  id: number
  dx: number
  delay: number
}

function randomOf<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

/** 随机挑一句且避免与上一句完全相同 */
function pickLine(list: readonly MessageKey[], lastKeyRef: React.MutableRefObject<string | null>): string {
  let key = randomOf(list)
  for (let guard = 0; guard < 6 && key === lastKeyRef.current; guard += 1) key = randomOf(list)
  lastKeyRef.current = key
  return t(key)
}

function LensExpression({ mood, happy }: { mood: PetMood; happy: boolean }): React.JSX.Element {
  if (happy || mood === 'happy') {
    return (
      <g className="pet-lens-expr" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round">
        <path d="M-25.5 9 Q-18.5 1 -11.5 9" />
        <path d="M11.5 9 Q18.5 1 25.5 9" />
      </g>
    )
  }
  if (mood === 'shock') {
    return (
      <g className="pet-lens-expr" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-23 0 L-13 6 L-23 12" />
        <path d="M23 0 L13 6 L23 12" />
      </g>
    )
  }
  if (mood === 'dizzy') {
    return (
      <g className="pet-lens-expr" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round">
        <path d="M-18.5 6 m-6 0 a6 6 0 1 1 12 0 a4 4 0 1 1 -8 0 a2 2 0 1 1 4 0" />
        <path d="M18.5 6 m-6 0 a6 6 0 1 1 12 0 a4 4 0 1 1 -8 0 a2 2 0 1 1 4 0" />
      </g>
    )
  }
  if (mood === 'star') {
    return (
      <g fill="#fef08a" stroke="#ffffff" strokeWidth="1.2" strokeLinejoin="round">
        <path d="M-18.5 -3 L-16.5 4 L-9.5 6 L-16.5 8 L-18.5 15 L-20.5 8 L-27.5 6 L-20.5 4 Z" />
        <path d="M18.5 -3 L20.5 4 L27.5 6 L20.5 8 L18.5 15 L16.5 8 L9.5 6 L16.5 4 Z" />
      </g>
    )
  }
  return (
    <g className="pet-lens-glint">
      <circle cx="-22.3" cy="2" r="2.2" fill="#ffffff" />
      <circle cx="14.2" cy="2" r="2.2" fill="#ffffff" />
    </g>
  )
}

function PetApp(): React.JSX.Element {
  const { t: tr } = useTranslation()
  const [line, setLine] = useState<string | null>(null)
  const [lineSeq, setLineSeq] = useState(0)
  const [happy, setHappy] = useState(false)
  const [mood, setMood] = useState<PetMood>('normal')
  const [dragging, setDragging] = useState(false)
  const [hearts, setHearts] = useState<Heart[]>([])
  const [activeTrick, setActiveTrick] = useState<{ id: PetTrickId; seq: number; patrol?: PetPatrolContext } | null>(null)
  const [themeId, setThemeId] = useState<ThemeId>(() => getTheme())

  const bubbleTimer = useRef<number | undefined>(undefined)
  const happyTimer = useRef<number | undefined>(undefined)
  const heartTimers = useRef<number[]>([])
  const trickTimers = useRef<number[]>([])
  const ambientTimer = useRef<number | undefined>(undefined)
  const clickTimer = useRef<number | undefined>(undefined)
  const pointer = useRef({ active: false, moved: false, dragSession: false, startX: 0, startY: 0 })
  const lastClickAt = useRef(0)
  const lastLineKey = useRef<string | null>(null)
  const lastInteractAt = useRef(0)
  const activeTrickRef = useRef<PetTrickId | null>(null)
  const draggingRef = useRef(false)
  const heartSeq = useRef(0)

  const showLine = useCallback((text: string): void => {
    lastInteractAt.current = Date.now()
    setLine(text)
    setLineSeq((seq) => seq + 1)
    window.clearTimeout(bubbleTimer.current)
    bubbleTimer.current = window.setTimeout(() => setLine(null), bubbleDurationMs(text))
  }, [])

  const clearTrickTimers = useCallback((): void => {
    for (const timer of trickTimers.current) window.clearTimeout(timer)
    trickTimers.current = []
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
      heartTimers.current = heartTimers.current.filter((item) => item !== timer)
    }, 1300)
    heartTimers.current.push(timer)
  }, [])

  const react = useCallback((): void => {
    setHappy(true)
    spawnHearts()
    window.clearTimeout(happyTimer.current)
    happyTimer.current = window.setTimeout(() => setHappy(false), 620)
  }, [spawnHearts])

  const stopLocalTrick = useCallback((): void => {
    clearTrickTimers()
    activeTrickRef.current = null
    setActiveTrick(null)
    setMood('normal')
  }, [clearTrickTimers])

  // 启动问候
  useEffect(() => {
    const timer = window.setTimeout(() => {
      showLine(t('pet.lines.hello'))
    }, 600)
    return () => window.clearTimeout(timer)
  }, [showLine])

  // 主进程通知冒泡短句（或外部 SayLine 指令）
  useEffect(() => {
    return window.moonglass.pet.onSayLine((customLine) => {
      if (!activeTrickRef.current) react()
      if (customLine?.trim()) showLine(customLine.trim())
      else showLine(pickLine(SAY_LINES, lastLineKey))
    })
  }, [react, showLine])

  // 主进程下发整活指令：分阶段台词 + 表情切换 + 结束时复原
  useEffect(() => {
    return window.moonglass.pet.onPlayTrick(({ id, durationMs, patrol }) => {
      clearTrickTimers()
      setHappy(false)
      activeTrickRef.current = id
      setActiveTrick((prev) => ({ id, seq: (prev?.seq ?? 0) + 1, ...(patrol ? { patrol } : {}) }))
      setMood(TRICK_START_MOOD[id] ?? 'normal')
      setLine(null)

      for (const cue of PET_TRICK_SPEECH_CUES[id]) {
        const timer = window.setTimeout(() => showLine(t(cue.key)), cue.atMs)
        trickTimers.current.push(timer)
      }
      if (id === 'ninja') {
        trickTimers.current.push(window.setTimeout(() => setMood('dizzy'), 5050))
      }
      if (id === 'patrol') {
        trickTimers.current.push(window.setTimeout(() => setMood('happy'), 11850))
      }
      trickTimers.current.push(
        window.setTimeout(() => {
          activeTrickRef.current = null
          setActiveTrick(null)
          setMood('normal')
          lastInteractAt.current = Date.now()
        }, durationMs)
      )
    })
  }, [clearTrickTimers, showLine])

  // 整活被拖拽打断时收势
  useEffect(() => {
    return window.moonglass.pet.onStopTrick(() => {
      const wasActive = activeTrickRef.current !== null
      stopLocalTrick()
      if (wasActive) showLine(t('pet.lines.interrupt'))
    })
  }, [showLine, stopLocalTrick])

  // 闲置时的自发互动：安静一段时间后随机说句话，偶尔主动露一手
  useEffect(() => {
    const schedule = (delayMs: number): void => {
      window.clearTimeout(ambientTimer.current)
      ambientTimer.current = window.setTimeout(tick, delayMs)
    }
    const tick = (): void => {
      const now = Date.now()
      const busy =
        document.hidden ||
        activeTrickRef.current !== null ||
        draggingRef.current ||
        now - lastInteractAt.current < 15000
      if (busy) {
        schedule(16000)
        return
      }
      if (Math.random() < AMBIENT_TRICK_CHANCE) {
        void window.moonglass.pet.playTrick('random')
      } else {
        showLine(pickLine(SAY_LINES, lastLineKey))
      }
      schedule(38000 + Math.random() * 32000)
    }
    schedule(26000 + Math.random() * 16000)
    return () => window.clearTimeout(ambientTimer.current)
  }, [showLine])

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
      window.clearTimeout(clickTimer.current)
      for (const timer of heartTimers.current) window.clearTimeout(timer)
      clearTrickTimers()
    }
  }, [clearTrickTimers])

  /** 单击随机互动：概率触发随机才艺，其余随机说抚摸台词或段子/名言 */
  const triggerRandomInteraction = useCallback((): void => {
    if (activeTrickRef.current) {
      // 表演途中轻点：搭一句话助兴，不抢占当前表演
      react()
      showLine(pickLine(SAY_LINES, lastLineKey))
      return
    }
    react()
    if (Math.random() < TRICK_CLICK_CHANCE) {
      void window.moonglass.pet.playTrick('random')
    } else {
      const pool = Math.random() < 0.45 ? PETTED_LINES : SAY_LINES
      showLine(pickLine(pool, lastLineKey))
    }
  }, [react, showLine])

  function handleClick(): void {
    const now = Date.now()
    lastInteractAt.current = now
    if (now - lastClickAt.current < DOUBLE_CLICK_MS) {
      window.clearTimeout(clickTimer.current)
      clickTimer.current = undefined
      lastClickAt.current = 0
      react()
      showLine(tr('pet.lines.openMain'))
      void window.moonglass.pet.showMainWindow()
      return
    }
    lastClickAt.current = now
    window.clearTimeout(clickTimer.current)
    clickTimer.current = window.setTimeout(() => {
      clickTimer.current = undefined
      triggerRandomInteraction()
    }, DOUBLE_CLICK_MS)
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>): void {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const trickActive = activeTrickRef.current !== null
    pointer.current = {
      active: true,
      moved: false,
      dragSession: !trickActive,
      startX: event.screenX,
      startY: event.screenY
    }
    lastInteractAt.current = Date.now()
    // 表演途中先不进入拖拽轮询，轻点只是搭话，移动超过阈值再正式拖拽
    if (!trickActive) void window.moonglass.pet.beginDrag()
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    const state = pointer.current
    if (!state.active || state.moved) return
    if (Math.hypot(event.screenX - state.startX, event.screenY - state.startY) > DRAG_THRESHOLD_PX) {
      state.moved = true
      lastClickAt.current = 0
      window.clearTimeout(clickTimer.current)
      clickTimer.current = undefined
      if (!state.dragSession) {
        state.dragSession = true
        void window.moonglass.pet.beginDrag()
      }
      draggingRef.current = true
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
    if (state.dragSession) void window.moonglass.pet.endDrag()
    if (state.moved) {
      draggingRef.current = false
      setDragging(false)
      if (!cancelled && !activeTrickRef.current) showLine(tr('pet.lines.dropped'))
      else lastInteractAt.current = Date.now()
      return
    }
    if (!cancelled) handleClick()
  }

  function onContextMenu(event: React.MouseEvent<HTMLDivElement>): void {
    event.preventDefault()
    void window.moonglass.pet.showContextMenu({
      openMain: tr('pet.menu.openMain'),
      closePet: tr('pet.menu.closePet')
    })
  }

  const accent = THEMES.find((item) => item.id === themeId)?.color ?? THEMES[0].color
  const trickId = activeTrick?.id ?? null
  const showLensExpr = trickId !== 'cloud' && trickId !== 'disco' && trickId !== 'fish'

  return (
    <div
      className={`pet-stage${activeTrick ? ' is-wide' : ''}${happy && !activeTrick ? ' is-happy' : ''}${dragging ? ' is-dragging' : ''}`}
      onContextMenu={onContextMenu}
    >
      {line !== null && (
        <div key={lineSeq} className="pet-bubble" role="status" aria-live="polite">
          {line}
        </div>
      )}
      {hearts.map((heart) => (
        <span
          key={heart.id}
          className="pet-heart"
          style={{ '--dx': `${heart.dx}px`, animationDelay: `${heart.delay}ms` } as React.CSSProperties}
        >
          ♥
        </span>
      ))}

      <div className="pet-canvas">
        <svg className="pet-svg" viewBox="0 0 520 440" aria-hidden="true">
          <defs>
            <radialGradient id="pet-aura-gradient" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
              <stop offset="65%" stopColor="#c4b5fd" stopOpacity="0.12" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </radialGradient>
          </defs>
          <TrickDefs />

          {/* 地面阴影与主题柔光 */}
          <ellipse
            className="pet-shadow"
            cx="260"
            cy="401"
            rx="34"
            ry="5"
            fill="rgb(15 23 42 / 22%)"
            style={trickId === 'blackhole' ? { opacity: 0.2 } : undefined}
          />
          <circle className="pet-aura" cx="260" cy="338" r="52" fill="url(#pet-aura-gradient)" />

          <TrickBackLayer key={`back-${activeTrick?.seq ?? 0}`} id={trickId} accent={accent} patrol={activeTrick?.patrol} />

          {/* MoonGlass 立体化形象（局部原点为月灵中心） */}
          <g className={trickId === 'rocket' ? 'rocket-flight-lift' : undefined}>
          <g transform="translate(260 338)">
            <g key={activeTrick?.seq ?? 'idle'} className={`pet-body-anim${trickId ? ` tb-${trickId}` : ''}`}>
              {trickId !== 'cloud' && (
                <image
                  className="pet-logo"
                  href={petMascotUrl}
                  x="-57"
                  y="-54"
                  width="114"
                  height="114"
                  preserveAspectRatio="xMidYMid meet"
                />
              )}
              {showLensExpr && (
                dragging ? (
                  <LensExpression mood="shock" happy={false} />
                ) : trickId === 'patrol' && mood === 'normal' ? (
                  <g className="patrol-eye-dart">
                    <circle cx="-18.5" cy="6" r="3.2" fill="#ffffff" />
                    <circle cx="18.5" cy="6" r="3.2" fill="#ffffff" />
                  </g>
                ) : (
                  <LensExpression mood={mood} happy={happy} />
                )
              )}
              {trickId !== 'rocket' && (
                <TrickBodyOverlay
                  key={`body-${activeTrick?.seq ?? 0}`}
                  id={trickId}
                  accent={accent}
                  patrol={activeTrick?.patrol}
                />
              )}
            </g>
            {trickId === 'rocket' && (
              <TrickBodyOverlay key={`rocket-${activeTrick?.seq ?? 0}`} id="rocket" accent={accent} />
            )}
          </g>
          </g>

          <TrickFrontLayer
            key={`front-${activeTrick?.seq ?? 0}`}
            id={trickId}
            accent={accent}
            patrol={activeTrick?.patrol}
          />

          {!trickId && (
            <g>
              <g transform="translate(326 290) scale(0.95)">
                <path className="pet-sparkle" d="M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4 Z" fill="#fde68a" />
              </g>
              <g transform="translate(194 300) scale(0.75)">
                <path className="pet-sparkle delay-1" d="M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4 Z" fill="#c7d2fe" />
              </g>
              <g transform="translate(324 374) scale(0.7)">
                <path className="pet-sparkle delay-2" d="M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4 Z" fill="#fde68a" />
              </g>
            </g>
          )}
        </svg>
      </div>

      <div
        className={`pet-hitbox${dragging ? ' is-dragging' : ''}`}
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
            triggerRandomInteraction()
          }
        }}
      />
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
