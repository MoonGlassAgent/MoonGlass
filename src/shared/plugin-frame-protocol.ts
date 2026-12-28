/**
 * 沙箱 iframe 与宿主之间的精简 JSON-RPC 2.0 postMessage 协议
 */

import type { Phase } from './types'
import { isValidPhase, isValidPluginId, parseEntityUri } from './plugin-contract'

export type JsonRpcId = string | number

export interface PluginFrameProjectMeta {
  projectId: string
  projectName: string
  currentPhase: Phase | null
}

export interface PluginFrameAppearance {
  colorMode: 'light' | 'dark' | 'system'
  theme: string
  locale: 'zh-CN' | 'en'
}

export interface PluginFrameContextChip {
  kind: string
  label: string
  entityUri?: string
  snippet?: string
  metadata?: Record<string, unknown>
}

export type PluginFrameHostNotification =
  | {
      jsonrpc: '2.0'
      method: 'init'
      params: { pluginId: string; project: PluginFrameProjectMeta | null; appearance: PluginFrameAppearance }
    }
  | { jsonrpc: '2.0'; method: 'themeChanged'; params: PluginFrameAppearance }
  | { jsonrpc: '2.0'; method: 'entityNavigate'; params: { uri: string } }
  | { jsonrpc: '2.0'; method: 'projectStateChanged'; params: { project: PluginFrameProjectMeta | null } }

export type PluginFrameRequestMethod = 'askAi' | 'openEntity' | 'callPluginMcpTool' | 'showToast'

export type PluginFrameRequest =
  | { jsonrpc: '2.0'; id: JsonRpcId; method: 'askAi'; params: { chip: PluginFrameContextChip } }
  | { jsonrpc: '2.0'; id: JsonRpcId; method: 'openEntity'; params: { uri: string } }
  | {
      jsonrpc: '2.0'
      id: JsonRpcId
      method: 'callPluginMcpTool'
      params: { toolName: string; args: Record<string, unknown> }
    }
  | {
      jsonrpc: '2.0'
      id: JsonRpcId
      method: 'showToast'
      params: { tone: 'info' | 'success' | 'warning' | 'error'; title: string; body?: string }
    }

export interface PluginFrameSuccessResponse {
  jsonrpc: '2.0'
  id: JsonRpcId
  result: unknown
}

export interface PluginFrameErrorResponse {
  jsonrpc: '2.0'
  id: JsonRpcId | null
  error: { code: number; message: string }
}

export type PluginFrameResponse = PluginFrameSuccessResponse | PluginFrameErrorResponse

const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor'])
const MAX_FRAME_PAYLOAD_BYTES = 256 * 1024

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function hasExactKeys(value: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []): boolean {
  if (Object.getOwnPropertySymbols(value).length > 0) return false
  const keys = Object.getOwnPropertyNames(value)
  for (const key of keys) {
    if (RESERVED_KEYS.has(key) || (!required.includes(key) && !optional.includes(key))) return false
  }
  return required.every((key) => Object.prototype.hasOwnProperty.call(value, key))
}

function isSafeJson(value: unknown, depth = 0): boolean {
  if (depth > 12) return false
  if (value === null || typeof value === 'boolean') return true
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'string') return value.length <= 64 * 1024
  if (Array.isArray(value)) return value.length <= 1000 && value.every((item) => isSafeJson(item, depth + 1))
  if (isPlainRecord(value)) {
    return Object.keys(value).length <= 500 &&
      Object.entries(value).every(([key, entry]) => !RESERVED_KEYS.has(key) && isSafeJson(entry, depth + 1))
  }
  return false
}

function isPayloadSizeValid(value: unknown): boolean {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).byteLength <= MAX_FRAME_PAYLOAD_BYTES
  } catch {
    return false
  }
}

function isValidProjectMeta(value: unknown): value is PluginFrameProjectMeta | null {
  if (value === null) return true
  if (!isPlainRecord(value) || !hasExactKeys(value, ['projectId', 'projectName', 'currentPhase'])) return false
  if (typeof value.projectId !== 'string' || !value.projectId.trim() || value.projectId.length > 128) return false
  if (typeof value.projectName !== 'string' || value.projectName.length > 256) return false
  return value.currentPhase === null || (typeof value.currentPhase === 'string' && isValidPhase(value.currentPhase))
}

function isValidAppearance(value: unknown): value is PluginFrameAppearance {
  if (!isPlainRecord(value) || !hasExactKeys(value, ['colorMode', 'theme', 'locale'])) return false
  if (value.colorMode !== 'light' && value.colorMode !== 'dark' && value.colorMode !== 'system') return false
  if (typeof value.theme !== 'string' || !/^[a-zA-Z0-9_-]{1,32}$/.test(value.theme)) return false
  return value.locale === 'zh-CN' || value.locale === 'en'
}

