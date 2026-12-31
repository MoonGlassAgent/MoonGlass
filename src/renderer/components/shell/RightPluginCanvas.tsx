import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Maximize2, Minimize2, Pin, PinOff, X } from 'lucide-react'
import { useTranslation } from '../../i18n'
import { useChatStore } from '../../store/chatStore'
import { usePiChatStore } from '../../store/piChatStore'
import { selectKeepAliveTabIds, useWorkbenchLayoutStore } from '../../store/workbenchLayoutStore'
import { pluginRegistry } from '../../plugins/registry'
import { PluginIcon } from '../../plugins/pluginIcon'
import { isPluginEnabled, usePluginConfigStore } from '../../store/pluginConfigStore'
import { useWorkbenchShell } from './workbenchShellContext'
import { PluginPanelActiveContext } from './PluginPanelActiveContext'

export function RightPluginCanvas(): React.JSX.Element | null {
  const { t } = useTranslation()
  const { hostBridge, mode } = useWorkbenchShell()
  const rightCanvasMode = useWorkbenchLayoutStore((state) => state.rightCanvasMode)
  const width = useWorkbenchLayoutStore((state) => state.rightCanvasWidth)
  const pinned = useWorkbenchLayoutStore((state) => state.rightCanvasPinned)
  const openTabs = useWorkbenchLayoutStore((state) => state.openTabs)
  const pluginConfig = usePluginConfigStore((state) => state.config)
  const activeTabId = useWorkbenchLayoutStore((state) => state.activeTabId)
  const keepAliveIds = useWorkbenchLayoutStore(selectKeepAliveTabIds)

  const activateTab = useWorkbenchLayoutStore((state) => state.activateTab)
  const closeTab = useWorkbenchLayoutStore((state) => state.closeTab)
  const toggleRightCanvasPinned = useWorkbenchLayoutStore((state) => state.toggleRightCanvasPinned)
  const toggleMaximize = useWorkbenchLayoutStore((state) => state.toggleMaximize)
  const closeCanvas = useWorkbenchLayoutStore((state) => state.closeCanvas)
  const setRightCanvasWidth = useWorkbenchLayoutStore((state) => state.setRightCanvasWidth)

  const messages = useChatStore((state) => state.messages)
  const projectStreaming = useChatStore((state) => state.streaming)
  const assistantStreaming = usePiChatStore((state) => state.streaming)
  const streaming = mode === 'assistant' ? assistantStreaming : projectStreaming
  const pendingCount = useMemo(() => {
    const answered = new Set<string>()
    for (const message of messages) {
      for (const response of message.decisionResponses ?? (message.decisionResponse ? [message.decisionResponse] : [])) {
        answered.add(response.requestId)
      }
    }
    return messages.filter((message) => message.decisionRequest && !answered.has(message.decisionRequest.id)).length
  }, [messages])

  const [pageVisible, setPageVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  )
  useEffect(() => {
    if (typeof document === 'undefined') return
    const syncVisibility = (): void => setPageVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', syncVisibility)
    syncVisibility()
    return () => document.removeEventListener('visibilitychange', syncVisibility)
  }, [])

  const registryVersion = useSyncExternalStore(
    (listener) => pluginRegistry.subscribe(listener),
    () => pluginRegistry.getVersion()
  )
  void registryVersion

  const visibleTabs = openTabs.filter((tab) => {
    const plugin = pluginRegistry.get(tab.pluginId)
    return plugin && isPluginEnabled(plugin.manifest, pluginConfig)
  })
  if (rightCanvasMode === 'hidden' || visibleTabs.length === 0) return null

  const maximized = rightCanvasMode === 'maximized'
  const keepAliveSet = new Set(keepAliveIds)
  const mountedTabs = visibleTabs.filter((tab) => keepAliveSet.has(tab.id) || tab.id === activeTabId)

  return (
    <section
      className={`relative flex min-h-0 flex-col border-l border-line bg-surface ${maximized ? 'min-w-0 flex-1' : 'shrink-0'}`}
      style={maximized ? undefined : { width: Math.min(width, window.innerWidth * 0.75) }}
      data-testid="right-plugin-canvas"
      data-canvas-mode={rightCanvasMode}
    >
      {!maximized && (
        <div
          role="separator"
          aria-orientation="vertical"
          title={t('workbenchShell.canvas.resizeWidth')}
          onMouseDown={(event) => {
            event.preventDefault()
            const startX = event.clientX
            const startWidth = useWorkbenchLayoutStore.getState().rightCanvasWidth
            document.body.style.cursor = 'col-resize'
            document.body.style.userSelect = 'none'
            const onMove = (moveEvent: MouseEvent): void => {
              setRightCanvasWidth(startWidth + (startX - moveEvent.clientX), window.innerWidth)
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
          className="absolute -left-1 top-0 z-20 h-full w-2 cursor-col-resize transition-colors hover:bg-accent/40"
        />
      )}

      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-line bg-surface px-2">
        {maximized && (
          <button
            type="button"
            onClick={toggleMaximize}
            title={t('workbenchShell.canvas.agentBreathing')}
            aria-label={t('workbenchShell.canvas.agentBreathing')}
            className="mr-1 flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-medium text-fg hover:border-accent hover:text-accent"
          >
            <span className={`size-2 rounded-full ${streaming ? 'animate-pulse bg-emerald-500' : pendingCount > 0 ? 'animate-pulse bg-amber-500' : 'bg-sky-400'}`} />
            <span className="hidden sm:inline">
              {streaming ? t('workbenchShell.canvas.agentRunning') : pendingCount > 0 ? t('workbenchShell.canvas.pendingDecisions', { count: pendingCount }) : t('workbenchShell.canvas.agentIdle')}
            </span>
          </button>
        )}

        <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
          {visibleTabs.map((tab) => {
            const active = tab.id === activeTabId
            const manifest = pluginRegistry.get(tab.pluginId)?.manifest
            return (
              <div
                key={tab.id}
                data-canvas-tab-id={tab.id}
                data-canvas-plugin-id={tab.pluginId}
                className={`group flex max-w-44 shrink-0 items-center rounded-lg px-2 py-1 text-xs ${
                  active ? 'bg-canvas font-medium text-fg shadow-sm ring-1 ring-line' : 'text-muted hover:bg-hover hover:text-fg'
                }`}
              >
                <button type="button" onClick={() => activateTab(tab.id)} className="inline-flex min-w-0 items-center gap-1.5 truncate text-left" title={tab.title}>
                  {manifest && <span className="shrink-0"><PluginIcon name={manifest.icon} size={12} /></span>}
                  <span className="truncate">{tab.title}</span>
                </button>
                <button
                  type="button"
                  onClick={(event) => { event.stopPropagation(); closeTab(tab.id) }}
                  title={t('common.close')}
                  aria-label={t('common.close')}
                  className="ml-1 flex size-4 shrink-0 items-center justify-center rounded text-faint hover:bg-red-50 hover:text-red-600"
                >
                  <X size={11} />
                </button>
              </div>
            )
          })}
        </div>

        <div className="flex shrink-0 items-center gap-0.5 pl-1">
          <button
            type="button"
            onClick={toggleRightCanvasPinned}
            title={pinned ? t('workbenchShell.canvas.unpin') : t('workbenchShell.canvas.pin')}
            aria-label={pinned ? t('workbenchShell.canvas.unpin') : t('workbenchShell.canvas.pin')}
            aria-pressed={pinned}
            className={`flex size-7 items-center justify-center rounded-lg ${pinned ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-hover hover:text-fg'}`}
          >
            {pinned ? <Pin size={14} /> : <PinOff size={14} />}
          </button>
          <button
            type="button"
            onClick={toggleMaximize}
            title={maximized ? t('workbenchShell.canvas.restore') : t('workbenchShell.canvas.maximize')}
            aria-label={maximized ? t('workbenchShell.canvas.restore') : t('workbenchShell.canvas.maximize')}
            className="flex size-7 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg"
          >
            {maximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          <button
            type="button"
            onClick={closeCanvas}
            title={t('workbenchShell.canvas.closeCanvas')}
            aria-label={t('workbenchShell.canvas.closeCanvas')}
            className="flex size-7 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        {mountedTabs.map((tab) => {
          const active = tab.id === activeTabId
          const plugin = pluginRegistry.get(tab.pluginId)
          const PanelComponent = plugin?.Panel
          return (
            <div key={tab.id} className={active ? 'h-full min-h-0' : 'hidden'} data-tab-id={tab.id}>
              {PanelComponent ? (
                <PluginPanelActiveContext.Provider value={active && pageVisible}>
                  <Suspense fallback={<div className="flex h-full items-center justify-center p-6 text-xs text-muted">{t('common.loading')}</div>}>
                    <PanelComponent
                      projectId={tab.projectId}
                      tabId={tab.id}
                      params={tab.params}
                      maximized={maximized}
                      isNarrow={!maximized && width < 480}
                      host={hostBridge}
                    />
                  </Suspense>
                </PluginPanelActiveContext.Provider>
              ) : (
                <div className="flex h-full items-center justify-center p-6 text-xs text-muted">{t('workbenchShell.canvas.panelUnavailable')}</div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
