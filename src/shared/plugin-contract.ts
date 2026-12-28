/**
 * MoonGlass 2.0 插件与实体 URI 共享契约（主进程 / Preload / 渲染进程唯一真源）
 */

import { isFileReference } from './file-reference'
import { PHASE_ORDER, type Phase } from './types'

export type PluginScope = 'project' | 'global'
export type PluginOrigin = 'builtin' | 'local' | 'external'
export type PluginLicenseTier = 'community' | 'pro' | 'enterprise'

export type PluginCapability =
  | 'side-panel'
  | 'inline-card'
  | 'slash-command'
  | 'command-palette'
  | 'status-pill'
  | 'asset-provider'
  | 'agent-tool'
  | 'workflow-pack'

export const BUILTIN_ENTITY_KINDS = [
  'file',
  'rtl-instance',
  'rtl-signal',
  'verif-case',
  'verif-blocker',
  'board-task',
  'phase',
  'plugin'
] as const

export type BuiltinWorkbenchEntityKind = (typeof BUILTIN_ENTITY_KINDS)[number]
export type WorkbenchEntityKind = BuiltinWorkbenchEntityKind | (string & {})

export interface WorkbenchEntityUri {
  kind: WorkbenchEntityKind
  path: string
  query?: Record<string, string>
  fragment?: string
}

export interface MoonGlassPluginManifest {
  id: string
  version: string
  origin: PluginOrigin
  scope: PluginScope
  capabilities: PluginCapability[]
  titleKey: string
  fallbackTitle?: string
  descriptionKey?: string
  fallbackDescription?: string
  icon: string
  defaultEnabled: boolean
  removable?: boolean
  recommendedPhases?: Phase[]
  handledEntityKinds?: WorkbenchEntityKind[]
  licenseTier?: PluginLicenseTier
  order?: number
}

export interface PluginUserConfigState {
  enabledOverrides: Record<string, boolean>
  toolbarOrder: string[]
  pluginSettings: Record<string, Record<string, unknown>>
  stagePresets: Partial<Record<Phase, string[]>>
}

/** 外部插件目录扫描条目（Stage 1 预留读取接口，不执行第三方代码） */
export interface PluginPackageDirEntry {
  id: string
  dirName: string
  path: string
  hasManifest: boolean
}

export function createDefaultPluginUserConfig(): PluginUserConfigState {
  return {
    enabledOverrides: {},
    toolbarOrder: [],
    pluginSettings: {},
    stagePresets: {}
  }
}

const PLUGIN_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]*(\.[a-zA-Z0-9_-]+)*$/
const RESERVED_OBJECT_KEYS = new Set(['__proto__', 'prototype', 'constructor'])
const ENTITY_KIND_PATTERN = /^[a-z][a-z0-9-]*$/
const MAX_PLUGIN_SETTINGS_BYTES = 128 * 1024

export function isValidPluginId(pluginId: string): boolean {
  return (
    typeof pluginId === 'string' &&
    pluginId.length <= 128 &&
    PLUGIN_ID_PATTERN.test(pluginId) &&
    !RESERVED_OBJECT_KEYS.has(pluginId)
  )
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sanitizeJsonObject(value: unknown, depth = 0): Record<string, unknown> | null {
  if (!isPlainObject(value) || depth > 8) return null
  const result: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) {
    if (RESERVED_OBJECT_KEYS.has(key)) continue
    if (entry === null || typeof entry === 'string' || typeof entry === 'boolean') {
      result[key] = entry
    } else if (typeof entry === 'number' && Number.isFinite(entry)) {
      result[key] = entry
    } else if (Array.isArray(entry) && depth < 8) {
      result[key] = entry
        .map((item) => {
          if (item === null || typeof item === 'string' || typeof item === 'boolean') return item
          if (typeof item === 'number' && Number.isFinite(item)) return item
          return sanitizeJsonObject(item, depth + 1)
        })
        .filter((item) => item !== null)
    } else {
      const nested = sanitizeJsonObject(entry, depth + 1)
      if (nested) result[key] = nested
    }
  }
  if (depth === 0 && new TextEncoder().encode(JSON.stringify(result)).byteLength > MAX_PLUGIN_SETTINGS_BYTES) {
    throw new Error('插件设置体积超过 128 KB 上限')
  }
  return result
}

