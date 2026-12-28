import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { Bot, Check, Command, FlaskConical, GitPullRequest, MessageSquare, MoreHorizontal, PanelLeftOpen, Plug, Square, Wrench } from 'lucide-react'
import { phaseLabel, useTranslation } from '../../i18n'
import petIconUrl from '../../assets/moonglass-pet-3d.png'
import { useChatStore } from '../../store/chatStore'
import { usePetStore } from '../../store/petStore'
import { useWorkbenchLayoutStore } from '../../store/workbenchLayoutStore'
import { Button } from '../ui'
import { ChangeTransactionBar } from '../workspace/ChangeTransactionBar'
import { ExternalAgentWorkspaceBadge } from '../workspace/ExternalAgentWorkspaceBadge'
import { FixWindowBanner } from '../verif-run'
import { pluginRegistry } from '../../plugins/registry'
import { PluginIcon } from '../../plugins/pluginIcon'
import { BUILTIN_PLUGIN_IDS } from '../../plugins/builtin/ids'
import { isPluginEnabled, sortPluginsByConfig, usePluginConfigStore } from '../../store/pluginConfigStore'
import { resolvePluginTitle, resolveVerifRunIndicator } from './shell-utils'
import { PhaseSwitcherPopover } from './PhaseSwitcherPopover'
import { useWorkbenchShell } from './workbenchShellContext'

