/**
 * Stage 5 外部插件沙箱 iframe 宿主：只允许 allow-scripts，经 postMessage JSON-RPC 白名单通信
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { isEntityUri } from '@shared/plugin-contract'
import type { Phase } from '@shared/types'
import {
  createPluginFrameError,
  createPluginFrameSuccess,
  validatePluginFrameRequest,
  type PluginFrameAppearance,
  type PluginFrameContextChip,
  type PluginFrameHostNotification,
  type PluginFrameProjectMeta,
  type PluginFrameRequest,
  type PluginFrameResponse
} from '@shared/plugin-frame-protocol'
import type { PluginPanelProps } from './types'
import { getColorMode, getTheme } from '../theme'
import { getLocale } from '../i18n'

export interface SandboxedPluginFrameProps extends Partial<Omit<PluginPanelProps, 'host' | 'projectId'>> {
  pluginId: string
  entry: string
  projectId: string | null
  host: PluginPanelProps['host']
  title?: string
}

export function buildPluginFrameUrl(pluginId: string, entry: string): string {
  const encodedPath = entry.split('/').map(encodeURIComponent).join('/')
  return `moonglass-plugin://${pluginId}/${encodedPath}`
}

function currentAppearance(): PluginFrameAppearance {
  try {
    return { colorMode: getColorMode(), theme: getTheme(), locale: getLocale() }
  } catch {
    return { colorMode: 'light', theme: 'glacier', locale: 'zh-CN' }
  }
}

export function SandboxedPluginFrame({
  pluginId,
  entry,
  projectId,
  params,
  host,
  title
}: SandboxedPluginFrameProps): React.JSX.Element {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const readyRef = useRef(false)
  const hostRef = useRef(host)
  hostRef.current = host

  const [appearance, setAppearance] = useState<PluginFrameAppearance>(currentAppearance)
  const appearanceRef = useRef(appearance)
  appearanceRef.current = appearance
  const [projectMeta, setProjectMeta] = useState<PluginFrameProjectMeta | null>(null)
  const projectMetaRef = useRef(projectMeta)
  projectMetaRef.current = projectMeta

  const postToFrame = useCallback((message: PluginFrameHostNotification | PluginFrameResponse): void => {
    const target = iframeRef.current?.contentWindow
    if (target) target.postMessage(message, '*')
  }, [])

  const loadProjectMeta = useCallback(async (): Promise<void> => {
    if (!projectId) {
      setProjectMeta(null)
      return
    }
    try {
      const projects = await window.moonglass.project.list()
      const found = projects.find((project) => project.id === projectId)
      const next: PluginFrameProjectMeta = found
        ? { projectId: found.id, projectName: found.name, currentPhase: found.currentPhase as Phase }
        : { projectId, projectName: projectId, currentPhase: null }
      setProjectMeta(next)
    } catch {
      setProjectMeta({ projectId, projectName: projectId, currentPhase: null })
    }
  }, [projectId])

  useEffect(() => {
    readyRef.current = false
    void loadProjectMeta()
  }, [loadProjectMeta])

  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.moonglass?.project : undefined
    if (!api || typeof api.onChanged !== 'function') return undefined
    return api.onChanged((payload) => {
      if (!projectId || payload.projectId === projectId) void loadProjectMeta()
    })
  }, [loadProjectMeta, projectId])

  useEffect(() => {
    const sync = (): void => setAppearance(currentAppearance())
    window.addEventListener('moonglass-theme-change', sync)
    window.addEventListener('moonglass-color-mode-change', sync)
    window.addEventListener('moonglass-system-color-change', sync)
    window.addEventListener('moonglass-locale-change', sync)
    return () => {
      window.removeEventListener('moonglass-theme-change', sync)
      window.removeEventListener('moonglass-color-mode-change', sync)
      window.removeEventListener('moonglass-system-color-change', sync)
      window.removeEventListener('moonglass-locale-change', sync)
    }
  }, [])

  useEffect(() => {
    if (!readyRef.current) return
    postToFrame({ jsonrpc: '2.0', method: 'themeChanged', params: appearance })
  }, [appearance, postToFrame])

  useEffect(() => {
    if (!readyRef.current) return
    postToFrame({ jsonrpc: '2.0', method: 'projectStateChanged', params: { project: projectMeta } })
  }, [projectMeta, postToFrame])

  const entityUri = typeof params?.entityUri === 'string' && isEntityUri(params.entityUri) ? params.entityUri : null
  const previousEntityUriRef = useRef<string | null>(null)
  useEffect(() => {
    if (!readyRef.current || !entityUri || previousEntityUriRef.current === entityUri) return
    previousEntityUriRef.current = entityUri
    postToFrame({ jsonrpc: '2.0', method: 'entityNavigate', params: { uri: entityUri } })
  }, [entityUri, postToFrame])

  const handleInitLoad = (): void => {
    readyRef.current = true
    postToFrame({
      jsonrpc: '2.0',
      method: 'init',
      params: { pluginId, project: projectMetaRef.current, appearance: appearanceRef.current }
    })
    previousEntityUriRef.current = entityUri
    if (entityUri) postToFrame({ jsonrpc: '2.0', method: 'entityNavigate', params: { uri: entityUri } })
  }

  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      const frameWindow = iframeRef.current?.contentWindow
      if (!frameWindow || event.source !== frameWindow) return
      const request = validatePluginFrameRequest(event.data)
      if (!request) {
        const raw = event.data as { jsonrpc?: unknown; id?: unknown } | null
        if (raw && typeof raw === 'object' && raw.jsonrpc === '2.0' &&
            (typeof raw.id === 'string' || typeof raw.id === 'number')) {
          postToFrame(createPluginFrameError(raw.id, -32602, 'Invalid plugin frame request'))
        }
        return
      }

      void executePluginRequest(request, pluginId, hostRef.current)
        .then((result) => postToFrame(createPluginFrameSuccess(request.id, result ?? null)))
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : String(error)
          postToFrame(createPluginFrameError(request.id, -32000, message.slice(0, 512)))
        })
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [pluginId, postToFrame])

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-surface">
      <iframe
        ref={iframeRef}
        title={title ?? pluginId}
        src={buildPluginFrameUrl(pluginId, entry)}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        onLoad={handleInitLoad}
        className="h-full min-h-0 w-full flex-1 border-0 bg-transparent"
        data-testid="sandboxed-plugin-frame"
      />
    </div>
  )
}

export async function executePluginRequest(
  request: PluginFrameRequest,
  pluginId: string,
  host: PluginPanelProps['host']
): Promise<unknown> {
  switch (request.method) {
    case 'askAi': {
      const chip: PluginFrameContextChip = request.params.chip
      host.injectChatContext(chip)
      return { ok: true }
    }
    case 'openEntity':
      return host.openEntityUri(request.params.uri)
    case 'callPluginMcpTool':
      // pluginId 只取当前面板闭包，绝不读取 iframe 上行载荷中的插件标识
      return window.moonglass.plugin.callMcpTool(pluginId, request.params.toolName, request.params.args)
    case 'showToast':
      host.notify(request.params.tone, request.params.title, request.params.body)
      return { ok: true }
  }
}