function sanitizePluginIds(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null
  const ids: string[] = []
  for (const item of value) {
    if (typeof item !== 'string' || !isValidPluginId(item)) return null
    if (!ids.includes(item)) ids.push(item)
  }
  return ids
}

export function sanitizePluginSettings(value: unknown): Record<string, unknown> | null {
  return sanitizeJsonObject(value)
}

export function sanitizePluginUserConfig(raw: unknown): PluginUserConfigState {
  const config = createDefaultPluginUserConfig()
  if (!isPlainObject(raw)) return config

  if (isPlainObject(raw.enabledOverrides)) {
    for (const [id, enabled] of Object.entries(raw.enabledOverrides)) {
      if (isValidPluginId(id) && typeof enabled === 'boolean') config.enabledOverrides[id] = enabled
    }
  }
  const order = sanitizePluginIds(raw.toolbarOrder)
  if (order) config.toolbarOrder = order

  if (isPlainObject(raw.pluginSettings)) {
    for (const [id, settings] of Object.entries(raw.pluginSettings)) {
      if (!isValidPluginId(id)) continue
      try {
        const sanitized = sanitizePluginSettings(settings)
        if (sanitized) config.pluginSettings[id] = sanitized
      } catch {
        // 单个插件设置损坏或超限时仅丢弃该项，不影响其它配置
      }
    }
  }
  if (isPlainObject(raw.stagePresets)) {
    for (const [phase, ids] of Object.entries(raw.stagePresets)) {
      if (!isValidPhase(phase)) continue
      const validIds = sanitizePluginIds(ids)
      if (validIds) config.stagePresets[phase] = validIds
    }
  }
  return config
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function encodePath(path: string): string {
  return path
    .split('/')
    .map((segment) => encodeURIComponent(segment).replace(/%3A/gi, ':'))
    .join('/')
}

function sanitizeQuery(rawQuery: string): Record<string, string> | undefined {
  if (!rawQuery) return undefined
  const params = new URLSearchParams(rawQuery)
  const entries = [...params.entries()].filter(([key]) => !RESERVED_OBJECT_KEYS.has(key))
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

export function parseEntityUri(raw: string): WorkbenchEntityUri | null {
  if (typeof raw !== 'string' || !raw.startsWith('mg://')) return null
  if (/[\0\r\n]/.test(raw)) return null

  const rest = raw.slice('mg://'.length)
  const hashIndex = rest.indexOf('#')
  const withoutFragment = hashIndex >= 0 ? rest.slice(0, hashIndex) : rest
  const rawFragment = hashIndex >= 0 ? rest.slice(hashIndex + 1) : ''

  const queryIndex = withoutFragment.indexOf('?')
  const body = queryIndex >= 0 ? withoutFragment.slice(0, queryIndex) : withoutFragment
  const rawQuery = queryIndex >= 0 ? withoutFragment.slice(queryIndex + 1) : ''

  const slashIndex = body.indexOf('/')
  if (slashIndex <= 0) return null
  const kind = body.slice(0, slashIndex)
  if (!ENTITY_KIND_PATTERN.test(kind)) return null

  const rawPath = body.slice(slashIndex + 1)
  if (!rawPath || rawPath.endsWith('/') || rawPath.includes('\\')) return null
  const decodedSegments = rawPath.split('/').map(safeDecode)
  for (const segment of decodedSegments) {
    if (segment === '.' || segment === '..' || /[/\\\0\r\n]/.test(segment)) return null
  }

  const path = decodedSegments.join('/')
  if (!path.trim()) return null
  const query = sanitizeQuery(rawQuery)
  const fragment = rawFragment ? safeDecode(rawFragment) : undefined

  const uri: WorkbenchEntityUri = { kind, path }
  if (query) uri.query = query
  if (fragment) uri.fragment = fragment
  return uri
}

export function formatEntityUri(uri: WorkbenchEntityUri): string {
  if (!uri || !ENTITY_KIND_PATTERN.test(uri.kind)) throw new Error(`非法实体类型: ${String(uri?.kind)}`)
  if (!uri.path || uri.path.endsWith('/') || uri.path.includes('\\') || /[\0\r\n]/.test(uri.path)) {
    throw new Error(`非法实体路径（不能为空、以斜杠结尾或包含非法字符）: ${String(uri.path)}`)
  }
  const segments = uri.path.split('/')
  if (segments.some((segment) => segment === '..' || segment === '.')) {
    throw new Error(`实体路径包含非法相对段: ${uri.path}`)
  }

  let result = `mg://${uri.kind}/${encodePath(uri.path)}`
  if (uri.query) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(uri.query)) {
      if (!RESERVED_OBJECT_KEYS.has(key) && value !== undefined) params.append(key, String(value))
    }
    const encodedQuery = params.toString()
    if (encodedQuery) result += `?${encodedQuery}`
  }
  if (uri.fragment) result += `#${encodeURIComponent(uri.fragment).replace(/%3A/gi, ':')}`
  return result
}

