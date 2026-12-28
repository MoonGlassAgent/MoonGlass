/**
 * 渲染进程国际化（i18n）运行时
 *
 * 机制：localStorage 持久化 + CustomEvent 广播 + 主进程 IPC.LocaleChanged 跨窗口同步 + 启动时恢复。
 * 文案资源按命名空间拆分在 locales/<locale>/<namespace>.ts；
 * 英文资源以 `typeof` 中文资源为类型约束，缺键/多键会在 typecheck 时报错。
 *
 * 使用约定：
 * - 组件内：`const { t } = useTranslation()`，文案写 `t('sidebar.projects')`；
 * - 纯逻辑文件：直接 `import { t } from '../i18n'`（路径按实际位置）；
 * - 插值：`t('key', { name: 'xxx' })` 替换文案中的 `{name}`；
 * - 阶段显示名：`phaseLabel(phase)`（主进程报告/Agent 提示词仍用 shared 的 PHASE_LABELS）；
 * - 新页面文案一律新建命名空间文件，禁止硬编码界面文案。
 */

import { useSyncExternalStore } from 'react'
import type { Phase } from '@shared/types'
import { localizedGateCheckName } from '@shared/gate-labels'
import { zhCN, type Messages } from './locales/zh-CN/index.ts'
import { en } from './locales/en/index.ts'

export type Locale = 'zh-CN' | 'en'
export type { Messages }

export const LOCALES: ReadonlyArray<{ id: Locale; name: string }> = [
  { id: 'zh-CN', name: '简体中文' },
  { id: 'en', name: 'English' }
]

export const LOCALE_STORAGE_KEY = 'moonglass-locale'
export const LOCALE_CHANGE_EVENT = 'moonglass-locale-change'

const MESSAGES: Record<Locale, Messages> = { 'zh-CN': zhCN, en }
let cachedLocale: Locale | null = null

export function resolveInitialLocale(stored: string | null, browserLanguage: string | undefined): Locale {
  if (stored === 'zh-CN' || stored === 'en') return stored
  return browserLanguage?.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en'
}

function reportLocaleToHost(): void {
  if (typeof window === 'undefined' || !window.moonglass?.ui) return
  const colorMode = localStorage.getItem('moonglass-color-mode')
  const theme = localStorage.getItem('moonglass-theme')
  void window.moonglass.ui.reportAppearance({
    colorMode: colorMode === 'light' || colorMode === 'dark' || colorMode === 'system' ? colorMode : 'system',
    theme: theme === 'jade' || theme === 'graphite' || theme === 'coral' ? theme : 'glacier',
    locale: getLocale()
  }).catch(() => undefined)
}

function applyLocale(locale: Locale, notifyHost: boolean): void {
  const previous = getLocale()
  cachedLocale = locale
  if (typeof localStorage !== 'undefined') localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  if (typeof document !== 'undefined') document.documentElement.lang = locale
  if (previous === locale) return
  if (typeof window !== 'undefined') {
    window.dispatchEvent?.(new CustomEvent(LOCALE_CHANGE_EVENT, { detail: locale }))
  }
  if (notifyHost) reportLocaleToHost()
}

export function getLocale(): Locale {
  if (cachedLocale) return cachedLocale
  // Node 环境（冒烟脚本直接 import 纯逻辑文件）没有 localStorage/navigator，回退默认中文
  if (typeof localStorage === 'undefined' || typeof navigator === 'undefined') return 'zh-CN'
  cachedLocale = resolveInitialLocale(localStorage.getItem(LOCALE_STORAGE_KEY), navigator.language)
  return cachedLocale
}

export function setLocale(locale: Locale): void {
  applyLocale(locale, true)
}

let hostLocaleListenerInstalled = false

export function initializeLocale(): void {
  cachedLocale = null
  document.documentElement.lang = getLocale()
  if (!hostLocaleListenerInstalled) {
    hostLocaleListenerInstalled = true
    window.moonglass?.ui?.onLocaleChanged?.((next) => applyLocale(next, false))
  }
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (event) => {
    if (event.key !== LOCALE_STORAGE_KEY) return
    // 其他窗口（如宠物窗）切换语言时同步刷新本窗口订阅者，不反向重复上报
    const next = resolveInitialLocale(event.newValue, navigator.language)
    applyLocale(next, false)
  })
}

// 将嵌套资源展开为点分隔键名联合类型，如 'sidebar.projects' / 'common.ok'
type FlatKeys<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : FlatKeys<T[K], `${Prefix}${K}.`>
}[keyof T & string]

export type MessageKey = FlatKeys<Messages>

export function t(key: MessageKey, params?: Record<string, string | number>): string {
  let node: unknown = MESSAGES[getLocale()]
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') {
      node = undefined
      break
    }
    node = (node as Record<string, unknown>)[part]
  }
  let text = typeof node === 'string' ? node : key
  if (params) {
    text = text.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
      Object.hasOwn(params, name) ? String(params[name]) : placeholder
    )
  }
  return text
}

export function gateCheckName(checkId: string, fallback: string): string {
  return localizedGateCheckName(checkId, fallback, getLocale())
}

/** 阶段显示名（渲染层界面专用；写入文件/发给 Agent 的内容请继续用 PHASE_LABELS 中文） */
export function phaseLabel(phase: Phase): string {
  return t(`phases.${phase}`)
}

function subscribeLocale(callback: () => void): () => void {
  const handler = (): void => callback()
  window.addEventListener?.(LOCALE_CHANGE_EVENT, handler)
  return () => window.removeEventListener?.(LOCALE_CHANGE_EVENT, handler)
}

export function useTranslation(): { t: typeof t; locale: Locale } {
  const locale = useSyncExternalStore(subscribeLocale, getLocale)
  return { t, locale }
}