function normalizeContextChip(value: unknown): PluginFrameContextChip | null {
  if (!isPlainRecord(value) || !hasExactKeys(value, ['kind', 'label'], ['entityUri', 'snippet', 'metadata'])) return null
  if (typeof value.kind !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(value.kind)) return null
  if (typeof value.label !== 'string' || !value.label.trim() || value.label.length > 512) return null
  if (value.entityUri !== undefined && (typeof value.entityUri !== 'string' || parseEntityUri(value.entityUri) === null)) return null
  if (value.snippet !== undefined && (typeof value.snippet !== 'string' || value.snippet.length > 16 * 1024)) return null
  if (value.metadata !== undefined && (!isPlainRecord(value.metadata) || !isSafeJson(value.metadata))) return null
  const chip: PluginFrameContextChip = { kind: value.kind, label: value.label }
  if (value.entityUri !== undefined) chip.entityUri = value.entityUri
  if (value.snippet !== undefined) chip.snippet = value.snippet
  if (value.metadata !== undefined) chip.metadata = JSON.parse(JSON.stringify(value.metadata)) as Record<string, unknown>
  return chip
}

/** 校验并归一化插件 → 宿主请求；任何额外字段、跨插件参数或危险载荷均返回 null */
export function validatePluginFrameRequest(raw: unknown): PluginFrameRequest | null {
  if (!isPlainRecord(raw) || raw.jsonrpc !== '2.0') return null
  if (typeof raw.id !== 'string' && !(typeof raw.id === 'number' && Number.isFinite(raw.id))) return null
  if (typeof raw.id === 'string' && (!raw.id || raw.id.length > 128)) return null
  if (!hasExactKeys(raw, ['jsonrpc', 'id', 'method', 'params']) || !isPlainRecord(raw.params)) return null
  if (!isPayloadSizeValid(raw)) return null

  switch (raw.method) {
    case 'askAi': {
      const chipCandidate = 'chip' in raw.params ? (hasExactKeys(raw.params, ['chip']) ? raw.params.chip : null) : raw.params
      const chip = normalizeContextChip(chipCandidate)
      return chip ? { jsonrpc: '2.0', id: raw.id, method: 'askAi', params: { chip } } : null
    }
    case 'openEntity': {
      if (!hasExactKeys(raw.params, ['uri']) || typeof raw.params.uri !== 'string' || parseEntityUri(raw.params.uri) === null) return null
      return { jsonrpc: '2.0', id: raw.id, method: 'openEntity', params: { uri: raw.params.uri } }
    }
    case 'callPluginMcpTool': {
      if (!hasExactKeys(raw.params, ['toolName'], ['args'])) return null
      if (typeof raw.params.toolName !== 'string' || !/^[a-zA-Z0-9_.-]{1,128}$/.test(raw.params.toolName)) return null
      const args = raw.params.args ?? {}
      if (!isPlainRecord(args) || !isSafeJson(args)) return null
      return {
        jsonrpc: '2.0',
        id: raw.id,
        method: 'callPluginMcpTool',
        params: { toolName: raw.params.toolName, args: JSON.parse(JSON.stringify(args)) as Record<string, unknown> }
      }
    }
    case 'showToast': {
      if (!hasExactKeys(raw.params, ['tone', 'title'], ['body'])) return null
      if (raw.params.tone !== 'info' && raw.params.tone !== 'success' && raw.params.tone !== 'warning' && raw.params.tone !== 'error') return null
      if (typeof raw.params.title !== 'string' || !raw.params.title.trim() || raw.params.title.length > 256) return null
      if (raw.params.body !== undefined && (typeof raw.params.body !== 'string' || raw.params.body.length > 4096)) return null
      return {
        jsonrpc: '2.0',
        id: raw.id,
        method: 'showToast',
        params: {
          tone: raw.params.tone,
          title: raw.params.title,
          ...(raw.params.body !== undefined ? { body: raw.params.body } : {})
        }
      }
    }
    default:
      return null
  }
}

export const isPluginFrameRequest = validatePluginFrameRequest

/** 校验宿主 → 插件通知（供测试与宿主自检复用） */
export function validatePluginFrameNotification(raw: unknown): PluginFrameHostNotification | null {
  if (!isPlainRecord(raw) || raw.jsonrpc !== '2.0' || !hasExactKeys(raw, ['jsonrpc', 'method', 'params'])) return null
  if (!isPlainRecord(raw.params)) return null
  switch (raw.method) {
    case 'init': {
      if (!hasExactKeys(raw.params, ['pluginId', 'project', 'appearance'])) return null
      if (typeof raw.params.pluginId !== 'string' || !isValidPluginId(raw.params.pluginId)) return null
      if (!isValidProjectMeta(raw.params.project) || !isValidAppearance(raw.params.appearance)) return null
      return raw as unknown as PluginFrameHostNotification
    }
    case 'themeChanged':
      return isValidAppearance(raw.params) && hasExactKeys(raw.params, ['colorMode', 'theme', 'locale'])
        ? (raw as unknown as PluginFrameHostNotification)
        : null
    case 'entityNavigate':
      return hasExactKeys(raw.params, ['uri']) && typeof raw.params.uri === 'string' && parseEntityUri(raw.params.uri) !== null
        ? (raw as unknown as PluginFrameHostNotification)
        : null
    case 'projectStateChanged':
      return hasExactKeys(raw.params, ['project']) && isValidProjectMeta(raw.params.project)
        ? (raw as unknown as PluginFrameHostNotification)
        : null
    default:
      return null
  }
}

export function createPluginFrameSuccess(id: JsonRpcId, result: unknown): PluginFrameSuccessResponse {
  return { jsonrpc: '2.0', id, result }
}

export function createPluginFrameError(id: JsonRpcId | null, code: number, message: string): PluginFrameErrorResponse {
  return { jsonrpc: '2.0', id, error: { code, message } }
}