export function isEntityUri(raw: string): boolean {
  return parseEntityUri(raw) !== null
}

/** 文本中内联 mg:// 实体 URI 的匹配源（与 formatEntityUri 的 ASCII 编码字符集一致） */
export const ENTITY_URI_SOURCE = String.raw`mg://[a-z][a-z0-9-]*\/(?:[A-Za-z0-9._~%+/:@!*'(),=&-]*[A-Za-z0-9._~%+/:@=\-])(?:\?[A-Za-z0-9._~%+/:@!*'(),=&?-]+)?(?:#[A-Za-z0-9._~%+/:@!*'(),=&-]+)?`

export function extractEntityUris(text: string): string[] {
  if (typeof text !== 'string' || !text.includes('mg://')) return []
  const matches = text.match(new RegExp(ENTITY_URI_SOURCE, 'g')) ?? []
  return matches.filter((candidate) => isEntityUri(candidate))
}

/** 将文件引用（path / path:line / path:line:col）转换为 file 实体 URI；非法引用返回 null */
export function fileRefToEntityUri(fileRef: string): WorkbenchEntityUri | null {
  if (typeof fileRef !== 'string') return null
  const trimmed = fileRef.trim()
  if (!isFileReference(trimmed)) return null

  const locationMatch = trimmed.match(/^(.+?):(\d+)(?::(\d+))?$/)
  const rawPath = locationMatch ? locationMatch[1] : trimmed
  const line = locationMatch ? Number(locationMatch[2]) : null
  const column = locationMatch?.[3] ? Number(locationMatch[3]) : null
  if (line !== null && (!Number.isSafeInteger(line) || line <= 0)) return null
  if (column !== null && (!Number.isSafeInteger(column) || column <= 0)) return null

  const path = rawPath.replaceAll('\\', '/')
  const uri: WorkbenchEntityUri = { kind: 'file', path }
  if (line !== null) uri.fragment = `L${line}`
  if (column !== null) uri.query = { col: String(column) }
  return uri
}

/** 将 file 实体 URI 还原为 path:line:col 形式的文件引用 */
export function entityUriToFileRef(uri: WorkbenchEntityUri): string | null {
  if (!uri || uri.kind !== 'file' || !uri.path) return null
  const lineMatch = uri.fragment?.match(/^L(\d+)(?:-L(\d+))?$/)
  if (!lineMatch) return uri.path
  const col = uri.query?.col
  const hasCol = col !== undefined && /^\d+$/.test(col) && Number(col) > 0
  return `${uri.path}:${Number(lineMatch[1])}${hasCol ? `:${Number(col)}` : ''}`
}

export function isValidPhase(value: string): value is Phase {
  return (PHASE_ORDER as readonly string[]).includes(value)
}

