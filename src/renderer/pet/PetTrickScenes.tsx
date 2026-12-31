/**
 * 桌面宠物 13 套整活场景的 SVG 绘制组件
 *
 * 约定：
 * - 坐标系为 520×440 逻辑画布，宠物脚下锚点 (260, 400)，月灵本体中心 (260, 338)。
 * - 所有位移动画都放在已定位的父级 <g transform="translate(x y)"> 的子节点上，
 *   避免 CSS transform 覆盖 SVG transform 属性，且旋转缩放天然围绕局部 (0,0)。
 * - 所有粒子/分阶段动画用相对组件挂载时间的 CSS animation + delay，随动作切换自动重播。
 */

import React from 'react'
import {
  PATROL_LENS_RADIUS,
  PATROL_LENS_SVG,
  computeMagnifierImagePlacement,
  type PetPatrolContext,
  type PetTrickId
} from '@shared/pet'
import petMascotUrl from '../assets/moonglass-pet-3d.png'

interface SceneProps {
  id: PetTrickId | null
  accent: string
  patrol?: PetPatrolContext
}

function rand(seed: number, salt = 0): number {
  const x = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

function range(count: number): number[] {
  return Array.from({ length: count }, (_, i) => i)
}

/** 放射状粒子爆发（burst 在 delay 秒后开始向外飞散并淡出） */
function Burst({
  x,
  y,
  delay,
  count = 12,
  radius = 56,
  colors = ['#fbbf24', '#f472b6', '#60a5fa', '#a78bfa'],
  dotRadius = 3.5,
  duration = 0.85,
  shape = 'circle'
}: {
  x: number
  y: number
  delay: number
  count?: number
  radius?: number
  colors?: readonly string[]
  dotRadius?: number
  duration?: number
  shape?: 'circle' | 'square' | 'star'
}): React.JSX.Element {
  return (
    <g transform={`translate(${x} ${y})`}>
      {range(count).map((i) => {
        const angle = (Math.PI * 2 * i) / count + rand(i, x + y) * 0.45
        const dist = radius * (0.55 + rand(i, y) * 0.55)
        const dx = Math.cos(angle) * dist
        const dy = Math.sin(angle) * dist
        const style = {
          '--dx': `${dx.toFixed(1)}px`,
          '--dy': `${dy.toFixed(1)}px`,
          animationDelay: `${delay}s`,
          animationDuration: `${duration}s`
        } as React.CSSProperties
        const color = colors[i % colors.length]
        return (
          <g key={i} className="fx-burst" style={style}>
            {shape === 'square' ? (
              <rect x={-dotRadius} y={-dotRadius} width={dotRadius * 2} height={dotRadius * 2} rx="1" fill={color} />
            ) : shape === 'star' ? (
              <path
                d={`M0 ${-dotRadius * 1.6} L${dotRadius * 0.4} ${-dotRadius * 0.4} L${dotRadius * 1.6} 0 L${dotRadius * 0.4} ${dotRadius * 0.4} L0 ${dotRadius * 1.6} L${-dotRadius * 0.4} ${dotRadius * 0.4} L${-dotRadius * 1.6} 0 L${-dotRadius * 0.4} ${-dotRadius * 0.4} Z`}
                fill={color}
              />
            ) : (
              <circle r={dotRadius * (0.7 + rand(i, 7) * 0.5)} fill={color} />
            )}
          </g>
        )
      })}
    </g>
  )
}

const RAINBOW_COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6']
const CANNON_SHOT_S = [0.82, 1.7, 2.58, 3.47]

export function TrickDefs(): React.JSX.Element {
  return (
    <defs>
      <radialGradient id="fx-flame-outer" cx="50%" cy="0%" r="80%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="35%" stopColor="#fde047" />
        <stop offset="75%" stopColor="#f97316" />
        <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="fx-rocket-body" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#cbd5e1" />
        <stop offset="45%" stopColor="#f8fafc" />
        <stop offset="100%" stopColor="#94a3b8" />
      </linearGradient>
      <linearGradient id="fx-cannon-metal" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#1e293b" />
        <stop offset="45%" stopColor="#64748b" />
        <stop offset="100%" stopColor="#0f172a" />
      </linearGradient>
      <radialGradient id="fx-cloud-fill" cx="45%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="75%" stopColor="#f1f5f9" />
        <stop offset="100%" stopColor="#cbd5e1" />
      </radialGradient>
      <linearGradient id="fx-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="50%" stopColor="#facc15" />
        <stop offset="100%" stopColor="#ca8a04" />
      </linearGradient>
      <linearGradient id="fx-hat-purple" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#8b5cf6" />
        <stop offset="100%" stopColor="#4c1d95" />
      </linearGradient>
      <radialGradient id="fx-lightning-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#e0f2fe" stopOpacity="1" />
        <stop offset="55%" stopColor="#bae6fd" stopOpacity="0.5" />
        <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="fx-burst-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
        <stop offset="40%" stopColor="#fb923c" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
      </radialGradient>
      <clipPath id="patrol-lens-clip">
        <circle cx={PATROL_LENS_SVG.x} cy={PATROL_LENS_SVG.y} r={PATROL_LENS_RADIUS} />
      </clipPath>
      <filter id="fx-soft-glow" x="-60%" y="-60%" width="220%" height="220%">
        <feGaussianBlur stdDeviation="3" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  )
}

/** 宠物本体背后的场景（彩虹、聚光灯、魔法阵、火箭尾焰等） */
export function TrickBackLayer({ id, accent }: SceneProps): React.JSX.Element | null {
  switch (id) {
    case 'rocket':
      return (
        <g>
          {/* 速度线（升空与特技段出现） */}
          <g className="rocket-speed-window">
            {range(12).map((i) => (
              <g key={i} transform={`translate(${95 + i * 30} ${160 + rand(i, 3) * 120})`}>
                <line
                  x1="0"
                  y1="-24"
                  x2="0"
                  y2="24"
                  stroke="#bae6fd"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="rocket-speed-line"
                  style={{ animationDelay: `${(rand(i, 5) * 0.5).toFixed(2)}s` }}
                />
              </g>
            ))}
          </g>
          {/* 高空星光 */}
          <g className="rocket-stars-window">
            {range(14).map((i) => {
              const x = 70 + rand(i, 11) * 380
              const y = 60 + rand(i, 12) * 200
              return (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={1.6 + rand(i, 13) * 1.8}
                  fill={i % 2 ? '#fde68a' : '#e0e7ff'}
                  className="pet-twinkle-dot"
                  style={{ animationDelay: `${(rand(i, 14) * 1.6).toFixed(2)}s` }}
                />
              )
            })}
          </g>
          {/* 尾焰（跟随箭体同步升降）与地面浓烟（向两侧翻滚扩散） */}
          <g className="rocket-flame-position">
            <g className="rocket-flame-window">
              <g className="rocket-flame-flicker">
                <path d="M-26 0 C-36 40 -16 82 0 116 C16 82 36 40 26 0 Z" fill="url(#fx-flame-outer)" opacity="0.95" />
                <path d="M-15 0 C-19 28 -8 54 0 76 C8 54 19 28 15 0 Z" fill="#fef08a" opacity="0.98" />
                <path d="M-8 0 C-8 14 -4 28 0 42 C4 28 8 14 8 0 Z" fill="#ffffff" />
              </g>
            </g>
          </g>
          <g transform="translate(260 396)">
            <g className="rocket-smoke-window">
              {range(18).map((i) => {
                const side = i % 2 ? 1 : -1
                return (
                  <circle
                    key={i}
                    cx={side * (10 + rand(i, 21) * 20)}
                    cy={4 + rand(i, 22) * 16}
                    r={10 + rand(i, 23) * 11}
                    fill={i % 3 === 0 ? '#cbd5e1' : '#f1f5f9'}
                    className="rocket-smoke-puff"
                    style={
                      {
                        '--sx': `${(side * (36 + rand(i, 25) * 70)).toFixed(1)}px`,
                        animationDelay: `${(rand(i, 24) * 1.6).toFixed(2)}s`
                      } as React.CSSProperties
                    }
                  />
                )
              })}
            </g>
          </g>
          {/* 降落伞绳 */}
          <g transform="translate(260 338)">
            <g className="rocket-chute-body">
              <path d="M-50 -88 L-18 -24 M50 -88 L18 -24 M-25 -100 L-10 -30 M25 -100 L10 -30" stroke="#cbd5e1" strokeWidth="1.5" />
            </g>
          </g>
        </g>
      )

    case 'cloud':
      return (
        <g>
          {/* 彩虹：雨后 6.8s 开始逐色绘出 */}
          <g className="rainbow-group">
            {RAINBOW_COLORS.map((color, i) => {
              const r = 196 - i * 8.5
              return (
                <path
                  key={color}
                  d={`M ${260 - r} 400 A ${r} ${r} 0 0 1 ${260 + r} 400`}
                  fill="none"
                  stroke={color}
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  pathLength={100}
                  className="rainbow-arc"
                  style={{ animationDelay: `${(6.8 + i * 0.08).toFixed(2)}s` }}
                />
              )
            })}
            {/* 彩虹星星闪点 */}
            <g className="rainbow-sparkles-window">
              {range(14).map((i) => {
                const angle = Math.PI * (0.12 + (i / 13) * 0.76)
                const r = 170
                const x = 260 - Math.cos(angle) * r
                const y = 400 - Math.sin(angle) * r
                return (
                  <path
                    key={i}
                    d={`M${x} ${y - 6} L${x + 1.6} ${y - 1.6} L${x + 6} ${y} L${x + 1.6} ${y + 1.6} L${x} ${y + 6} L${x - 1.6} ${y + 1.6} L${x - 6} ${y} L${x - 1.6} ${y - 1.6} Z`}
                    fill="#fef08a"
                    className="pet-twinkle-dot"
                    style={{ animationDelay: `${(i * 0.21).toFixed(2)}s` }}
                  />
                )
              })}
            </g>
          </g>
          {/* 雨后太阳 */}
          <g transform="translate(434 74)">
            <g className="cloud-sun-window">
              <circle r="44" fill="#fde047" opacity="0.22" />
              <circle r="28" fill="#facc15" />
              {range(8).map((i) => (
                <line
                  key={i}
                  x1="0"
                  y1="-36"
                  x2="0"
                  y2="-46"
                  stroke="#facc15"
                  strokeWidth="4"
                  strokeLinecap="round"
                  transform={`rotate(${i * 45})`}
                />
              ))}
            </g>
          </g>
          {/* 地面水洼与涟漪 */}
          <ellipse cx="260" cy="401" rx="86" ry="7" fill="#60a5fa" className="cloud-puddle" />
          {range(10).map((i) => (
            <ellipse
              key={i}
              cx={185 + i * 17}
              cy={400}
              rx="10"
              ry="2.2"
              fill="none"
              stroke="#93c5fd"
              strokeWidth="1.4"
              className="cloud-ripple"
              style={{ animationDelay: `${(3.15 + i * 0.33).toFixed(2)}s` }}
            />
          ))}
          {/* 闪电时的柔和电光 */}
          <circle cx="260" cy="285" r="190" fill="url(#fx-lightning-glow)" className="cloud-flash-overlay" />
          {/* 魔法、黑洞等其他场景按需在此扩展 */}
        </g>
      )

    case 'blackhole':
      return (
        <g>
          {/* 引力漩涡背景 */}
          <g transform="translate(260 338)">
            <g className="blackhole-disk-window">
              <ellipse rx="132" ry="36" fill="none" stroke="#a855f7" strokeWidth="10" opacity="0.22" className="blackhole-spin-slow" />
              <ellipse rx="116" ry="30" fill="none" stroke="#f97316" strokeWidth="7" strokeDasharray="18 12" opacity="0.7" className="blackhole-spin-fast" />
              <ellipse rx="88" ry="22" fill="none" stroke="#e9d5ff" strokeWidth="3" strokeDasharray="8 10" opacity="0.8" className="blackhole-spin-fast" />
            </g>
          </g>
          {/* 地面引力波纹 */}
          <ellipse cx="260" cy="401" rx="90" ry="9" fill="none" stroke="#a855f7" strokeWidth="2" className="blackhole-ground-wave" />
        </g>
      )

    case 'kungfu':
      return (
        <g>
          <g transform="translate(260 344)">
            <g className="kungfu-aura-window">
              <circle r="86" fill="none" stroke={accent} strokeWidth="3" strokeDasharray="22 14" opacity="0.55" className="spin-cw" />
              <circle r="72" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="10 16" opacity="0.6" className="spin-ccw" />
            </g>
          </g>
        </g>
      )

    case 'disco':
      return (
        <g>
          {/* 扫动聚光灯 */}
          <g transform="translate(40 -20)">
            <polygon points="0,0 -120,420 110,420" fill="#f472b6" className="disco-beam beam-1" opacity="0.24" />
          </g>
          <g transform="translate(260 -30)">
            <polygon points="0,0 -130,420 130,420" fill="#38bdf8" className="disco-beam beam-2" opacity="0.24" />
          </g>
          <g transform="translate(480 -20)">
            <polygon points="0,0 -110,420 120,420" fill="#a78bfa" className="disco-beam beam-3" opacity="0.24" />
          </g>
          {/* 迪斯科球 */}
          <g transform="translate(426 102)">
            <line x1="0" y1="-92" x2="0" y2="-32" stroke="#94a3b8" strokeWidth="2" />
            <g className="disco-ball">
              <circle r="28" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />
              <path d="M-27 -8 H27 M-26 8 H26 M-18 -20 H18 M-18 20 H18 M-8 -27 V27 M8 -27 V27" stroke="#94a3b8" strokeWidth="1.2" />
              <rect x="-10" y="-12" width="7" height="7" fill="#f472b6" />
              <rect x="6" y="2" width="7" height="7" fill="#38bdf8" />
              <rect x="-14" y="10" width="6" height="6" fill="#facc15" />
            </g>
            <circle r="40" fill="#f472b6" opacity="0.12" className="disco-ball-halo" />
          </g>
          {/* 地面光斑 */}
          {range(16).map((i) => (
            <rect
              key={i}
              x={80 + rand(i, 40) * 360}
              y={250 + rand(i, 41) * 150}
              width="6"
              height="6"
              rx="1.5"
              fill={['#f472b6', '#38bdf8', '#facc15', '#a78bfa'][i % 4]}
              className="disco-tile"
              style={{ animationDelay: `${(i * 0.13).toFixed(2)}s` }}
            />
          ))}
        </g>
      )

    case 'magic':
      return (
        <g transform="translate(260 398)">
          <g className="magic-circle-window">
            <g className="spin-cw-slow">
              <ellipse rx="118" ry="28" fill="rgba(168,85,247,0.12)" stroke="#a855f7" strokeWidth="3" />
              <ellipse rx="96" ry="22" fill="none" stroke="#fbbf24" strokeWidth="1.6" strokeDasharray="8 8" />
              <path d="M-90 0 L45 -20 L-45 20 L90 0 L-45 -20 L45 20 Z" fill="none" stroke="#c4b5fd" strokeWidth="1.5" opacity="0.75" />
            </g>
          </g>
        </g>
      )

    case 'teleport':
      return (
        <g>
          {[0.95, 2.25, 3.48, 4.65].map((delay, i) => (
            <g key={i} transform={`translate(260 ${i % 2 ? 270 : 338})`}>
              <circle
                r="30"
                fill="none"
                stroke="#22d3ee"
                strokeWidth="3"
                className="teleport-ring"
                style={{ animationDelay: `${delay}s` }}
              />
            </g>
          ))}
        </g>
      )

    default:
      return null
  }
}

/** 叠加在月灵本体上的道具/装扮，或云朵整体形象（局部坐标以月灵中心为原点） */
export function TrickBodyOverlay({ id }: SceneProps): React.JSX.Element | null {
  switch (id) {
    case 'patrol':
      return (
        <g>
          {/* 侦探猎鹿帽 */}
          <g className="patrol-hat-in">
            <ellipse cx="0" cy="-38" rx="48" ry="9" fill="#c29b62" stroke="#8c5e2a" strokeWidth="2" />
            <path d="M-38 -40 C-40 -78 40 -78 38 -40 Z" fill="#d6b37c" stroke="#8c5e2a" strokeWidth="2" />
            <path d="M-8 -72 C-22 -84 -28 -70 -12 -68 M8 -72 C22 -84 28 -70 12 -68" fill="#c29b62" stroke="#8c5e2a" strokeWidth="2" />
            <circle cx="0" cy="-71" r="5" fill="#b45309" />
            <path d="M0 -60 L2.5 -54 L9 -54 L4 -50 L6 -44 L0 -48 L-6 -44 L-4 -50 L-9 -54 L-2.5 -54 Z" fill="#fbbf24" />
          </g>
          {/* 摸一摸小手套（0–2.8s 巡逻摸找阶段） */}
          <g className="patrol-paw-window">
            <g className="patrol-paw-pat">
              <rect x="36" y="14" width="14" height="24" rx="5" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="1.5" />
              <circle cx="46" cy="36" r="12" fill="#ffffff" stroke="#64748b" strokeWidth="2" />
              <circle cx="54" cy="29" r="4.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" />
              <circle cx="57" cy="36" r="4.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" />
              <circle cx="54" cy="43" r="4.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" />
            </g>
          </g>
          {/* 信号探针（3.8–6.8s 探针探测阶段伸出戳探） */}
          <g className="patrol-probe-window">
            <g transform="rotate(24)">
              <g className="patrol-probe-extend">
                <rect x="28" y="-8" width="50" height="16" rx="5" fill="#475569" stroke="#1e293b" strokeWidth="2" />
                <rect x="34" y="-5" width="16" height="4" rx="2" fill="#38bdf8" />
                <rect x="76" y="-3.5" width="46" height="7" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.5" />
                <circle cx="128" cy="0" r="8" fill="#22d3ee" stroke="#0e7490" strokeWidth="2" filter="url(#fx-soft-glow)" />
                <circle cx="128" cy="0" r="14" fill="#67e8f9" opacity="0.28" className="patrol-tip-pulse" />
              </g>
            </g>
          </g>
        </g>
      )
    case 'rocket':
      return (
        <g>
          {/* 金属箭体环（留出舷窗露出月灵眼睛），外层 path 镂空圆窗 */}
          <g className="rocket-shell-window">
            <path
              d="M0 -68 C38 -68 58 -36 58 0 L58 46 C58 56 48 62 36 62 L-36 62 C-48 62 -58 56 -58 46 L-58 0 C-58 -36 -38 -68 0 -68 Z M0 -24 A24 24 0 1 0 0 24 A24 24 0 1 0 0 -24 Z"
              fill="url(#fx-rocket-body)"
              fillRule="evenodd"
              stroke="#64748b"
              strokeWidth="2"
            />
            {/* 顶部锥帽与条纹 */}
            <path d="M-46 -44 C-28 -72 28 -72 46 -44 Z" fill="#ef4444" />
            <path d="M-57 30 H57 V44 H-57 Z" fill={ '#3b82f6' } opacity="0.9" />
            {/* 舷窗金属圈 */}
            <circle cx="0" cy="0" r="26" fill="none" stroke="#64748b" strokeWidth="4" />
            <circle cx="0" cy="0" r="23" fill="none" stroke="#e2e8f0" strokeWidth="1.6" />
            <path d="M-16 -12 A20 20 0 0 1 8 -18" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
            {/* 尾翼与喷口 */}
            <path d="M-52 18 L-76 62 L-50 56 Z" fill="#ef4444" stroke="#b91c1c" strokeWidth="1.5" />
            <path d="M52 18 L76 62 L50 56 Z" fill="#ef4444" stroke="#b91c1c" strokeWidth="1.5" />
            <path d="M-22 62 L-26 78 L26 78 L22 62 Z" fill="#475569" />
          </g>
          {/* 降落伞伞盖 */}
          <g className="rocket-chute-canopy">
            <path d="M-54 -88 C-54 -132 54 -132 54 -88 Z" fill="#ef4444" stroke="#b91c1c" strokeWidth="1.5" />
            <path d="M-28 -88 C-28 -126 -10 -130 0 -130 C10 -130 28 -126 28 -88 Z" fill="#ffffff" />
          </g>
        </g>
      )

    case 'cannon':
      return (
        <g>
          {/* 炮车底座与轮子 */}
          <rect x="-58" y="44" width="116" height="14" rx="4" fill="#78350f" />
          <circle cx="-38" cy="58" r="18" fill="#92400e" stroke="#451a03" strokeWidth="3" />
          <circle cx="-38" cy="58" r="5" fill="#fbbf24" />
          <circle cx="38" cy="58" r="18" fill="#92400e" stroke="#451a03" strokeWidth="3" />
          <circle cx="38" cy="58" r="5" fill="#fbbf24" />
          {/* 炮管与后坐力 */}
          <g className="cannon-barrel-group">
            <g transform="rotate(-34)">
              <rect x="-34" y="-22" width="96" height="44" rx="10" fill="url(#fx-cannon-metal)" stroke="#0f172a" strokeWidth="2" />
              <rect x="48" y="-26" width="14" height="52" rx="4" fill="#334155" stroke="#0f172a" strokeWidth="2" />
              <rect x="-24" y="-25" width="8" height="50" rx="2" fill="#94a3b8" opacity="0.6" />
              <circle cx="63" cy="0" r="18" fill="#0f172a" />
              {/* 炮口月灵圆眼镜探头 */}
              <circle cx="63" cy="0" r="13" fill="#6366f1" opacity="0.55" />
              <circle cx="63" cy="0" r="13" fill="none" stroke="#ffffff" strokeWidth="2" opacity="0.85" />
            </g>
          </g>
          {/* 将军红头带 */}
          <path d="M-52 -30 Q0 -40 52 -30 L52 -22 Q0 -32 -52 -22 Z" fill="#ef4444" />
          <path d="M-52 -26 L-72 -12 L-68 -2 L-50 -20 Z" fill="#dc2626" />
        </g>
      )

    case 'cloud': {
      const cloudShape = (
        <path d="M-66 20 C-92 20 -96 -14 -72 -20 C-74 -50 -36 -64 -14 -46 C4 -72 50 -64 56 -32 C84 -32 92 6 70 18 C60 26 -52 26 -66 20 Z" />
      )
      return (
        <g>
          <g className="cloud-body-float">
            <g className="cloud-body-pop">
              {/* 云朵主体 */}
              <g fill="url(#fx-cloud-fill)" stroke="#cbd5e1" strokeWidth="2" strokeLinejoin="round">
                {cloudShape}
              </g>
              {/* 乌云加深遮罩（雷电与下雨阶段加深，雨后散去） */}
              <g className="cloud-storm-shade" fill="#475569">
                {cloudShape}
              </g>
              {/* 云朵上的小圆眼镜（呼应月灵） */}
              <g transform="translate(-22 -4)">
                <circle r="15" fill="#818cf8" fillOpacity="0.45" stroke="#312e81" strokeWidth="3" />
                <circle cx="-4" cy="-5" r="3" fill="#ffffff" opacity="0.8" />
              </g>
              <g transform="translate(22 -4)">
                <circle r="15" fill="#818cf8" fillOpacity="0.45" stroke="#312e81" strokeWidth="3" />
                <circle cx="-4" cy="-5" r="3" fill="#ffffff" opacity="0.8" />
              </g>
              <path d="M-7 -5 Q0 -10 7 -5" fill="none" stroke="#312e81" strokeWidth="3" strokeLinecap="round" />
              {/* 腮红 */}
              <ellipse cx="-40" cy="10" rx="7" ry="4" fill="#f472b6" opacity="0.45" />
              <ellipse cx="40" cy="10" rx="7" ry="4" fill="#f472b6" opacity="0.45" />
              {/* 微笑与用力表情切换 */}
              <g className="cloud-expr-smile">
                <path d="M-8 14 Q0 22 8 14" fill="none" stroke="#334155" strokeWidth="2.6" strokeLinecap="round" />
              </g>
              <g className="cloud-expr-strain">
                <path d="M-32 -10 L-20 -4 L-32 2 M32 -10 L20 -4 L32 2" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="-28" cy="-4" r="11" fill="none" stroke="#312e81" strokeWidth="2" opacity="0.4" />
                <path d="M-5 18 Q0 14 5 18" fill="none" stroke="#334155" strokeWidth="2.4" strokeLinecap="round" />
              </g>
            </g>
          </g>
        </g>
      )
    }

    case 'blackhole':
      return null

    case 'kungfu':
      return (
        <g>
          {/* 红色头带 */}
          <path d="M-50 -24 Q0 -35 50 -24 L50 -15 Q0 -26 -50 -15 Z" fill="#dc2626" />
          <path className="headband-tail" d="M-48 -20 L-74 -28 L-80 -16 L-52 -13 Z" fill="#ef4444" />
          <path className="headband-tail delay" d="M-48 -17 L-68 -6 L-62 2 L-48 -11 Z" fill="#b91c1c" />
          {/* 练功腰带 */}
          <path d="M-42 40 Q0 52 42 40 L42 49 Q0 60 -42 49 Z" fill="#dc2626" />
          {/* 小拳头出击 */}
          <g className="kungfu-fist-right">
            <circle cx="56" cy="8" r="13" fill="#fde68a" stroke="#b45309" strokeWidth="2" />
            <circle cx="56" cy="8" r="24" fill="none" stroke="#fca5a5" strokeWidth="3" opacity="0.5" />
          </g>
          <g className="kungfu-fist-left">
            <circle cx="-56" cy="8" r="13" fill="#fde68a" stroke="#b45309" strokeWidth="2" />
            <circle cx="-56" cy="8" r="24" fill="none" stroke="#93c5fd" strokeWidth="3" opacity="0.5" />
          </g>
        </g>
      )

    case 'disco':
      return (
        <g>
          {/* 黑超墨镜 */}
          <path d="M-46 -2 H-10 V8 C-10 18 -38 20 -42 10 Z" fill="#0f172a" stroke="#334155" strokeWidth="2" />
          <path d="M10 -2 H46 L42 10 C38 20 10 18 10 8 Z" fill="#0f172a" stroke="#334155" strokeWidth="2" />
          <path d="M-10 2 H10" stroke="#0f172a" strokeWidth="4" />
          <line x1="-38" y1="4" x2="-28" y2="4" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
          <line x1="20" y1="4" x2="30" y2="4" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
        </g>
      )

    case 'coffee':
      return (
        <g>
          {/* 兴奋腮红 */}
          <ellipse cx="-32" cy="24" rx="10" ry="6" fill="#f43f5e" className="coffee-blush" />
          <ellipse cx="32" cy="24" rx="10" ry="6" fill="#f43f5e" className="coffee-blush" />
          {/* 咖啡杯（举起畅饮） */}
          <g className="coffee-mug-lift">
            <g className="coffee-steam-window">
              <path d="M-12 -38 Q-18 -52 -10 -64 Q-2 -76 -10 -90" fill="none" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" className="steam-wisp" />
              <path d="M8 -38 Q2 -52 10 -64 Q18 -76 10 -90" fill="none" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" className="steam-wisp delay-1" />
            </g>
            <path d="M-26 -26 H26 L22 26 C20 34 -20 34 -22 26 Z" fill="#ffffff" stroke="#334155" strokeWidth="2.5" />
            <path d="M24 -16 C40 -16 40 12 22 12" fill="none" stroke="#334155" strokeWidth="5" strokeLinecap="round" />
            <path d="M-18 -6 Q0 8 18 -6 L16 20 C12 26 -12 26 -16 20 Z" fill="#f59e0b" opacity="0.85" />
            <rect x="-26" y="-26" width="52" height="7" rx="3" fill="#78350f" />
            <text x="0" y="16" textAnchor="middle" fontSize="15" fontWeight="bold" fill="#ffffff">♥</text>
          </g>
        </g>
      )

    case 'magic':
      return (
        <g>
          {/* 巫师帽 */}
          <g className="magic-hat-drop">
            <path d="M-34 -40 C-20 -78 -6 -100 16 -110 C8 -88 18 -72 32 -40 Z" fill="url(#fx-hat-purple)" stroke="#4c1d95" strokeWidth="2" />
            <ellipse cx="0" cy="-38" rx="54" ry="11" fill="#5b21b6" stroke="#fbbf24" strokeWidth="2" />
            <path d="M-12 -66 L-9 -59 L-2 -58 L-8 -53 L-6 -46 L-12 -50 L-18 -46 L-16 -53 L-22 -58 L-15 -59 Z" fill="#fbbf24" transform="translate(0 4) scale(0.8)" />
          </g>
          {/* 魔法棒挥舞 */}
          <g className="magic-wand-wave">
            <g transform="rotate(28)">
              <rect x="40" y="-12" width="6" height="66" rx="3" fill="#78350f" />
              <path d="M43 -34 L47 -22 L60 -21 L50 -13 L53 0 L43 -7 L33 0 L36 -13 L26 -21 L39 -22 Z" fill="#fde047" stroke="#f59e0b" strokeWidth="1.5" filter="url(#fx-soft-glow)" />
            </g>
          </g>
        </g>
      )

    case 'ninja':
      return (
        <g>
          {/* 忍者护额 */}
          <path d="M-50 -22 Q0 -32 50 -22 L50 -10 Q0 -20 -50 -10 Z" fill="#1e293b" />
          <rect x="-16" y="-26" width="32" height="13" rx="3" fill="#cbd5e1" />
          <circle cx="-7" cy="-19" r="1.5" fill="#64748b" />
          <circle cx="7" cy="-19" r="1.5" fill="#64748b" />
        </g>
      )

    case 'lucky':
      return (
        <g>
          {/* 红项圈金铃铛 */}
          <path d="M-40 40 Q0 54 40 40" fill="none" stroke="#dc2626" strokeWidth="7" strokeLinecap="round" />
          <circle cx="0" cy="50" r="11" fill="url(#fx-gold)" stroke="#a16207" strokeWidth="1.5" />
          <line x1="-7" y1="50" x2="7" y2="50" stroke="#92400e" strokeWidth="2" />
          {/* 招财小手 */}
          <g className="lucky-paw-wave">
            <rect x="46" y="-22" width="20" height="38" rx="10" fill="#fff7ed" stroke="#c2410c" strokeWidth="2" />
            <ellipse cx="56" cy="-6" rx="6" ry="8" fill="#f472b6" opacity="0.7" />
          </g>
          {/* 头上一朵小红花 */}
          <g transform="translate(-28 -50)">
            <circle cx="-6" cy="0" r="6" fill="#ef4444" />
            <circle cx="6" cy="0" r="6" fill="#ef4444" />
            <circle cx="0" cy="-6" r="6" fill="#ef4444" />
            <circle cx="0" cy="6" r="6" fill="#ef4444" />
            <circle r="5" fill="#facc15" />
          </g>
        </g>
      )

    case 'fish':
      return (
        <g>
          {/* 墨镜 */}
          <rect x="-40" y="-6" width="34" height="18" rx="6" fill="#0f172a" />
          <rect x="6" y="-6" width="34" height="18" rx="6" fill="#0f172a" />
          <rect x="-6" y="-1" width="12" height="4" fill="#0f172a" />
          {/* 草帽 */}
          <g transform="rotate(-8 0 -40)">
            <ellipse cx="0" cy="-34" rx="66" ry="12" fill="#fde68a" stroke="#b45309" strokeWidth="2" />
            <path d="M-38 -36 C-34 -68 34 -68 38 -36 Z" fill="#fcd34d" stroke="#b45309" strokeWidth="2" />
            <path d="M-38 -36 Q0 -26 38 -36" fill="none" stroke="#dc2626" strokeWidth="4" />
          </g>
          {/* Zzz 睡意 */}
          <g className="fish-zzz-window" fill="#60a5fa" fontWeight="bold" fontSize="16">
            <text x="52" y="-56" className="fish-z z1">Z</text>
            <text x="66" y="-76" fontSize="20" className="fish-z z2">Z</text>
            <text x="82" y="-100" fontSize="24" className="fish-z z3">Z</text>
          </g>
        </g>
      )

    default:
      return null
  }
}

/** 宠物本体前方的粒子/弹道/天气等场景（全局画布坐标） */
export function TrickFrontLayer({ id, accent, patrol }: SceneProps): React.JSX.Element | null {
  switch (id) {
    case 'patrol': {
      const lx = PATROL_LENS_SVG.x
      const ly = PATROL_LENS_SVG.y
      const lr = PATROL_LENS_RADIUS
      const placement = patrol
        ? computeMagnifierImagePlacement(PATROL_LENS_SVG, patrol.lensScreen, patrol.contentBounds)
        : null
      return (
        <g>
          {/* 小手套摸摸找找：地面触摸涟漪与灰尘小亮点 */}
          {[0.42, 0.96, 1.5, 2.04].map((delay, i) => (
            <g key={i}>
              <g transform="translate(316 397)">
                <ellipse rx="12" ry="3.2" fill="none" stroke="#38bdf8" strokeWidth="2" className="patrol-touch-ring" style={{ animationDelay: `${delay}s` }} />
              </g>
              <Burst x={314} y={394} delay={delay + 0.05} count={6} radius={26} colors={['#fbbf24', '#38bdf8', '#c4b5fd']} dotRadius={2.5} duration={0.55} />
            </g>
          ))}
          {/* 探针接触点的雷达波纹与信号强度条（对应 3.94s / 4.76s / 5.58s 三次戳探） */}
          {[3.94, 4.76, 5.58].map((delay, i) => (
            <g key={`probe-${i}`}>
              <g transform="translate(374 388)">
                <circle r="8" fill="none" stroke="#22d3ee" strokeWidth="2.5" className="patrol-probe-ring" style={{ animationDelay: `${delay}s` }} />
                <circle r="8" fill="none" stroke="#67e8f9" strokeWidth="1.8" className="patrol-probe-ring" style={{ animationDelay: `${delay + 0.18}s` }} />
              </g>
              <g transform={`translate(${380 + i * 4} ${370 - i * 8})`}>
                <g className="patrol-signal-bars" style={{ animationDelay: `${delay}s` }}>
                  <rect x="0" y="8" width="4" height="8" rx="1" fill="#22c55e" />
                  <rect x="7" y="3" width="4" height="13" rx="1" fill="#22c55e" />
                  <rect x="14" y="-3" width="4" height="19" rx="1" fill="#22c55e" />
                </g>
              </g>
            </g>
          ))}
          <Burst x={374} y={388} delay={5.6} count={14} radius={52} colors={['#22c55e', '#4ade80', '#fef08a']} dotRadius={3} duration={0.8} shape="star" />

          {/* 放大镜：镜片内展示 MoonGlass 主窗口真实画面的放大裁剪 */}
          <g className="patrol-magnifier-window">
            {/* 镜柄 */}
            <line x1={lx - 34} y1={ly + 34} x2={lx - 68} y2={ly + 68} stroke="#78350f" strokeWidth="14" strokeLinecap="round" />
            <line x1={lx - 68} y1={ly + 68} x2={lx - 58} y2={ly + 58} stroke="#b45309" strokeWidth="12" strokeLinecap="round" />
            <circle cx={lx - 68} cy={ly + 68} r="8" fill="#92400e" stroke="#fbbf24" strokeWidth="2" />
            {/* 黄铜镜框与镜片内容 */}
            <g clipPath="url(#patrol-lens-clip)">
              <circle cx={lx} cy={ly} r={lr} fill="#f8fafc" />
              {patrol?.snapshotUrl && placement ? (
                <image
                  href={patrol.snapshotUrl}
                  x={placement.x}
                  y={placement.y}
                  width={placement.width}
                  height={placement.height}
                  preserveAspectRatio="none"
                />
              ) : (
                <g stroke="#93c5fd" strokeWidth="3" fill="#dbeafe">
                  <rect x={lx - 90} y={ly - 40} width="70" height="80" />
                  <rect x={lx - 10} y={ly - 40} width="110" height="24" />
                  <rect x={lx - 10} y={ly - 6} width="110" height="54" />
                </g>
              )}
              {/* 扫描对焦十字准星 */}
              <g className="patrol-reticle-scan">
                <circle cx={lx} cy={ly} r="17" fill="none" stroke="#ef4444" strokeWidth="1.4" strokeDasharray="4 3" opacity="0.8" />
                <line x1={lx - 28} y1={ly} x2={lx + 28} y2={ly} stroke="#ef4444" strokeWidth="1.2" opacity="0.65" />
                <line x1={lx} y1={ly - 28} x2={lx} y2={ly + 28} stroke="#ef4444" strokeWidth="1.2" opacity="0.65" />
              </g>
              {/* 镜片斜向扫光 */}
              <g className="patrol-lens-scanline">
                <rect x={lx - 90} y={ly - 14} width="180" height="14" fill="#67e8f9" opacity="0.22" transform={`rotate(-24 ${lx} ${ly})`} />
              </g>
              {/* 玻璃高光 */}
              <path
                d={`M${lx - 32} ${ly - 16} A36 36 0 0 1 ${lx - 8} ${ly - 34}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth="5"
                strokeLinecap="round"
                opacity="0.55"
              />
            </g>
            <circle cx={lx} cy={ly} r={lr + 4} fill="none" stroke="#d97706" strokeWidth="8" />
            <circle cx={lx} cy={ly} r={lr + 1} fill="none" stroke="#fcd34d" strokeWidth="3" />
          </g>
        </g>
      )
    }
    case 'cannon':
      return (
        <g>
          {CANNON_SHOT_S.map((shot, i) => {
            // 炮口朝向右上，炮弹沿抛物线向右前方飞落地面
            const startX = 314
            const startY = 300
            const landX = [440, 410, 450, 400][i]
            const dx = landX - startX
            const peak = -95 - i * 14
            const endY = 400 - startY
            const flightS = 0.95
            const burstDelay = shot + flightS - 0.05
            return (
              <g key={i}>
                {/* 炮口火光与烟圈（位置对准炮口方向） */}
                <g transform={`translate(${startX} ${startY})`}>
                  <circle r="34" fill="url(#fx-burst-glow)" className="cannon-muzzle" style={{ animationDelay: `${shot}s` }} />
                  {range(4).map((k) => (
                    <circle
                      key={k}
                      cx={k * 9}
                      cy={-k * 10}
                      r={9 + k * 3}
                      fill="#cbd5e1"
                      className="cannon-smoke-ring"
                      style={{ animationDelay: `${shot + k * 0.04}s` }}
                    />
                  ))}
                </g>
                {/* 炮弹（X 匀速 + Y 抛物线） */}
                <g transform={`translate(${startX} ${startY})`}>
                  <g
                    className="cannonball-x"
                    style={{ '--dx': `${dx}px`, animationDelay: `${shot}s` } as React.CSSProperties}
                  >
                    <g
                      className="cannonball-y"
                      style={
                        { '--peak': `${peak}px`, '--end': `${endY}px`, animationDelay: `${shot}s` } as React.CSSProperties
                      }
                    >
                      <circle r="11" fill="#1e293b" stroke="#475569" strokeWidth="2" />
                      <circle cx="-3" cy="-3" r="3.2" fill="#94a3b8" />
                    </g>
                  </g>
                </g>
                {/* 落点爆炸与彩纸 */}
                <Burst x={landX} y={396} delay={burstDelay} count={16} radius={68} dotRadius={4} duration={0.9} />
                <g transform={`translate(${landX} 400)`}>
                  <circle r="28" fill="url(#fx-burst-glow)" className="cannon-impact-flash" style={{ animationDelay: `${burstDelay}s` }} />
                </g>
              </g>
            )
          })}
        </g>
      )

    case 'cloud': {
      const bolts = [
        { delay: 1.3, tx: -26, scale: 1 },
        { delay: 2.3, tx: 32, scale: 1.08 },
        { delay: 3.3, tx: 0, scale: 1.15 }
      ]
      return (
        <g>
          {/* 雨丝（3.05s–6.9s 密集落下） */}
          {range(44).map((i) => {
            const x = 130 + rand(i, 50) * 260
            const delay = 3.05 + rand(i, 51) * 3.45
            return (
              <g key={i} transform={`translate(${x} 306)`}>
                <line
                  x1="0"
                  y1="-14"
                  x2="-6"
                  y2="6"
                  stroke="#38bdf8"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  className="cloud-raindrop"
                  style={{ animationDelay: `${delay.toFixed(2)}s` }}
                />
              </g>
            )
          })}
          {/* 三道分叉闪电 */}
          {bolts.map((bolt, i) => (
            <g key={i} transform={`translate(${260 + bolt.tx} 308) scale(${bolt.scale})`}>
              <g className="cloud-bolt" style={{ animationDelay: `${bolt.delay}s` }}>
                <path
                  d="M6 0 L-12 36 L4 34 L-16 88 L24 28 L8 30 L22 0 Z"
                  fill="#fef08a"
                  stroke="#facc15"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  filter="url(#fx-soft-glow)"
                />
                <path d="M-4 42 L-28 62 L-22 64 L-36 80" fill="none" stroke="#fde047" strokeWidth="2.5" strokeLinecap="round" />
                <ellipse cx="-12" cy="94" rx="22" ry="4" fill="#fef08a" opacity="0.8" />
              </g>
            </g>
          ))}
          {/* 雨滴落地溅花 */}
          {range(18).map((i) => {
            const x = 150 + rand(i, 60) * 220
            const delay = 3.4 + i * 0.2
            return <Burst key={i} x={x} y={399} delay={delay} count={4} radius={16} colors={['#7dd3fc', '#bae6fd']} dotRadius={2} duration={0.45} />
          })}
        </g>
      )
    }

    case 'blackhole': {
      return (
        <g>
          {/* 吸积奇点 */}
          <g transform="translate(260 338)">
            <g className="blackhole-core-window">
              <circle r="42" fill="#a855f7" opacity="0.25" className="blackhole-halo-pulse" />
              <circle r="24" fill="#030712" stroke="#d8b4fe" strokeWidth="3" filter="url(#fx-soft-glow)" />
              <circle r="16" fill="#000000" />
            </g>
            {/* 被吸入的比特与几何碎片 */}
            {range(20).map((i) => {
              const angle = (Math.PI * 2 * i) / 20
              const dist = 135 + rand(i, 70) * 65
              const sx = Math.cos(angle) * dist
              const sy = Math.sin(angle) * dist * 0.72
              const delay = 0.5 + i * 0.2
              return (
                <g key={i} className="blackhole-debris" style={{ '--sx': `${sx.toFixed(1)}px`, '--sy': `${sy.toFixed(1)}px`, animationDelay: `${delay}s` } as React.CSSProperties}>
                  {i % 3 === 0 ? (
                    <text x="-6" y="5" fontSize="14" fontWeight="bold" fill="#e9d5ff">{i % 2 ? '0' : '1'}</text>
                  ) : (
                    <rect x="-5" y="-5" width="10" height="10" rx="2" fill={i % 2 ? '#c084fc' : '#fb923c'} />
                  )}
                </g>
              )
            })}
          </g>
          {/* 最后打嗝冲击波 */}
          <g transform="translate(260 338)">
            <circle r="20" fill="none" stroke="#e9d5ff" strokeWidth="5" className="blackhole-burp-ring" />
          </g>
        </g>
      )
    }

    case 'jelly':
      return (
        <g>
          {[0.05, 1.06, 2.14, 3.22, 4.3].map((delay, i) => (
            <Burst
              key={i}
              x={260 + (i % 2 ? 14 : -14)}
              y={400}
              delay={delay}
              count={10}
              radius={48 - i * 5}
              colors={['#c084fc', '#f0abfc', '#818cf8', '#67e8f9']}
              dotRadius={4}
              duration={0.7}
            />
          ))}
        </g>
      )

    case 'kungfu':
      return (
        <g>
          {/* 拳脚残影速度线 */}
          {range(10).map((i) => {
            const side = i % 2 ? 1 : -1
            return (
              <g key={i} transform={`translate(${260 + side * 58} ${316 + (i % 5) * 14})`}>
                <line
                  x1={side * -16}
                  y1="0"
                  x2={side * 22}
                  y2="0"
                  stroke={i % 3 ? '#fbbf24' : '#ef4444'}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  className={side > 0 ? 'kungfu-slash-r' : 'kungfu-slash-l'}
                  style={{ animationDelay: `${(0.5 + i * 0.24).toFixed(2)}s` }}
                />
              </g>
            )
          })}
          {/* 飞来的红色 BUG 小甲虫：3.7s 飞来，4.4s 被一掌拍飞爆炸 */}
          <g transform="translate(260 334)">
            <g className="kungfu-bug-fly">
              <ellipse rx="20" ry="17" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
              <path d="M-24 -8 L-34 -14 M-25 2 L-36 4 M-22 12 L-32 20 M24 -8 L34 -14 M25 2 L36 4 M22 12 L32 20" stroke="#991b1b" strokeWidth="3" strokeLinecap="round" />
              <line x1="0" y1="-16" x2="0" y2="16" stroke="#991b1b" strokeWidth="2" />
              <circle cx="-7" cy="-5" r="3" fill="#7f1d1d" />
              <circle cx="8" cy="5" r="3.5" fill="#7f1d1d" />
            </g>
          </g>
          <Burst x={170} y={200} delay={4.85} count={22} radius={96} dotRadius={4.5} duration={1.1} shape="star" />
        </g>
      )

    case 'disco':
      return (
        <g>
          {range(14).map((i) => {
            const x = 120 + i * 21
            const delay = (i * 0.27) % 2.4
            return (
              <text
                key={i}
                x={x}
                y={310}
                fontSize={18 + (i % 3) * 5}
                fontWeight="bold"
                fill={['#f472b6', '#38bdf8', '#a78bfa', '#facc15'][i % 4]}
                className="disco-note"
                style={{ animationDelay: `${delay.toFixed(2)}s` }}
              >
                {i % 2 ? '♪' : '♫'}
              </text>
            )
          })}
        </g>
      )

    case 'coffee':
      return (
        <g>
          {/* 喝下咖啡后头顶冒爱心蒸汽 */}
          <g className="coffee-hearts-window">
            {range(6).map((i) => (
              <text
                key={i}
                x={232 + i * 11}
                y={290}
                fontSize="16"
                fill="#f43f5e"
                className="coffee-heart-float"
                style={{ animationDelay: `${(2.6 + i * 0.45).toFixed(2)}s` }}
              >
                ♥
              </text>
            ))}
          </g>
          {/* 满血复活的金色气场 */}
          <g transform="translate(260 340)">
            <g className="coffee-power-aura">
              <circle r="74" fill="none" stroke="#fbbf24" strokeWidth="4" strokeDasharray="16 12" className="spin-cw" />
              <circle r="64" fill="none" stroke="#fde047" strokeWidth="2" className="spin-ccw" />
            </g>
          </g>
        </g>
      )

    case 'magic': {
      const fireworks = [
        { delay: 4.0, x: 145, y: 165, c: ['#f472b6', '#fde047', '#fb923c'] },
        { delay: 4.75, x: 380, y: 150, c: ['#38bdf8', '#a78bfa', '#f0abfc'] },
        { delay: 5.5, x: 260, y: 115, c: ['#facc15', '#4ade80', '#f472b6'] }
      ]
      return (
        <g>
          {/* 星光拖尾 */}
          <g className="magic-stardust-window">
            {range(22).map((i) => {
              const angle = i * 0.5
              const x = 260 + Math.cos(angle) * (58 + i * 2.2)
              const y = 310 - i * 6.5 + Math.sin(angle) * 24
              return (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={2 + (i % 3)}
                  fill={i % 2 ? '#fde047' : '#c4b5fd'}
                  className="pet-twinkle-dot"
                  style={{ animationDelay: `${(1.4 + i * 0.08).toFixed(2)}s` }}
                />
              )
            })}
          </g>
          {/* 被施法的红色小甲虫 -> 金星 -> 烟花 */}
          <g transform="translate(260 304)">
            <g className="magic-bug-float">
              <ellipse rx="16" ry="13" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
              <path d="M-18 -6 L-26 -10 M-19 3 L-28 4 M18 -6 L26 -10 M19 3 L28 4" stroke="#991b1b" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M0 -14 L0 13" stroke="#991b1b" strokeWidth="1.8" />
            </g>
            <path
              d="M0 -28 L7 -8 L28 -8 L11 5 L18 26 L0 14 L-18 26 L-11 5 L-28 -8 L-7 -8 Z"
              fill="url(#fx-gold)"
              stroke="#ca8a04"
              strokeWidth="2"
              className="magic-bug-star"
            />
          </g>
          {fireworks.map((f, i) => (
            <g key={i}>
              <g transform={`translate(${f.x} ${f.y})`}>
                <circle r="46" fill="url(#fx-burst-glow)" className="cannon-impact-flash" style={{ animationDelay: `${f.delay}s` }} />
              </g>
              <Burst x={f.x} y={f.y} delay={f.delay} count={30} radius={110} colors={f.c} dotRadius={5} duration={1.25} />
            </g>
          ))}
        </g>
      )
    }

    case 'ninja':
      return (
        <g>
          {/* 烟雾弹 */}
          {[0.35, 0.75, 4.75].map((delay, i) => (
            <g key={i} transform="translate(260 340)">
              <circle r="66" fill="#f8fafc" opacity="0.85" className="ninja-smoke" style={{ animationDelay: `${delay}s` }} />
            </g>
          ))}
          {/* 5 个影分身环绕本体旋转（外圈公转 + 内圈反向自转保持直立） */}
          <g transform="translate(260 338)">
            <g className="ninja-clones-window">
              <g className="ninja-orbit-cw">
                {[0, 1, 2, 3, 4].map((i) => {
                  const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2
                  const cx = Math.cos(angle) * 118
                  const cy = Math.sin(angle) * 50
                  return (
                    <g key={i} transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`}>
                      <g className="ninja-orbit-ccw">
                        <circle r="27" fill="#c7d2fe" opacity="0.28" />
                        <image href={petMascotUrl} x="-24" y="-24" width="48" height="48" opacity="0.88" />
                      </g>
                    </g>
                  )
                })}
              </g>
            </g>
          </g>
          {/* 结束后头顶眩晕星星 */}
          <g transform="translate(260 270)">
            <g className="ninja-dizzy-stars">
              {[0, 1, 2].map((i) => (
                <g key={i} transform={`translate(${-34 + i * 34} ${i % 2 ? -8 : 4})`}>
                  <path d="M0 -8 L2 -2 L8 -2 L3 2 L5 8 L0 4 L-5 8 L-3 2 L-8 -2 L-2 -2 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
                </g>
              ))}
            </g>
          </g>
        </g>
      )

    case 'lucky':
      return (
        <g>
          {range(18).map((i) => {
            const angle = -Math.PI * (0.12 + rand(i, 80) * 0.76)
            const speed = 100 + rand(i, 81) * 120
            const dx = Math.cos(angle) * speed * 1.7
            const dyEnd = 395 - 325
            const peak = -80 - rand(i, 82) * 80
            const startX = 260
            const startY = 325
            const delay = 0.2 + i * 0.18
            return (
              <g key={i}>
                <g transform={`translate(${startX} ${startY})`}>
                  <g className="coin-x" style={{ '--dx': `${dx.toFixed(1)}px`, animationDelay: `${delay}s` } as React.CSSProperties}>
                    <g className="coin-y" style={{ '--peak': `${peak}px`, '--end': `${dyEnd}px`, animationDelay: `${delay}s` } as React.CSSProperties}>
                      <g className="coin-spin">
                        <circle r="10" fill="url(#fx-gold)" stroke="#a16207" strokeWidth="1.8" />
                        <circle r="7" fill="none" stroke="#fef08a" strokeWidth="1" />
                        <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#a16207">$</text>
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            )
          })}
          {/* 大幸运金币 */}
          <g transform="translate(260 316)">
            <g className="lucky-big-coin">
              <circle r="38" fill="url(#fx-gold)" stroke="#a16207" strokeWidth="4" />
              <path d="M0 -22 L6 -7 L22 -7 L10 3 L14 20 L0 11 L-14 20 L-10 3 L-22 -7 L-6 -7 Z" fill="#b45309" />
            </g>
          </g>
          {/* 彩纸雨 */}
          {range(26).map((i) => (
            <rect
              key={`c${i}`}
              x={90 + rand(i, 90) * 340}
              y={-20 - rand(i, 91) * 120}
              width="8"
              height="5"
              rx="1"
              fill={['#ef4444', '#facc15', '#3b82f6', '#22c55e', '#ec4899'][i % 5]}
              className="confetti-piece"
              style={{ animationDelay: `${(3.8 + rand(i, 92) * 1.2).toFixed(2)}s` }}
            />
          ))}
        </g>
      )

    case 'fish':
      return (
        <g>
          {/* 鱼竿与鱼线 */}
          <g className="fish-rod-window">
            <path d="M298 350 Q362 258 418 250" fill="none" stroke="#92400e" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="418" y1="250" x2="418" y2="394" stroke="#cbd5e1" strokeWidth="1.4" className="fish-line" />
            <g transform="translate(418 394)">
              <g className="fish-bobber-dip">
                <circle r="6" fill="#ef4444" />
                <path d="M-6 0 A6 6 0 0 0 6 0 Z" fill="#ffffff" />
              </g>
            </g>
          </g>
          {/* 水面涟漪与气泡 */}
          {[0, 1, 2, 3, 4].map((i) => (
            <ellipse
              key={i}
              cx="418"
              cy="400"
              rx="12"
              ry="3"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.6"
              className="fish-ripple"
              style={{ animationDelay: `${(i * 1.4).toFixed(1)}s` }}
            />
          ))}
          <ellipse cx="418" cy="400" rx="58" ry="6" fill="#38bdf8" opacity="0.22" />
          <Burst x={418} y={396} delay={5.5} count={12} radius={44} colors={['#38bdf8', '#bae6fd', '#7dd3fc']} dotRadius={3} duration={0.7} />
          {/* 钓上来的大鱼（从水里抛物线飞到月灵怀里） */}
          <g transform="translate(418 392)">
            <g className="fish-catch-flight">
              <g className="fish-flop">
                <path d="M-26 0 C-14 -18 16 -18 28 0 C16 18 -14 18 -26 0 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="2" />
                <path d="M26 0 L42 -13 L40 13 Z" fill="#0284c7" stroke="#0369a1" strokeWidth="2" />
                <circle cx="-14" cy="-4" r="3" fill="#0f172a" />
                <path d="M-6 -10 Q4 -20 12 -10" fill="#0284c7" />
              </g>
            </g>
          </g>
        </g>
      )

    case 'teleport':
      return (
        <g>
          {[0, 1, 2, 3].map((wave) => {
            const baseDelay = [0.95, 2.25, 3.48, 4.65][wave]
            return range(16).map((i) => {
              const angle = (Math.PI * 2 * i) / 16 + wave * 0.3
              const dist = 64 + rand(i, 95 + wave) * 50
              return (
                <g key={`${wave}-${i}`} transform="translate(260 338)">
                  <rect
                    x="-4"
                    y="-4"
                    width="8"
                    height="8"
                    fill={i % 2 ? '#22d3ee' : '#818cf8'}
                    className="teleport-pixel"
                    style={
                      {
                        '--dx': `${(Math.cos(angle) * dist).toFixed(1)}px`,
                        '--dy': `${(Math.sin(angle) * dist).toFixed(1)}px`,
                        animationDelay: `${baseDelay + i * 0.008}s`
                      } as React.CSSProperties
                    }
                  />
                </g>
              )
            })
          })}
          {/* 蓝白光束柱 */}
          <g className="teleport-beam-window">
            <rect x="236" y="30" width="48" height="372" rx="24" fill="#67e8f9" opacity="0.3" />
          </g>
        </g>
      )

    case 'rocket':
      return (
        <g>
          {/* 尾部火星飞溅 */}
          {range(18).map((i) => (
            <g key={i} transform={`translate(${260 + (rand(i, 101) - 0.5) * 36} 400)`}>
              <circle
                r={2 + rand(i, 102) * 2.5}
                fill={i % 2 ? '#fbbf24' : '#f97316'}
                className="rocket-spark"
                style={{ animationDelay: `${(rand(i, 103) * 2.4).toFixed(2)}s` }}
              />
            </g>
          ))}
          <Burst x={260} y={396} delay={7.45} count={18} radius={85} colors={['#fbbf24', '#f472b6', accent]} dotRadius={4} duration={0.9} shape="star" />
        </g>
      )

    default:
      return null
  }
}