export function AmbientStatusBar(): React.JSX.Element {
  const { t } = useTranslation()
  const { workflow, mode, isDsh, stageView, openProject, openVerifRunStage, openChatStage, toggleQuickPanel, setCommandPaletteOpen, openPluginManager } = useWorkbenchShell()
  const petEnabled = usePetStore((state) => state.enabled)
  const petBusy = usePetStore((state) => state.busy)
  const togglePet = usePetStore((state) => state.toggle)
  const project = workflow.project
  const projectId = project?.id ?? null
  const leftRailCollapsed = useWorkbenchLayoutStore((state) => state.leftRailCollapsed)
  const toggleLeftRail = useWorkbenchLayoutStore((state) => state.toggleLeftRail)
  const activeTabId = useWorkbenchLayoutStore((state) => state.activeTabId)
  const rightCanvasMode = useWorkbenchLayoutStore((state) => state.rightCanvasMode)
  const openTabs = useWorkbenchLayoutStore((state) => state.openTabs)
  const streaming = useChatStore((state) => state.streaming)
  const [openPill, setOpenPill] = useState<'managed' | 'change' | 'fix' | null>(null)
  const [pluginsMenuOpen, setPluginsMenuOpen] = useState(false)
  const pluginConfig = usePluginConfigStore((state) => state.config)

  useEffect(() => {
    setPluginsMenuOpen(false)
  }, [projectId])

  useEffect(() => {
    if (!pluginsMenuOpen) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setPluginsMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [pluginsMenuOpen])
  const registryVersion = useSyncExternalStore(
    useCallback((listener) => pluginRegistry.subscribe(listener), []),
    useCallback(() => pluginRegistry.getVersion(), [])
  )
  void registryVersion
  const quickPlugins = project
    ? sortPluginsByConfig(
        pluginRegistry.listByScope('project').filter((plugin) =>
          isPluginEnabled(plugin.manifest, pluginConfig) &&
          plugin.manifest.capabilities.includes('side-panel') &&
          Boolean(plugin.Panel) &&
          (plugin.manifest.id !== BUILTIN_PLUGIN_IDS.verifRun || project.currentPhase === 'VERIF')
        ),
        pluginConfig
      )
    : []

  const activePluginId = openTabs.find((tab) => tab.id === activeTabId)?.pluginId
  const isPluginActive = (pluginId: string): boolean =>
    rightCanvasMode !== 'hidden' && activePluginId === pluginId
  const hasActiveProjectPlugin = Boolean(activePluginId && quickPlugins.some((plugin) => plugin.manifest.id === activePluginId) && rightCanvasMode !== 'hidden')

  const quickMenuItem = (pluginId: string, label: string, icon: React.ReactNode, enabled = true): React.JSX.Element => {
    const active = isPluginActive(pluginId)
    return (
      <button
        key={pluginId}
        type="button"
        role="menuitem"
        disabled={!enabled}
        onClick={() => {
          if (!project) return
          setPluginsMenuOpen(false)
          toggleQuickPanel(pluginId, label)
        }}
        title={label}
        aria-label={label}
        data-testid={`quick-plugin-${pluginId}`}
        aria-pressed={active}
        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors disabled:opacity-40 ${
          active
            ? 'bg-accent-soft font-medium text-accent'
            : 'text-fg-secondary hover:bg-hover hover:text-fg'
        }`}
      >
        <span className="shrink-0">{icon}</span>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {active && <Check size={13} className="shrink-0 text-accent" />}
      </button>
    )
  }

  const managedSteps = workflow.managedSteps
  const changeTransaction = workflow.changeTransaction
  const fixInProgress = workflow.verifRunData?.fixInProgress
  const verifIndicator = project?.currentPhase === 'VERIF' ? resolveVerifRunIndicator(workflow.verifRunData) : null
  const togglePill = (pill: 'managed' | 'change' | 'fix'): void => {
    setOpenPill((current) => (current === pill ? null : pill))
  }

  return (
    <header className="relative z-50 flex h-11 shrink-0 items-center gap-2 border-b border-line bg-surface px-3" data-testid="ambient-status-bar">
      {leftRailCollapsed && (
        <button
          type="button"
          onClick={toggleLeftRail}
          title={t('workbenchShell.rail.expand')}
          aria-label={t('workbenchShell.rail.expand')}
          className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg"
        >
          <PanelLeftOpen size={16} />
        </button>
      )}

      <div className="flex min-w-0 shrink-0 items-center gap-2">
        {project ? (
          <>
            <button
              type="button"
              onClick={() => openProject(project.id)}
              className="max-w-44 truncate text-sm font-semibold text-fg hover:text-accent"
              title={project.name}
            >
              {project.name}
            </button>
            {projectId && <PhaseSwitcherPopover c={{ ...workflow, project }} />}
            {project.currentPhase === 'VERIF' && (
              <div
                role="tablist"
                aria-label={t('workbenchShell.ambient.stageSwitchAria')}
                data-testid="verif-stage-switcher"
                className="inline-flex h-7 shrink-0 items-center rounded-full border border-line bg-canvas p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={stageView === 'verifrun'}
                  data-testid="stage-switch-verifrun"
                  onClick={() => openVerifRunStage(project.id)}
                  className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11px] transition-colors ${
                    stageView === 'verifrun'
                      ? 'bg-surface font-medium text-fg shadow-xs ring-1 ring-line'
                      : 'text-muted hover:text-fg'
                  }`}
                >
                  <FlaskConical size={12} className={stageView === 'verifrun' ? 'text-accent' : ''} />
                  <span>{t('workbenchShell.ambient.verifRun')}</span>
                  {verifIndicator && verifIndicator.tone !== 'idle' && (
                    <span
                      className={`size-1.5 shrink-0 rounded-full ${
                        verifIndicator.tone === 'breaker'
                          ? 'bg-danger-indicator'
                          : verifIndicator.tone === 'decision'
                            ? 'animate-pulse bg-warning-indicator'
                            : 'animate-pulse bg-success-indicator'
                      }`}
                    />
                  )}
                  {verifIndicator && verifIndicator.pendingDecisions > 0 && (
                    <span className="rounded-full bg-warning-soft px-1 text-[10px] font-semibold text-warning">
                      {verifIndicator.pendingDecisions}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={stageView === 'chat'}
                  data-testid="stage-switch-chat"
                  onClick={() => openChatStage(project.id)}
                  className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11px] transition-colors ${
                    stageView === 'chat'
                      ? 'bg-surface font-medium text-fg shadow-xs ring-1 ring-line'
                      : 'text-muted hover:text-fg'
                  }`}
                >
                  <MessageSquare size={12} className={stageView === 'chat' ? 'text-accent' : ''} />
                  <span>{t('workbenchShell.ambient.chat')}</span>
                  {streaming && stageView !== 'chat' && (
                    <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-accent" />
                  )}
                </button>
              </div>
            )}
          </>
        ) : mode === 'assistant' ? (
          <span className="text-sm font-semibold text-fg">{t('workbenchShell.rail.generalAssistant')}</span>
        ) : (
          <span className="text-xs font-medium text-muted">{t('workbenchShell.brandTagline')}</span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 overflow-x-auto px-1">
        {project && projectId && (
          <>
            {workflow.managedRunning && (
              <div className="relative shrink-0">
                <div className="flex items-center overflow-hidden rounded-full border border-accent-border bg-accent-soft text-[11px] text-accent">
                  <button type="button" onClick={() => togglePill('managed')} className="flex items-center gap-1.5 px-2.5 py-1 font-medium hover:bg-accent-soft/60">
                    <span className="size-1.5 animate-pulse rounded-full bg-accent" />
                    <Bot size={12} />
                    {t('workbenchShell.ambient.managedRunning')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void workflow.stopManagedRun()}
                    title={t('workspace.managedDialog.stop')}
                    aria-label={t('workspace.managedDialog.stop')}
                    className="border-l border-accent-border px-1.5 py-1 text-danger hover:bg-danger-soft"
                  >
                    <Square size={10} fill="currentColor" />
                  </button>
                </div>
              </div>
            )}

            {changeTransaction && (
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => togglePill('change')}
                  className="flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                >
                  <GitPullRequest size={12} />
                  {t('workbenchShell.ambient.changeTxActive')}
                </button>
              </div>
            )}

            {fixInProgress && (
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => togglePill('fix')}
                  className="flex items-center gap-1.5 rounded-full border border-danger-border bg-danger-soft px-2.5 py-1 text-[11px] font-medium text-danger"
                >
                  <Wrench size={11} className="animate-pulse" />
                  {t('workbenchShell.ambient.fixProtect')}
                </button>
              </div>
            )}

            <ExternalAgentWorkspaceBadge projectId={projectId} />
          </>
        )}
      </div>

      {project && projectId && openPill === 'managed' && workflow.managedRunning && (
        <>
          <div className="fixed inset-0 z-[70]" onClick={() => setOpenPill(null)} />
          <div className="absolute left-1/2 top-9 z-[80] w-80 -translate-x-1/2 rounded-2xl border border-line bg-surface p-3 shadow-xl">
            <div className="flex items-center justify-between text-xs font-medium text-fg">
              <span>{t('workbenchShell.ambient.managedRunning')}</span>
              <span className="font-mono text-[11px] text-accent">{project.currentPhase}</span>
            </div>
            <div className="mt-2 space-y-1">
              {managedSteps.map((step) => (
                <div key={step.phase} className="flex items-center justify-between rounded-lg bg-canvas px-2 py-1 text-[11px]" title={step.detail}>
                  <span className="font-medium text-fg">{phaseLabel(step.phase)}</span>
                  <span className="text-muted">{step.status}</span>
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-end gap-2">
              {workflow.managedReportPath && (
                <Button variant="ghost" size="sm" onClick={() => void workflow.openFile(workflow.managedReportPath)}>{t('workbenchShell.ambient.viewReport')}</Button>
              )}
              <Button variant="danger" size="sm" onClick={() => { setOpenPill(null); void workflow.stopManagedRun() }}>{t('workspace.managedDialog.stop')}</Button>
            </div>
          </div>
        </>
      )}

      {project && projectId && openPill === 'change' && changeTransaction && (
        <>
          <div className="fixed inset-0 z-[70]" onClick={() => setOpenPill(null)} />
          <div className="absolute left-1/2 top-9 z-[80] w-[720px] max-w-[90vw] -translate-x-1/2 overflow-x-auto rounded-2xl border border-line bg-surface p-2 shadow-xl">
            <ChangeTransactionBar
              transaction={changeTransaction}
              busy={workflow.changeActionBusy || workflow.agentStreaming || workflow.managedRunning}
              onRefreshImpact={() => void workflow.handleRefreshChangeImpact()}
              onRespondPhase={(phase) => void workflow.handleRespondChange(phase)}
              onVerifyStep={(phase) => void workflow.handleVerifyChangeStep(phase)}
              onRunTargetedRegression={() => void workflow.handleRunTargetedRegression()}
              onMarkNonFunctional={() => void workflow.handleMarkChangeNonFunctional()}
              onRollback={() => void workflow.handleRollbackChange()}
              onClose={() => void workflow.handleCloseChange()}
              onOpenFile={(path) => void workflow.openFile(path)}
            />
          </div>
        </>
      )}

      {project && projectId && openPill === 'fix' && fixInProgress && (
        <>
          <div className="fixed inset-0 z-[70]" onClick={() => setOpenPill(null)} />
          <div className="absolute left-1/2 top-9 z-[80] w-[680px] max-w-[90vw] -translate-x-1/2 rounded-2xl border border-line bg-surface p-2 shadow-xl">
            <FixWindowBanner fix={fixInProgress} />
          </div>
        </>
      )}

      <div className="flex shrink-0 items-center gap-1" role="toolbar" aria-label={t('workbenchShell.ambient.quickViews')}>
        {!isDsh && (
          <button
            type="button"
            disabled={petBusy}
            onClick={() => void togglePet()}
            title={petEnabled ? t('pet.toggle.hide') : t('pet.toggle.show')}
            aria-label={petEnabled ? t('pet.toggle.hide') : t('pet.toggle.show')}
            aria-pressed={petEnabled}
            data-testid="ambient-pet-toggle"
            className={`relative flex size-7 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-50 ${
              petEnabled
                ? 'border-accent-border bg-accent-soft text-accent'
                : 'border-line bg-canvas text-muted hover:border-accent hover:text-fg'
            }`}
          >
            <img
              src={petIconUrl}
              alt=""
              aria-hidden="true"
              className={`size-4 object-contain transition-opacity ${petEnabled ? 'opacity-100' : 'opacity-45 grayscale'}`}
            />
          </button>
        )}
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          title={t('stage4.palette.openTitle')}
          aria-label={t('stage4.palette.openTitle')}
          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-line bg-canvas px-2 text-[11px] font-medium text-muted transition-colors hover:border-accent hover:text-accent"
        >
          <Command size={13} />
          <span className="font-mono text-[10px]">{typeof navigator !== 'undefined' && navigator.platform.toLowerCase().includes('mac') ? '⌘K' : 'Ctrl+K'}</span>
        </button>
        {project && (
          <>
            {streaming && <span className="ml-0.5 size-1.5 shrink-0 animate-pulse rounded-full bg-accent" />}
            <button
              type="button"
              onClick={() => {
                setOpenPill(null)
                setPluginsMenuOpen((open) => !open)
              }}
              title={t('workbenchShell.ambient.pluginsMenu')}
              aria-label={t('workbenchShell.ambient.pluginsMenu')}
              aria-haspopup="menu"
              aria-expanded={pluginsMenuOpen}
              data-testid="ambient-plugins-menu-trigger"
              className={`relative flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                pluginsMenuOpen || hasActiveProjectPlugin
                  ? 'bg-accent-soft text-accent ring-1 ring-accent-border'
                  : 'text-muted hover:bg-hover hover:text-fg'
              }`}
            >
              <MoreHorizontal size={16} />
            </button>
          </>
        )}
      </div>

      {project && pluginsMenuOpen && (
        <>
          <div className="fixed inset-0 z-[70]" onClick={() => setPluginsMenuOpen(false)} />
          <div
            role="menu"
            data-testid="ambient-plugins-menu"
            className="absolute right-3 top-[calc(100%+6px)] z-[80] w-56 rounded-2xl border border-line bg-surface p-1.5 shadow-xl"
          >
            {quickPlugins.length > 0 ? (
              <div className="space-y-0.5">
                {quickPlugins.map((plugin) =>
                  quickMenuItem(
                    plugin.manifest.id,
                    resolvePluginTitle(plugin.manifest.titleKey, plugin.manifest.fallbackTitle),
                    <PluginIcon name={plugin.manifest.icon} size={14} />
                  )
                )}
              </div>
            ) : (
              <div className="px-2.5 py-2 text-xs text-muted">{t('workbenchShell.ambient.noEnabledPlugins')}</div>
            )}
            <div className="mt-1 border-t border-line pt-1">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setPluginsMenuOpen(false)
                  openPluginManager()
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-muted hover:bg-hover hover:text-fg"
              >
                <Plug size={13} className="shrink-0" />
                <span>{t('workbenchShell.ambient.managePlugins')}</span>
              </button>
            </div>
          </div>
        </>
      )}
    </header>
  )
}