/** Agent 主动呈现插件卡片的只读事件契约（主进程 → 渲染进程广播 + 对话工具输出双通道） */
export interface PluginUiPresentEvent {
  id: string
  pluginId: string
  projectId: string
  entityUri?: string
  cardType?: string
  cardPayload?: Record<string, unknown>
  autoOpenPanel?: boolean
  timestamp: number
}

export const PRESENT_UI_TOOL_NAME = 'moonglass_present_ui'
export const PRESENT_UI_MARKER_PREFIX = 'MOONGLASS_UI_PRESENT:'
export const MAX_UI_PRESENT_PAYLOAD_BYTES = 32 * 1024
export const MAX_UI_PRESENT_ENTITY_URI_LENGTH = 2048

const CARD_TYPE_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/

function cloneJsonObject(value: unknown): Record<string, unknown> | null {
  if (!isPlainObject(value)) return null
  for (const key of Object.keys(value)) {
    if (RESERVED_OBJECT_KEYS.has(key)) return null
  }
  try {
    const cloned = JSON.parse(JSON.stringify(value)) as Record<string, unknown>
    if (new TextEncoder().encode(JSON.stringify(cloned)).byteLength > MAX_UI_PRESENT_PAYLOAD_BYTES) return null
    return cloned
  } catch {
    return null
  }
}

/** 校验并归一化 PluginUiPresentEvent；非法输入返回 null（不抛异常，绝不修改任何工程状态） */
export function validatePluginUiPresentEvent(raw: unknown): PluginUiPresentEvent | null {
  if (!isPlainObject(raw)) return null
  const { id, pluginId, projectId, entityUri, cardType, cardPayload, autoOpenPanel, timestamp } = raw
  if (typeof id !== 'string' || !id.trim() || id.length > 128) return null
  if (typeof pluginId !== 'string' || !isValidPluginId(pluginId)) return null
  if (typeof projectId !== 'string' || !projectId.trim() || projectId.length > 128 || /[\0\r\n]/.test(projectId)) return null
  if (entityUri !== undefined) {
    if (typeof entityUri !== 'string' || entityUri.length > MAX_UI_PRESENT_ENTITY_URI_LENGTH) return null
    if (parseEntityUri(entityUri) === null) return null
  }
  if (cardType !== undefined && (typeof cardType !== 'string' || !CARD_TYPE_PATTERN.test(cardType))) return null
  let clonedPayload: Record<string, unknown> | undefined
  if (cardPayload !== undefined) {
    const cloned = cloneJsonObject(cardPayload)
    if (!cloned) return null
    clonedPayload = cloned
  }
  if (autoOpenPanel !== undefined && typeof autoOpenPanel !== 'boolean') return null
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp) || timestamp <= 0) return null

  const event: PluginUiPresentEvent = { id: id.trim(), pluginId, projectId: projectId.trim(), timestamp }
  if (entityUri !== undefined) event.entityUri = entityUri
  if (cardType !== undefined) event.cardType = cardType
  if (clonedPayload !== undefined) event.cardPayload = clonedPayload
  if (autoOpenPanel !== undefined) event.autoOpenPanel = autoOpenPanel
  return event
}

export interface PluginUiPresentInput {
  pluginId: string
  projectId: string
  entityUri?: string
  cardType?: string
  cardPayload?: Record<string, unknown>
  autoOpenPanel?: boolean
}

export function createPluginUiPresentEvent(
  input: PluginUiPresentInput,
  id: string,
  timestamp: number = Date.now()
): PluginUiPresentEvent {
  const event = validatePluginUiPresentEvent({ ...input, id, timestamp })
  if (!event) throw new Error('moonglass_present_ui 参数不合法：请检查 pluginId、projectId、entityUri、cardType 或 cardPayload 大小（上限 32KB）')
  return event
}

/** 生成工具文本输出：首行放紧凑 JSON 标记（防 4000 字符截断丢失），后接中文摘要供模型理解 */
export function formatPresentUiToolText(event: PluginUiPresentEvent, note?: string): string {
  const marker = `${PRESENT_UI_MARKER_PREFIX}${JSON.stringify({ __moonglassCard: event })}`
  const summary = note?.trim() || `已生成插件呈现卡片（插件 ${event.pluginId}）。用户可在对话中点击卡片按钮在右侧画布展开查看。`
  return `${marker}\n${summary}`
}

function tryParseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function eventFromUnknown(raw: unknown): PluginUiPresentEvent | null {
  if (!isPlainObject(raw)) return null
  if ('__moonglassCard' in raw) return validatePluginUiPresentEvent(raw.__moonglassCard)
  return validatePluginUiPresentEvent(raw)
}

/**
 * 从工具输出文本 / 工具入参中解析插件卡片事件：
 * 1. 优先匹配 MOONGLASS_UI_PRESENT 标记行或含 __moonglassCard 的 JSON；
 * 2. 当工具名为 moonglass_present_ui 或入参带 pluginId 时，回退从 toolInput 构建（防输出截断丢载荷）。
 */
export function parsePresentUiEvent(options: {
  text?: string
  toolName?: string
  toolInput?: string
  defaultProjectId?: string
}): PluginUiPresentEvent | null {
  const { text, toolName, toolInput, defaultProjectId } = options
  if (text) {
    const markerIndex = text.indexOf(PRESENT_UI_MARKER_PREFIX)
    if (markerIndex >= 0) {
      const after = text.slice(markerIndex + PRESENT_UI_MARKER_PREFIX.length).split(/\r?\n/)[0]?.trim() ?? ''
      const fromMarker = eventFromUnknown(tryParseJson(after))
      if (fromMarker) return fromMarker
    }
    const trimmed = text.trim()
    if (trimmed.startsWith('{')) {
      const direct = eventFromUnknown(tryParseJson(trimmed))
      if (direct) return direct
    }
  }
  if (toolName === PRESENT_UI_TOOL_NAME || toolInput?.includes('"pluginId"')) {
    const input = toolInput ? tryParseJson(toolInput) : undefined
    if (isPlainObject(input) && typeof input.pluginId === 'string') {
      const projectId = typeof input.projectId === 'string' && input.projectId.trim()
        ? input.projectId
        : (defaultProjectId ?? 'global')
      const candidate = {
        id: typeof input.id === 'string' && input.id.trim() ? input.id : `tool-${toolName ?? 'present'}-${projectId}-${input.pluginId}`,
        pluginId: input.pluginId,
        projectId,
        ...(typeof input.entityUri === 'string' ? { entityUri: input.entityUri } : {}),
        ...(typeof input.cardType === 'string' ? { cardType: input.cardType } : {}),
        ...(isPlainObject(input.cardPayload) ? { cardPayload: input.cardPayload } : {}),
        ...(typeof input.autoOpenPanel === 'boolean' ? { autoOpenPanel: input.autoOpenPanel } : {}),
        timestamp: Date.now()
      }
      const parsed = validatePluginUiPresentEvent(candidate)
      if (parsed) return parsed
    }
  }
  return null
}

export const PLUGIN_CAPABILITIES: readonly PluginCapability[] = [
  'side-panel',
  'inline-card',
  'slash-command',
  'command-palette',
  'status-pill',
  'asset-provider',
  'agent-tool',
  'workflow-pack'
]

export interface ExternalMcpServerConfig {
  transport: 'stdio'
  command: string
  args?: string[]
  envAllowlist?: string[]
}

export interface ExternalSidePanelConfig {
  entry: string
  icon?: string
  recommendedPhases?: Phase[]
}

export interface ExternalSlashCommandConfig {
  name: string
  description: string
}

export interface ExternalPluginContributes {
  mcpServer?: ExternalMcpServerConfig
  skills?: string[]
  prompts?: Partial<Record<Phase | 'global', string>>
  sidePanel?: ExternalSidePanelConfig
  slashCommands?: ExternalSlashCommandConfig[]
  hooks?: Record<string, string>
}

export interface ExternalPluginPackageManifest {
  id: string
  version: string
  name: string
  description?: string
  scope: PluginScope
  licenseTier?: PluginLicenseTier
  capabilities: PluginCapability[]
  handledEntityKinds?: WorkbenchEntityKind[]
  contributes: ExternalPluginContributes
}

