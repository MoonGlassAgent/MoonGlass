/**
 * MoonGlass 2.0 主工作台壳：
 * 左栏（项目 + 当前阶段会话） + 中间（1 行态势条 + 统一对话/兼容 Outlet） + 右侧插件画布。
 * 保留旧 AppLayout 全部全局桥接职责；最大化时中间列以 CSS hidden 隐藏而不卸载 DOM。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useNavigate, useParams, useRouterState } from '@tanstack/react-router'
import { ArrowLeft, PanelLeftOpen } from 'lucide-react'
import type { AppBootstrapState } from '@shared/app'
import { entityUriToFileRef, formatEntityUri, isValidPhase, parseEntityUri, parsePresentUiEvent, validatePluginUiPresentEvent } from '@shared/plugin-contract'
import type { PluginUiPresentEvent } from '@shared/plugin-contract'
import type { NotificationTarget } from '@shared/notification'
import { ConfirmProvider, ToastViewport } from '../components/ui'
import { ExternalAgentConsentModal } from '../components/external-agent/ExternalAgentConsentModal'
import { LicenseStatusBanner } from '../components/LicenseStatusBanner'
import { AmbientStatusBar } from '../components/shell/AmbientStatusBar'
import { CreateProjectDialog } from '../components/shell/CreateProjectDialog'
import { CommandPalette } from '../components/shell/CommandPalette'
import { Modal } from '../components/ui'
import { PluginManagerPanel } from '../components/plugins/PluginManagerPanel'
import { OPEN_ENTITY_URI_EVENT } from '../components/MarkdownPreview'
import { toast } from '../store/toastStore'
import { ProjectSessionRail } from '../components/shell/ProjectSessionRail'
import { RightPluginCanvas } from '../components/shell/RightPluginCanvas'
import {
  LAST_PROJECT_STORAGE_KEY,
  hasOpenModalDialog,
  isConversationColumnHidden,
  shouldAutoOpenPresentedPanel,
  resolveEscapeCanvasAction,
  resolvePluginTitle,
  resolveProjectStageView,
  resolveShellShortcut,
  resolveWorkbenchCanvasBridge
} from '../components/shell/shell-utils'
import {
  type WorkbenchMode,
  type WorkbenchShellContextValue,
  WorkbenchShellContext
} from '../components/shell/workbenchShellContext'
import { ManagedRunDialog } from '../components/workspace/ManagedRunDialog'
import { ChangeRequestModal } from '../components/workspace/ChangeRequestModal'
import { ArtifactDriftModal } from '../components/workspace/ArtifactDriftModal'
import { useProjectWorkflow } from '../components/workspace/useProjectWorkflow'
import { getLocale, setLocale, t } from '../i18n'
import type { PluginHostBridge } from '../plugins/hostBridge'
import { pluginRegistry } from '../plugins/registry'
import { BUILTIN_PLUGIN_IDS, SHELL_PLUGIN_IDS, ensureBuiltinPlugins } from '../plugins/builtin'
import { startExternalPluginBridge } from '../plugins/externalPluginBridge'
import { isPluginEnabled, usePluginConfigStore } from '../store/pluginConfigStore'
import { applyColorMode, applyTheme, getColorMode, getTheme } from '../theme'
import { useAppStore } from '../store/appStore'
import { useChatStore } from '../store/chatStore'
import { useManagedStore } from '../store/managedStore'
import { dispatchNotificationTarget, NOTIFICATION_NAVIGATE_EVENT } from '../store/notificationNavigation'
import { usePiChatStore } from '../store/piChatStore'
import { usePetStore } from '../store/petStore'
import { useToastStore } from '../store/toastStore'
import { useWorkbenchLayoutStore } from '../store/workbenchLayoutStore'

ensureBuiltinPlugins()

export function WorkbenchShell(): React.JSX.Element {
  return (
    <ConfirmProvider>
      <WorkbenchShellRuntime />
    </ConfirmProvider>
  )
}

function WorkbenchShellRuntime(): React.JSX.Element {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const routeParams = useParams({ strict: false }) as { projectId?: string }

  const [isDsh, setIsDsh] = useState(() => typeof document !== 'undefined' && document.documentElement.dataset.moonglassHost === 'dsh')
  const [bootstrap, setBootstrap] = useState<AppBootstrapState | null>(null)
  const [createProjectDialog, setCreateProjectDialog] = useState<{ open: boolean; mode: 'create' | 'import' }>({ open: false, mode: 'create' })
  const [legacyRedirectNonce, setLegacyRedirectNonce] = useState(0)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const [pluginManagerOpen, setPluginManagerOpen] = useState(false)
  const pendingLegacyOpenRef = useRef<{ pluginId: string; projectId: string | null; targetPath: string } | null>(null)

  const leftRailCollapsed = useWorkbenchLayoutStore((state) => state.leftRailCollapsed)
  const leftRailWidth = useWorkbenchLayoutStore((state) => state.leftRailWidth)
  const setLeftRailWidth = useWorkbenchLayoutStore((state) => state.setLeftRailWidth)
  const toggleLeftRail = useWorkbenchLayoutStore((state) => state.toggleLeftRail)
  const rightCanvasMode = useWorkbenchLayoutStore((state) => state.rightCanvasMode)
  const verifStageViewByProject = useWorkbenchLayoutStore((state) => state.verifStageViewByProject)

  useEffect(() => {
    const syncHost = (): void => setIsDsh(document.documentElement.dataset.moonglassHost === 'dsh')
    syncHost()
    const observer = new MutationObserver(syncHost)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-moonglass-host'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    usePluginConfigStore.getState().initialize()
  }, [])

  useEffect(() => {
    if (isDsh) return
    return usePetStore.getState().initialize()
  }, [isDsh])

  useEffect(() => startExternalPluginBridge(), [])

  useEffect(() => {
    void window.moonglass.app.getBootstrapState().then(setBootstrap)
    return window.moonglass.app.onBootstrapChanged(setBootstrap)
  }, [])

  useEffect(() => {
    void window.moonglass.ui.reportAppearance({ colorMode: getColorMode(), theme: getTheme(), locale: getLocale() })
  }, [])

  useEffect(() => {
    const goToTarget = (target: NotificationTarget): void => {
      if (!target.projectId) return
      dispatchNotificationTarget(target)
      void navigate({ to: '/workspace/$projectId', params: { projectId: target.projectId } })
    }

    const offEvent = window.moonglass.notification.onEvent((payload) => {
      const hasTarget = Boolean(payload.target.projectId)
      const actionLabel = hasTarget
        ? (payload.sticky ? t('common.goToHandle') : t('common.view'))
        : undefined
      useToastStore.getState().push(payload.tone, payload.title, payload.body, {
        sticky: payload.sticky,
        durationMs: payload.sticky ? undefined : 6500,
        actionLabel,
        onAction: hasTarget ? () => goToTarget(payload.target) : undefined
      })
    })

    const offNavigate = window.moonglass.notification.onNavigate((target) => {
      goToTarget(target)
    })
    const offManagedRun = window.moonglass.managedRun.onEvent((payload) => {
      useManagedStore.getState().applySnapshot(payload.snapshot)
    })
    const offWorkbench = window.moonglass.piChat.onWorkbenchChanged((payload) => {
      window.dispatchEvent(new CustomEvent('moonglass:workbench-changed', { detail: payload }))
      if (payload.kind === 'providers') window.dispatchEvent(new Event('moonglass:llm-config-changed'))
      if (payload.kind === 'appearance') {
        const appearance = payload.detail as { colorMode: 'light' | 'dark' | 'system'; theme: 'glacier' | 'jade' | 'graphite' | 'coral'; locale: 'zh-CN' | 'en' }
        applyTheme(appearance.theme)
        applyColorMode(appearance.colorMode)
        setLocale(appearance.locale)
      }
    })

    return () => {
      offEvent()
      offNavigate()
      offManagedRun()
      offWorkbench()
    }
  }, [navigate, t])

  const mode: WorkbenchMode = pathname.startsWith('/workspace/')
    ? 'project'
    : pathname === '/pi-chat'
      ? 'assistant'
      : pathname === '/' || pathname === '/projects'
        ? 'welcome'
        : 'legacy'

  const activeProjectId = mode === 'project' || mode === 'legacy' ? (routeParams.projectId ?? null) : null
  const workflow = useProjectWorkflow(mode === 'project' || mode === 'legacy' ? activeProjectId : null)

  const openProject = useCallback((projectId: string): void => {
    localStorage.setItem(LAST_PROJECT_STORAGE_KEY, projectId)
    useAppStore.getState().setCurrentProject(projectId)
    void navigate({ to: '/workspace/$projectId', params: { projectId } })
  }, [navigate])

  const openVerifRunStage = useCallback((targetProjectId?: string | null): void => {
    const pid = targetProjectId ?? activeProjectId
    const layout = useWorkbenchLayoutStore.getState()
    if (pid) layout.setVerifStageView(pid, 'verifrun')
    if (layout.rightCanvasMode === 'maximized') layout.toggleMaximize()
    if (pid && (pid !== activeProjectId || mode !== 'project')) openProject(pid)
  }, [activeProjectId, mode, openProject])

  const openChatStage = useCallback((targetProjectId?: string | null): void => {
    const pid = targetProjectId ?? activeProjectId
    const layout = useWorkbenchLayoutStore.getState()
    if (pid) layout.setVerifStageView(pid, 'chat')
    if (layout.rightCanvasMode === 'maximized') layout.toggleMaximize()
    if (pid && (pid !== activeProjectId || mode !== 'project')) openProject(pid)
  }, [activeProjectId, mode, openProject])

  const stageView = useMemo(
    () => resolveProjectStageView(activeProjectId, workflow.project?.currentPhase, verifStageViewByProject),
    [activeProjectId, workflow.project?.currentPhase, verifStageViewByProject]
  )

  useEffect(() => {
    const onNotificationNavigate = (event: Event): void => {
      const target = (event as CustomEvent<NotificationTarget>).detail
      if (!target?.projectId) return
      if (target.tab === 'verifrun') openVerifRunStage(target.projectId)
      else if (target.tab === 'chat' || target.sessionName) openChatStage(target.projectId)
    }
    window.addEventListener(NOTIFICATION_NAVIGATE_EVENT, onNotificationNavigate)
    return () => window.removeEventListener(NOTIFICATION_NAVIGATE_EVENT, onNotificationNavigate)
  }, [openChatStage, openVerifRunStage])

  const openAssistant = useCallback((): void => {
    if (document.documentElement.dataset.moonglassHost === 'dsh') return
    void navigate({ to: '/pi-chat' })
  }, [navigate])

  const openWelcome = useCallback((): void => {
    void navigate({ to: '/projects' })
  }, [navigate])

  const openCreateProject = useCallback((dialogMode: 'create' | 'import' = 'create'): void => {
    setCreateProjectDialog({ open: true, mode: dialogMode })
  }, [])

  useEffect(() => {
    useAppStore.getState().setCurrentProject(activeProjectId)
    if (activeProjectId) localStorage.setItem(LAST_PROJECT_STORAGE_KEY, activeProjectId)
  }, [activeProjectId])

  const workflowProjectId = workflow.project?.id
  const workflowPhase = workflow.project?.currentPhase
  useEffect(() => {
    const scopeProjectId = mode === 'project' || mode === 'legacy' ? activeProjectId : null
    const phase = scopeProjectId && workflowProjectId === scopeProjectId ? (workflowPhase ?? null) : null
    useWorkbenchLayoutStore.getState().switchScope(scopeProjectId, phase)
  }, [activeProjectId, mode, workflowPhase, workflowProjectId])

  const redirectLegacyPlugin = useCallback((pluginId: string, projectId: string | null): void => {
    const fallbackProjectId = projectId ?? localStorage.getItem(LAST_PROJECT_STORAGE_KEY)
    const targetPath = fallbackProjectId ? `/workspace/${encodeURIComponent(fallbackProjectId)}` : '/projects'
    pendingLegacyOpenRef.current = { pluginId, projectId, targetPath }
    if (pathname === targetPath) {
      setLegacyRedirectNonce((value) => value + 1)
    } else if (fallbackProjectId) {
      void navigate({ to: '/workspace/$projectId', params: { projectId: fallbackProjectId }, replace: true })
    } else {
      void navigate({ to: '/projects', replace: true })
    }
  }, [navigate, pathname])

  useEffect(() => {
    const pending = pendingLegacyOpenRef.current
    if (!pending || pathname !== pending.targetPath) return
    if (pending.projectId && (workflowProjectId !== pending.projectId || !workflowPhase)) return
    pendingLegacyOpenRef.current = null
    const manifest = pluginRegistry.get(pending.pluginId)?.manifest
    if (!manifest || !isPluginEnabled(manifest, usePluginConfigStore.getState().config)) return
    useWorkbenchLayoutStore.getState().openTab({
      pluginId: pending.pluginId,
      title: resolvePluginTitle(manifest.titleKey, manifest.fallbackTitle),
      projectId: pending.projectId,
      maximized: true
    })
  }, [pathname, workflowPhase, workflowProjectId, legacyRedirectNonce])

  const toggleQuickPanel = useCallback((pluginId: string, title: string, params?: Record<string, unknown>): string => {
    const manifest = pluginRegistry.get(pluginId)?.manifest
    if (manifest && !isPluginEnabled(manifest, usePluginConfigStore.getState().config)) return ''
    const state = useWorkbenchLayoutStore.getState()
    const tabId = `${pluginId}::${activeProjectId ?? 'global'}`
    if (state.rightCanvasMode !== 'hidden' && state.activeTabId === tabId) {
      state.hideCanvas()
      return tabId
    }
    return state.openTab({ pluginId, title, projectId: activeProjectId, params })
  }, [activeProjectId])

  const hostBridge = useMemo<PluginHostBridge>(() => ({
    openPluginPanel: (options) => {
      const manifest = pluginRegistry.get(options.pluginId)?.manifest
      const targetProjectId = options.projectId !== undefined
        ? options.projectId
        : manifest?.scope === 'global' ? null : activeProjectId
      if (!manifest || !isPluginEnabled(manifest, usePluginConfigStore.getState().config)) {
        return `${options.pluginId}::${targetProjectId ?? 'global'}`
      }
      const title = options.title ?? resolvePluginTitle(manifest.titleKey, manifest.fallbackTitle)
      return useWorkbenchLayoutStore.getState().openTab({
        id: options.tabId,
        pluginId: options.pluginId,
        title,
        projectId: targetProjectId,
        params: options.params,
        tabPinned: options.pinned,
        pinned: options.pinned,
        maximized: options.maximized
      })
    },
    openEntityUri: (uri) => {
      const parsed = typeof uri === 'string' ? parseEntityUri(uri) : uri
      if (!parsed) return false
      const canonical = formatEntityUri(parsed)
      const revealNonce = Date.now()
      if (parsed.kind === 'phase') {
        const phaseCandidate = parsed.path.toUpperCase()
        if (!isValidPhase(phaseCandidate)) return false
        if (workflow.project && activeProjectId) {
          if (workflow.project.currentPhase === phaseCandidate) {
            toast.info(t('stage4.deepLink.phaseAlreadyCurrent', { phase: phaseCandidate }))
          } else {
            void workflow.handleEnterPhase(phaseCandidate)
            toast.info(t('stage4.deepLink.enteringPhase', { phase: phaseCandidate }))
          }
          return true
        }
        return false
      }
      if (parsed.kind === 'plugin') {
        const manifest = pluginRegistry.get(parsed.path)?.manifest
        if (!manifest || !isPluginEnabled(manifest, usePluginConfigStore.getState().config) || !pluginRegistry.get(parsed.path)?.Panel) return false
        useWorkbenchLayoutStore.getState().openTab({
          pluginId: parsed.path,
          title: resolvePluginTitle(manifest.titleKey, manifest.fallbackTitle),
          projectId: manifest.scope === 'global' ? null : activeProjectId
        })
        return true
      }

      const handledPlugins = pluginRegistry.listByEntityKind(parsed.kind)
      const targetPlugin = handledPlugins.find((plugin) =>
        plugin.Panel && isPluginEnabled(plugin.manifest, usePluginConfigStore.getState().config)
      )
      if (!targetPlugin) {
        toast.warning(t('stage4.deepLink.entityUnsupported'))
        return false
      }
      const { manifest } = targetPlugin
      const targetProjectId = manifest.scope === 'global'
        ? null
        : (activeProjectId ?? localStorage.getItem(LAST_PROJECT_STORAGE_KEY))
      const params: Record<string, unknown> = { entityUri: canonical, revealNonce }
      if (parsed.kind === 'file') {
        const ref = entityUriToFileRef(parsed)
        if (!ref || !targetProjectId) return false
        params.path = ref
        if (workflow.project?.id === targetProjectId) void workflow.openFile(ref)
        else sessionStorage.setItem('moonglass-pending-project-file', JSON.stringify({ projectId: targetProjectId, path: ref }))
      } else if (parsed.kind === 'rtl-instance') {
        params.instancePath = parsed.path
      } else if (parsed.kind === 'rtl-signal') {
        const lastDot = parsed.path.lastIndexOf('.')
        const instancePath = parsed.query?.instance ?? (lastDot > 0 ? parsed.path.slice(0, lastDot) : undefined)
        const signalName = parsed.query?.instance || lastDot <= 0 ? parsed.path : parsed.path.slice(lastDot + 1)
        params.signalName = signalName
        if (instancePath) params.instancePath = instancePath
      } else if (parsed.kind === 'verif-blocker') {
        params.blockerId = parsed.path
      } else if (parsed.kind === 'verif-case') {
        params.caseId = parsed.path
      } else if (parsed.kind === 'board-task') {
        params.taskId = parsed.path
      }
      if (targetProjectId && manifest.scope !== 'global' && targetProjectId !== activeProjectId) {
        openProject(targetProjectId)
      }
      useWorkbenchLayoutStore.getState().openTab({
        pluginId: manifest.id,
        title: resolvePluginTitle(manifest.titleKey, manifest.fallbackTitle),
        projectId: targetProjectId,
        params
      })
      return true
    },
    injectChatContext: (chip) => {
      window.dispatchEvent(new CustomEvent('moonglass:inject-chat-context', { detail: chip }))
    },
    sendChatPrompt: async (text, options) => {
      if (!text.trim()) return
      const targetProjectId = options?.projectId !== undefined ? options.projectId : activeProjectId
      if (targetProjectId) {
        useWorkbenchLayoutStore.getState().setVerifStageView(targetProjectId, 'chat')
        await useChatStore.getState().ensure(targetProjectId)
        await useChatStore.getState().send(text, undefined, targetProjectId)
      } else {
        const pi = usePiChatStore.getState()
        if (!pi.activeSessionId) await pi.create()
        await usePiChatStore.getState().send(text)
      }
    },
    toggleMaximize: () => useWorkbenchLayoutStore.getState().toggleMaximize(),
    closeTab: (tabId) => useWorkbenchLayoutStore.getState().closeTab(tabId),
    notify: (tone, title, body) => { useToastStore.getState().push(tone, title, body) },
    setCanvasPinned: (pinned) => useWorkbenchLayoutStore.getState().setRightCanvasPinned(pinned)
  }), [activeProjectId, workflow, openProject])

  // 文件/验证运行旧入口桥接到右侧画布 Tab；最大化时仅隐藏对话区 DOM，不触发跳转卸载
  const mainTab = workflow.mainTab
  const activeFilePath = workflow.activeFile?.path
  const activeFileRevealKey = workflow.activeFile?.revealKey
  const canvasBridgeSignatureRef = useRef<string | null>(null)
  useEffect(() => {
    const next = resolveWorkbenchCanvasBridge({
      activeProjectId,
      workflowProjectId,
      workflowPhase,
      mainTab,
      activeFilePath,
      activeFileRevealKey
    }, canvasBridgeSignatureRef.current)
    canvasBridgeSignatureRef.current = next.signature
    if (!next.target) return
    if (next.target.plugin === 'verifrun') {
      openVerifRunStage(activeProjectId)
    } else {
      useWorkbenchLayoutStore.getState().openTab({
        pluginId: SHELL_PLUGIN_IDS.files,
        title: t('workbenchShell.ambient.files'),
        projectId: activeProjectId,
        params: { path: next.target.path }
      })
    }
  }, [activeProjectId, workflowProjectId, workflowPhase, mainTab, activeFilePath, activeFileRevealKey, openVerifRunStage])

  const hostBridgeRef = useRef(hostBridge)
  hostBridgeRef.current = hostBridge
  const openProjectRef = useRef(openProject)
  openProjectRef.current = openProject

  useEffect(() => {
    const onOpenEntity = (event: Event): void => {
      const uri = (event as CustomEvent<{ uri?: string }>).detail?.uri
      if (uri) hostBridgeRef.current.openEntityUri(uri)
    }
    window.addEventListener(OPEN_ENTITY_URI_EVENT, onOpenEntity)
    return () => window.removeEventListener(OPEN_ENTITY_URI_EVENT, onOpenEntity)
  }, [])

  const activeProjectIdRef = useRef(activeProjectId)
  activeProjectIdRef.current = activeProjectId

  useEffect(() => {
    const seenPresentIds: string[] = []
    const seenPresentSet = new Set<string>()
    const markSeen = (id: string): boolean => {
      if (seenPresentSet.has(id)) return false
      seenPresentSet.add(id)
      seenPresentIds.push(id)
      if (seenPresentIds.length > 32) {
        const oldest = seenPresentIds.shift()
        if (oldest) seenPresentSet.delete(oldest)
      }
      return true
    }

    const openPresentPanel = (event: PluginUiPresentEvent): void => {
      const bridge = hostBridgeRef.current
      const plugin = pluginRegistry.get(event.pluginId)
      if (event.entityUri && bridge.openEntityUri(event.entityUri)) return
      const scope = plugin?.manifest.scope ?? 'project'
      const targetProjectId = scope === 'global' ? null : (event.projectId === 'global' ? null : event.projectId)
      bridge.openPluginPanel({
        pluginId: event.pluginId,
        projectId: targetProjectId,
        params: {
          ...(event.cardPayload ?? {}),
          ...(event.entityUri ? { entityUri: event.entityUri } : {}),
          revealNonce: event.timestamp
        }
      })
    }

    const handlePresentEvent = (raw: unknown): void => {
      const event = validatePluginUiPresentEvent(raw)
      if (!event || !markSeen(event.id)) return
      const plugin = pluginRegistry.get(event.pluginId)
      const enabled = plugin ? isPluginEnabled(plugin.manifest, usePluginConfigStore.getState().config) : false
      if (!event.autoOpenPanel || !enabled || !plugin?.Panel) return
      const currentProjectId = activeProjectIdRef.current
      const isDifferentProject = event.projectId !== 'global' && Boolean(currentProjectId) && event.projectId !== currentProjectId
      const mode = useWorkbenchLayoutStore.getState().rightCanvasMode
      if (!isDifferentProject && shouldAutoOpenPresentedPanel(mode)) {
        openPresentPanel(event)
        return
      }
      const title = resolvePluginTitle(plugin.manifest.titleKey, plugin.manifest.fallbackTitle)
      toast.info(
        t('stage4.inlineCard.openToastTitle', { title }),
        t('stage4.uiPresent.recommendDetail'),
        { actionLabel: t('stage4.uiPresent.viewAction'), durationMs: 7000, onAction: () => openPresentPanel(event) }
      )
    }

    const offUiPresent = typeof window.moonglass.plugin?.onUiPresent === 'function'
      ? window.moonglass.plugin.onUiPresent(handlePresentEvent)
      : () => {}
    const offAgentEvent = window.moonglass.agent.onEvent((payload) => {
      const agentEvent = payload.event
      if (agentEvent.type !== 'tool-end' || agentEvent.toolName !== 'moonglass_present_ui' || agentEvent.isError) return
      const event = parsePresentUiEvent({
        text: agentEvent.output,
        toolName: agentEvent.toolName,
        defaultProjectId: payload.projectId
      })
      if (event) handlePresentEvent(event)
    })
    return () => { offUiPresent(); offAgentEvent() }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const modalOpen = createProjectDialog.open || workflow.managedDialogOpen || workflow.changeDialogOpen || workflow.driftDialogOpen || hasOpenModalDialog()
      const action = resolveShellShortcut(event, { modalOpen })
      if (!action) return
      event.preventDefault()
      const store = useWorkbenchLayoutStore.getState()
      if (action === 'open-command-palette') {
        setCommandPaletteOpen((value) => !value)
      } else if (action === 'toggle-left-rail') {
        store.toggleLeftRail()
      } else if (action === 'toggle-maximize') {
        if (store.rightCanvasMode === 'hidden') store.setRightCanvasMode('split')
        else store.toggleMaximize()
      } else {
        const escapeAction = resolveEscapeCanvasAction(store.rightCanvasMode, store.rightCanvasPinned)
        if (escapeAction === 'unmaximize') store.toggleMaximize()
        else if (escapeAction === 'hide') store.hideCanvas()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [createProjectDialog.open, workflow.managedDialogOpen, workflow.changeDialogOpen, workflow.driftDialogOpen])

  const contextValue = useMemo<WorkbenchShellContextValue>(() => ({
    workflow,
    activeProjectId,
    mode,
    pathname,
    isDsh,
    hostBridge,
    stageView,
    openVerifRunStage,
    openChatStage,
    openProject,
    openAssistant,
    openWelcome,
    openCreateProject,
    createProjectDialog,
    setCreateProjectDialog,
    toggleQuickPanel,
    redirectLegacyPlugin,
    commandPaletteOpen,
    setCommandPaletteOpen,
    pluginManagerOpen,
    openPluginManager: () => setPluginManagerOpen(true)
  }), [workflow, activeProjectId, mode, pathname, isDsh, hostBridge, stageView, openVerifRunStage, openChatStage, openProject, openAssistant, openWelcome, openCreateProject, createProjectDialog, toggleQuickPanel, redirectLegacyPlugin, commandPaletteOpen, pluginManagerOpen])

  const readyWorkflow = workflow.project ? { ...workflow, project: workflow.project } : null

  return (
    <WorkbenchShellContext.Provider value={contextValue}>
      <div className="workbench-shell flex h-screen w-screen overflow-hidden bg-canvas text-fg">
        {!leftRailCollapsed && <ProjectSessionRail />}
        {!leftRailCollapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            title={t('workbenchShell.canvas.resizeRailWidth')}
            onMouseDown={(event) => {
              event.preventDefault()
              const startX = event.clientX
              const startWidth = useWorkbenchLayoutStore.getState().leftRailWidth
              document.body.style.cursor = 'col-resize'
              document.body.style.userSelect = 'none'
              const onMove = (moveEvent: MouseEvent): void => {
                setLeftRailWidth(startWidth + (moveEvent.clientX - startX))
              }
              const onUp = (): void => {
                document.body.style.cursor = ''
                document.body.style.userSelect = ''
                document.removeEventListener('mousemove', onMove)
                document.removeEventListener('mouseup', onUp)
              }
              document.addEventListener('mousemove', onMove)
              document.addEventListener('mouseup', onUp)
            }}
            className="w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-accent/40"
          />
        )}

        <div className={`flex min-w-0 flex-1 flex-col ${isConversationColumnHidden(rightCanvasMode) ? 'hidden' : ''}`} data-testid="conversation-column">
          {mode === 'legacy' ? (
            <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line bg-surface px-3">
              {leftRailCollapsed && (
                <button
                  type="button"
                  onClick={toggleLeftRail}
                  title={t('workbenchShell.rail.expand')}
                  aria-label={t('workbenchShell.rail.expand')}
                  className="flex size-7 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg"
                >
                  <PanelLeftOpen size={16} />
                </button>
              )}
              <button
                type="button"
                onClick={() => (activeProjectId ? openProject(activeProjectId) : openWelcome())}
                className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 text-xs font-medium text-accent hover:border-accent"
              >
                <ArrowLeft size={13} />
                {t('workbenchShell.shell.backToConversation')}
              </button>
              <span className="truncate text-[11px] text-muted">{t('workbenchShell.shell.legacyViewHint')}</span>
            </div>
          ) : (
            <AmbientStatusBar />
          )}
          <div className="min-h-0 flex-1 overflow-hidden">
            <Outlet />
          </div>
        </div>

        <RightPluginCanvas />

        {readyWorkflow && (
          <>
            <ManagedRunDialog c={readyWorkflow} />
            <ChangeRequestModal c={readyWorkflow} />
            <ArtifactDriftModal c={readyWorkflow} />
          </>
        )}
        <CreateProjectDialog />
        <CommandPalette open={commandPaletteOpen} onClose={() => setCommandPaletteOpen(false)} />
        <Modal
          open={pluginManagerOpen}
          onClose={() => setPluginManagerOpen(false)}
          title={t('workbenchShell.rail.pluginManagerTitle')}
          description={t('pluginsUi.managerDescription')}
          size="xl"
        >
          <PluginManagerPanel />
        </Modal>
        <ExternalAgentConsentModal />
        <ToastViewport />
        <LicenseStatusBanner />
        {bootstrap?.error && (
          <div className="fixed bottom-4 right-4 z-[150] rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 shadow-lg">
            {t('common.bootstrapDegraded', { error: bootstrap.error })}
          </div>
        )}
        {bootstrap && !bootstrap.ready && (
          <div className="fixed bottom-4 right-4 z-[150] rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800 shadow-lg">
            {t('common.bootstrapBackground')}
          </div>
        )}
      </div>
    </WorkbenchShellContext.Provider>
  )
}