export type ExternalPluginRuntimeStatus = 'idle' | 'running' | 'error' | 'disabled' | 'license-blocked'

export interface ExternalPluginMcpToolInfo {
  name: string
  description?: string
  inputSchema?: Record<string, unknown>
}

export interface ExternalPluginRecord {
  manifest: ExternalPluginPackageManifest
  installPath: string
  enabled: boolean
  licenseAllowed: boolean
  status: ExternalPluginRuntimeStatus
  mcpTools: ExternalPluginMcpToolInfo[]
  lastError?: string
  logs: string[]
}

const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/
const SLASH_COMMAND_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/
const ENV_KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/
const HOOK_EVENT_PATTERN = /^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/
const MAX_EXTERNAL_JSON_DEPTH = 16

function isStrictPlainObject(value: unknown): value is Record<string, unknown> {
  if (!isPlainObject(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function hasOnlyOwnKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  if (Object.getOwnPropertySymbols(value).length > 0) return false
  for (const key of Object.getOwnPropertyNames(value)) {
    if (RESERVED_OBJECT_KEYS.has(key) || !allowed.includes(key)) return false
  }
  return true
}

/** 外部插件包内相对路径校验（拒绝绝对路径、反斜杠、控制字符、.. 与编码后的路径段） */
export function isSafePluginRelativePath(value: unknown): value is string {
  if (typeof value !== 'string' || !value || value.length > 512) return false
  if (value.startsWith('/') || value.startsWith('\\') || /^[A-Za-z]:/.test(value)) return false
  if (/[\0-\x1f\x7f\\]/.test(value)) return false
  let decoded = value
  for (let round = 0; round < 3; round += 1) {
    const segments = decoded.split('/')
    if (segments.some((segment) => !segment || segment === '.' || segment === '..')) return false
    if (/%(?:2e|2f|5c)/i.test(decoded)) return false
    try {
      const next = decodeURIComponent(decoded)
      if (next === decoded) break
      decoded = next
    } catch {
      return false
    }
  }
  return !/%(?:2e|2f|5c)/i.test(decoded)
}

const SENSITIVE_ENV_EXACT_NAMES = new Set([
  'MOONGLASS_WORKBENCH_TOKEN',
  'GITHUB_TOKEN',
  'GH_TOKEN',
  'NPM_TOKEN',
  'NODE_AUTH_TOKEN',
  'HF_TOKEN',
  'HUGGINGFACE_TOKEN',
  'DOCKER_AUTH_CONFIG',
  'KUBECONFIG',
  'GOOGLE_APPLICATION_CREDENTIALS'
])
const SENSITIVE_ENV_PREFIXES = [
  'OPENAI_', 'ANTHROPIC_', 'DEEPSEEK_', 'GEMINI_', 'GOOGLE_', 'GOOG_',
  'MOONSHOT_', 'KIMI_', 'XAI_', 'GROQ_', 'MISTRAL_', 'COHERE_', 'TOGETHER_',
  'HUGGINGFACE_', 'HF_', 'AWS_', 'AZURE_', 'GCP_', 'CLOUDFLARE_',
  'MOONGLASS_', 'STRIPE_', 'TWILIO_', 'SENDGRID_', 'VERCEL_', 'NETLIFY_'
]

/** 判断环境变量是否属于 LLM Key、云凭证或 MoonGlass 内部凭据 */
export function isForbiddenPluginEnvKey(key: string): boolean {
  if (typeof key !== 'string' || !ENV_KEY_PATTERN.test(key)) return true
  const upper = key.toUpperCase()
  if (SENSITIVE_ENV_EXACT_NAMES.has(upper)) return true
  if (SENSITIVE_ENV_PREFIXES.some((prefix) => upper.startsWith(prefix))) return true
  return /(?:API[_-]?KEY|AUTH[_-]?TOKEN|ACCESS[_-]?TOKEN|REFRESH[_-]?TOKEN|TOKEN|SECRET|PASSWORD|CREDENTIALS?|PRIVATE[_-]?KEY)/i.test(key)
}

function hasValidStringArray(value: unknown, maxItems: number, validate: (item: unknown) => boolean): value is string[] {
  return Array.isArray(value) && value.length <= maxItems && value.every(validate)
}

function isJsonValueWithinLimit(value: unknown, depth: number): boolean {
  if (depth > MAX_EXTERNAL_JSON_DEPTH) return false
  if (value === null || typeof value === 'boolean') return true
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'string') return value.length <= 256 * 1024
  if (Array.isArray(value)) return value.length <= 1000 && value.every((item) => isJsonValueWithinLimit(item, depth + 1))
  if (isStrictPlainObject(value)) {
    return Object.keys(value).length <= 500 &&
      Object.entries(value).every(([key, entry]) => !RESERVED_OBJECT_KEYS.has(key) && isJsonValueWithinLimit(entry, depth + 1))
  }
  return false
}

/** 外部插件清单严格校验：通过返回归一化副本（licenseTier 默认 community），失败返回 null */
export function validateExternalPluginManifest(raw: unknown): ExternalPluginPackageManifest | null {
  if (!isStrictPlainObject(raw)) return null
  if (!hasOnlyOwnKeys(raw, [
    'id', 'version', 'name', 'description', 'scope', 'licenseTier',
    'capabilities', 'handledEntityKinds', 'contributes'
  ])) return null

  if (typeof raw.id !== 'string' || !isValidPluginId(raw.id)) return null
  if (typeof raw.version !== 'string' || !SEMVER_PATTERN.test(raw.version)) return null
  if (typeof raw.name !== 'string' || !raw.name.trim() || raw.name.length > 128 || /[\0\r\n]/.test(raw.name)) return null
  if (raw.description !== undefined && (typeof raw.description !== 'string' || raw.description.length > 2048)) return null
  if (raw.scope !== 'project' && raw.scope !== 'global') return null
  const licenseTier = raw.licenseTier ?? 'community'
  if (licenseTier !== 'community' && licenseTier !== 'pro' && licenseTier !== 'enterprise') return null
  if (!hasValidStringArray(raw.capabilities, PLUGIN_CAPABILITIES.length, (item) =>
    typeof item === 'string' && (PLUGIN_CAPABILITIES as readonly string[]).includes(item)
  )) return null

  let handledEntityKinds: WorkbenchEntityKind[] | undefined
  if (raw.handledEntityKinds !== undefined) {
    if (!hasValidStringArray(raw.handledEntityKinds, 128, (item) =>
      typeof item === 'string' && item.length <= 64 && /^[a-z][a-z0-9-]*$/.test(item)
    )) return null
    handledEntityKinds = [...new Set(raw.handledEntityKinds)]
  }

  const contributesRaw = raw.contributes
  if (!isStrictPlainObject(contributesRaw)) return null
  if (!hasOnlyOwnKeys(contributesRaw, ['mcpServer', 'skills', 'prompts', 'sidePanel', 'slashCommands', 'hooks'])) return null

  const contributes: ExternalPluginContributes = {}
  if (contributesRaw.mcpServer !== undefined) {
    const server = contributesRaw.mcpServer
    if (!isStrictPlainObject(server)) return null
    if (!hasOnlyOwnKeys(server, ['transport', 'command', 'args', 'envAllowlist'])) return null
    if (server.transport !== 'stdio') return null
    if (typeof server.command !== 'string' || !server.command.trim() || server.command.length > 512 || /[\0-\x1f\x7f]/.test(server.command)) return null
    if (server.args !== undefined && !hasValidStringArray(server.args, 128, (item) =>
      typeof item === 'string' && item.length <= 4096 && !item.includes('\0')
    )) return null
    if (server.envAllowlist !== undefined) {
      if (!hasValidStringArray(server.envAllowlist, 64, (item) =>
        typeof item === 'string' && isForbiddenPluginEnvKey(item) === false
      )) return null
    }
    contributes.mcpServer = {
      transport: 'stdio',
      command: server.command.trim(),
      ...(server.args !== undefined ? { args: [...(server.args as string[])] } : {}),
      ...(server.envAllowlist !== undefined ? { envAllowlist: [...(server.envAllowlist as string[])] } : {})
    }
  }

  if (contributesRaw.skills !== undefined) {
    if (!hasValidStringArray(contributesRaw.skills, 64, (item) => isSafePluginRelativePath(item))) return null
    contributes.skills = [...contributesRaw.skills]
  }

  if (contributesRaw.prompts !== undefined) {
    const prompts = contributesRaw.prompts
    if (!isStrictPlainObject(prompts)) return null
    const allowedPromptKeys = ['global', ...PHASE_ORDER]
    if (!hasOnlyOwnKeys(prompts, allowedPromptKeys)) return null
    const normalized: Partial<Record<Phase | 'global', string>> = {}
    for (const [key, value] of Object.entries(prompts)) {
      if (!isSafePluginRelativePath(value)) return null
      normalized[key as Phase | 'global'] = value
    }
    contributes.prompts = normalized
  }

  if (contributesRaw.sidePanel !== undefined) {
    const panel = contributesRaw.sidePanel
    if (!isStrictPlainObject(panel)) return null
    if (!hasOnlyOwnKeys(panel, ['entry', 'icon', 'recommendedPhases'])) return null
    if (!isSafePluginRelativePath(panel.entry) || !panel.entry.endsWith('.html')) return null
    if (panel.icon !== undefined && (typeof panel.icon !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(panel.icon))) return null
    if (panel.recommendedPhases !== undefined) {
      if (!hasValidStringArray(panel.recommendedPhases, PHASE_ORDER.length, (item) =>
        typeof item === 'string' && isValidPhase(item)
      )) return null
    }
    contributes.sidePanel = {
      entry: panel.entry,
      ...(panel.icon !== undefined ? { icon: panel.icon } : {}),
      ...(panel.recommendedPhases !== undefined ? { recommendedPhases: [...(panel.recommendedPhases as Phase[])] } : {})
    }
  }

  if (contributesRaw.slashCommands !== undefined) {
    if (!Array.isArray(contributesRaw.slashCommands) || contributesRaw.slashCommands.length > 32) return null
    const slashCommands: ExternalSlashCommandConfig[] = []
    for (const command of contributesRaw.slashCommands) {
      if (!isStrictPlainObject(command) || !hasOnlyOwnKeys(command, ['name', 'description'])) return null
      if (typeof command.name !== 'string' || !SLASH_COMMAND_PATTERN.test(command.name)) return null
      if (typeof command.description !== 'string' || !command.description.trim() || command.description.length > 256) return null
      slashCommands.push({ name: command.name, description: command.description })
    }
    contributes.slashCommands = slashCommands
  }

  if (contributesRaw.hooks !== undefined) {
    const hooks = contributesRaw.hooks
    if (!isStrictPlainObject(hooks) || Object.keys(hooks).length > 32) return null
    if (!hasOnlyOwnKeys(hooks, Object.keys(hooks))) return null
    const normalizedHooks: Record<string, string> = {}
    for (const [event, script] of Object.entries(hooks)) {
      if (!HOOK_EVENT_PATTERN.test(event) || !isSafePluginRelativePath(script)) return null
      normalizedHooks[event] = script
    }
    contributes.hooks = normalizedHooks
  }

  if (!isJsonValueWithinLimit(contributes, 0)) return null

  return {
    id: raw.id,
    version: raw.version,
    name: raw.name,
    ...(raw.description !== undefined ? { description: raw.description } : {}),
    scope: raw.scope,
    licenseTier,
    capabilities: [...new Set(raw.capabilities as PluginCapability[])],
    ...(handledEntityKinds !== undefined ? { handledEntityKinds } : {}),
    contributes
  }
}

export function assertValidExternalPluginManifest(raw: unknown): ExternalPluginPackageManifest {
  const manifest = validateExternalPluginManifest(raw)
  if (!manifest) throw new Error('外部插件 moonglass-plugin.json 清单校验失败（存在非法或未知字段、路径或权限声明）')
  return manifest
}
