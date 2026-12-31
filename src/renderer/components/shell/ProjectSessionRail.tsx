import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  BookOpen, Boxes, ChevronDown, ChevronRight, Cpu, Factory, FlaskConical, FolderInput, FolderKanban, Info, Layers,
  MessageSquareCode, Palette, PanelLeftClose, Plug, Plus, ScrollText, Settings, Trash2, X
} from 'lucide-react'
import { APP_INFO } from '@shared/app-info'
import type { ChipProject, ProjectSessionActivity, Phase } from '@shared/types'
import logoUrl from '../../assets/logo.png'
import { phaseLabel, setLocale, useTranslation } from '../../i18n'
import { useAppStore } from '../../store/appStore'
import { useChatStore } from '../../store/chatStore'
import { useManagedStore } from '../../store/managedStore'
import { usePiChatStore } from '../../store/piChatStore'
import { usePetStore } from '../../store/petStore'
import { useWorkbenchLayoutStore } from '../../store/workbenchLayoutStore'
import { toast } from '../../store/toastStore'
import { Modal, useConfirmDialog } from '../ui'
import { ThemePicker } from '../ThemePicker'
import { BatchSessionPeek } from '../chat/BatchSessionPeek'
import type { SessionInfo } from '../chat/SessionTabs'
import { pluginRegistry } from '../../plugins/registry'
import { isPluginEnabled, usePluginConfigStore } from '../../store/pluginConfigStore'
import { GLOBAL_ASSET_PLUGIN_IDS } from '../../plugins/builtin/ids'
import { AttentionInboxPopover } from './AttentionInboxPopover'
import { useWorkbenchShell } from './workbenchShellContext'
import {
  LAST_PROJECT_STORAGE_KEY,
  type ProjectIndicatorTone,
  type RailSessionSummary,
  partitionProjectSessions,
  pendingActionCount,
  resolveProjectIndicatorTone,
  sameRailSessionList,
  sameSessionActivityMap,
  resolveVerifRunIndicator
} from './shell-utils'

const TONE_DOT_CLASS: Record<ProjectIndicatorTone, string> = {
  running: 'bg-emerald-500',
  decision: 'bg-amber-500',
  error: 'bg-red-500',
  idle: 'bg-zinc-300 dark:bg-zinc-600'
}

interface SessionListState {
  key: string
  items: RailSessionSummary[]
}

export function ProjectSessionRail(): React.JSX.Element {
  const { t, locale } = useTranslation()
  const navigate = useNavigate()
  const confirm = useConfirmDialog()
  const { workflow, activeProjectId, mode, isDsh, hostBridge, stageView, openVerifRunStage, openChatStage, openProject, openAssistant, openWelcome, openCreateProject, openPluginManager } = useWorkbenchShell()
  const projects = useAppStore((state) => state.projects)
  const refreshProjects = useAppStore((state) => state.refreshProjects)
  const managedByProject = useManagedStore((state) => state.byProject)
  const sessionInfo = useChatStore((state) => state.sessionInfo)
  const ensureChat = useChatStore((state) => state.ensure)
  const switchSession = useChatStore((state) => state.switchSession)
  const startTask = useChatStore((state) => state.startTask)
  const closeSession = useChatStore((state) => state.closeSession)
  const piChatRunning = usePiChatStore((state) => state.sessions.some((session) => session.isRunning))
  const petEnabled = usePetStore((state) => state.enabled)
  const petBusy = usePetStore((state) => state.busy)
  const togglePet = usePetStore((state) => state.toggle)

  const leftRailWidth = useWorkbenchLayoutStore((state) => state.leftRailWidth)
  const setLeftRailCollapsed = useWorkbenchLayoutStore((state) => state.setLeftRailCollapsed)
  const switchScope = useWorkbenchLayoutStore((state) => state.switchScope)

  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(activeProjectId)
  const [activity, setActivity] = useState<Record<string, ProjectSessionActivity>>({})
  const [sessionState, setSessionState] = useState<SessionListState>({ key: '', items: [] })
  const [batchOpen, setBatchOpen] = useState(false)
  const [busySession, setBusySession] = useState(false)
  const [peekSession, setPeekSession] = useState<SessionInfo | null>(null)
  const [newSessionProject, setNewSessionProject] = useState<{ id: string; name: string } | null>(null)
  const [newSessionTitle, setNewSessionTitle] = useState('')
  const [newSessionError, setNewSessionError] = useState('')
  const [creatingSession, setCreatingSession] = useState(false)
  const [bottomMenu, setBottomMenu] = useState<'assets' | 'theme' | 'about' | null>(null)
  const [licenseStateText, setLicenseStateText] = useState<string>('—')
  const pluginConfig = usePluginConfigStore((state) => state.config)

  useEffect(() => {
    setExpandedProjectId(activeProjectId)
  }, [activeProjectId])

  useEffect(() => {
    void refreshProjects().catch(() => undefined)
    return window.moonglass.project.onChanged(() => { void refreshProjects().catch(() => undefined) })
  }, [refreshProjects])

  useEffect(() => {
    let cancelled = false
    const load = async (): Promise<void> => {
      const next = await window.moonglass.agent.getSessionActivity().catch(() => null)
      if (!cancelled && next) setActivity((previous) => sameSessionActivityMap(previous, next) ? previous : next)
    }
    void load()
    const timer = window.setInterval(() => void load(), 3_000)
    return () => { cancelled = true; window.clearInterval(timer) }
  }, [])

  const expandedProject = projects.find((project) => project.id === expandedProjectId) ?? null
  const expandedPhase: Phase | null = expandedProject?.currentPhase ?? null
  const sessionListKey = expandedProject && expandedPhase ? `${expandedProject.id}:${expandedPhase}` : ''

  const refreshSessions = useCallback(async (): Promise<void> => {
    if (!expandedProject || !expandedPhase) return
    try {
      const list = (await window.moonglass.agent.listSessions(expandedProject.id)) as RailSessionSummary[]
      const partitioned = partitionProjectSessions(list, expandedPhase)
      const key = `${expandedProject.id}:${expandedPhase}`
      const items = [...partitioned.user, ...partitioned.system]
      setSessionState((previous) => previous.key === key && sameRailSessionList(previous.items, items) ? previous : { key, items })
    } catch {
      // 保留已有列表，避免轮询失败闪烁
    }
  }, [expandedProject, expandedPhase])

  useEffect(() => {
    void refreshSessions()
    if (!expandedProject) return
    const timer = window.setInterval(() => void refreshSessions(), 4_000)
    return () => window.clearInterval(timer)
  }, [expandedProject, refreshSessions, sessionInfo?.sessionName, sessionInfo?.phase])

  const partitionedSessions = useMemo(() => {
    if (!expandedPhase || sessionState.key !== sessionListKey) return { user: [], system: [] }
    return partitionProjectSessions(sessionState.items, expandedPhase)
  }, [expandedPhase, sessionListKey, sessionState])

  const openProjectFromRail = (projectId: string, phase: Phase): void => {
    switchScope(projectId, phase)
    setExpandedProjectId(projectId)
    openProject(projectId)
  }

  const handleDeleteProject = async (project: ChipProject): Promise<void> => {
    if (!await confirm(t('projects.deleteConfirm', { name: project.name }))) return
    try {
      await window.moonglass.project.delete(project.id)
      if (localStorage.getItem(LAST_PROJECT_STORAGE_KEY) === project.id) {
        localStorage.removeItem(LAST_PROJECT_STORAGE_KEY)
      }
      if (expandedProjectId === project.id) setExpandedProjectId(null)
      await refreshProjects()
      if (activeProjectId === project.id) {
        useWorkbenchLayoutStore.getState().closeCanvas()
        const remaining = useAppStore.getState().projects.filter((item) => item.id !== project.id)
        if (remaining[0]) openProjectFromRail(remaining[0].id, remaining[0].currentPhase)
        else openWelcome()
      }
      toast.success(t('workbenchShell.rail.projectDeleted', { name: project.name }))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    }
  }

  const handleSelectSession = async (session: RailSessionSummary, projectId: string, _phase: Phase): Promise<void> => {
    if (busySession) return
    setBusySession(true)
    openChatStage(projectId)
    // 会话列表刷新后台并行执行，不阻塞目标会话展示，失败也不回滚已切换会话
    void refreshSessions().catch(() => undefined)
    try {
      if (sessionInfo?.projectId !== projectId) {
        if (session.isActive) {
          await ensureChat(projectId)
        } else {
          // 跨项目非活跃会话需先确保目标项目有前台会话进程，再切到指定会话（内部单飞历史加载）
          await ensureChat(projectId)
          await switchSession(session.name, projectId)
        }
      } else if (!session.isActive) {
        await switchSession(session.name, projectId)
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    } finally {
      setBusySession(false)
    }
  }

  const handleCloseSession = async (session: RailSessionSummary, projectId: string): Promise<void> => {
    if (busySession || session.name === 'main') return
    if (!await confirm(t('chat.tabs.confirmClose', { label: session.label }))) return
    setBusySession(true)
    try {
      if (sessionInfo?.projectId !== projectId) await ensureChat(projectId)
      await closeSession(session.name, projectId)
      await refreshSessions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    } finally {
      setBusySession(false)
    }
  }

  const handleCreateSession = async (): Promise<void> => {
    if (!newSessionProject || creatingSession) return
    setCreatingSession(true)
    setNewSessionError('')
    try {
      if (sessionInfo?.projectId !== newSessionProject.id) await ensureChat(newSessionProject.id)
      await startTask(newSessionTitle.trim() || undefined, newSessionProject.id)
      openChatStage(newSessionProject.id)
      setNewSessionProject(null)
      setNewSessionTitle('')
      await refreshSessions()
    } catch (error) {
      setNewSessionError(error instanceof Error ? error.message : String(error))
    } finally {
      setCreatingSession(false)
    }
  }

  const toggleBottomMenu = (menu: 'assets' | 'theme' | 'about'): void => {
    setBottomMenu((current) => (current === menu ? null : menu))
    if (menu === 'about') {
      const api = window.moonglass.license
      if (api) void api.getStatus().then((status) => setLicenseStateText(status.state)).catch(() => undefined)
    }
  }

  const goTo = (to: string): void => {
    setBottomMenu(null)
    void navigate({ to })
  }

  return (
    <aside
      className="relative flex h-full shrink-0 flex-col border-r border-line bg-surface text-fg"
      style={{ width: leftRailWidth }}
      data-testid="project-session-rail"
    >
      <div className="flex h-12 shrink-0 items-center gap-2 px-3">
        <button type="button" onClick={openWelcome} className="flex min-w-0 flex-1 items-center gap-2 text-left" title="MoonGlass">
          <img src={logoUrl} alt="MoonGlass" className="size-6 shrink-0 rounded-md" />
          <span className="truncate text-sm font-semibold tracking-tight text-fg">MoonGlass</span>
        </button>
        <button
          type="button"
          onClick={() => setLeftRailCollapsed(true)}
          title={t('workbenchShell.rail.collapse')}
          aria-label={t('workbenchShell.rail.collapse')}
          className="flex size-7 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg"
        >
          <PanelLeftClose size={16} />
        </button>
      </div>

      <div className="shrink-0 space-y-1 px-2.5 pb-2">
        <AttentionInboxPopover activity={activity} />
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openCreateProject('create')}
            className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas px-2 text-xs font-medium text-fg transition-colors hover:border-accent hover:text-accent"
          >
            <Plus size={14} />
            {t('workbenchShell.rail.newProject')}
          </button>
          <button
            type="button"
            onClick={() => openCreateProject('import')}
            title={t('workbenchShell.rail.importProject')}
            aria-label={t('workbenchShell.rail.importProject')}
            className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas text-muted hover:border-accent hover:text-accent"
          >
            <FolderInput size={14} />
          </button>
        </div>
        {!isDsh && (
          <button
            type="button"
            onClick={openAssistant}
            title={t('workbenchShell.rail.assistantHint')}
            className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
              mode === 'assistant' ? 'bg-accent-soft font-medium text-accent' : 'text-fg-secondary hover:bg-hover hover:text-fg'
            }`}
          >
            <MessageSquareCode size={15} className="shrink-0" />
            <span className="min-w-0 flex-1 truncate">{t('workbenchShell.rail.generalAssistant')}</span>
            {piChatRunning && <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-emerald-500" aria-label={t('workbenchShell.rail.statusRunning')} />}
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
        <div className="flex items-center justify-between px-2 pb-1.5 pt-2 text-[11px] font-medium text-muted">
          <span>{t('workbenchShell.rail.projectsTitle')}</span>
          <span>{projects.length}</span>
        </div>
        {projects.length === 0 && (
          <p className="px-2 py-4 text-center text-xs text-faint">{t('workbenchShell.rail.noProjects')}</p>
        )}
        <div className="space-y-0.5">
          {projects.map((project) => {
            const expanded = expandedProjectId === project.id
            const tone = resolveProjectIndicatorTone(project, activity[project.id], managedByProject[project.id])
            const pendingCount = pendingActionCount(activity[project.id])
            const selected = activeProjectId === project.id && mode === 'project'
            const toneTitle = tone === 'running'
              ? t('workbenchShell.rail.statusRunning')
              : tone === 'decision'
                ? t('workbenchShell.rail.statusDecision')
                : tone === 'error'
                  ? t('workbenchShell.rail.statusError')
                  : t('workbenchShell.rail.statusIdle')
            return (
              <div key={project.id}>
                <div
                  className={`group flex items-center gap-1 rounded-xl px-1.5 py-1 transition-colors ${
                    selected ? 'bg-accent-soft text-accent' : 'text-fg-secondary hover:bg-hover'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedProjectId(expanded ? null : project.id)}
                    title={expanded ? t('workbenchShell.rail.collapseProject') : t('workbenchShell.rail.expandProject')}
                    aria-label={expanded ? t('workbenchShell.rail.collapseProject') : t('workbenchShell.rail.expandProject')}
                    className="flex size-5 shrink-0 items-center justify-center rounded text-muted hover:text-fg"
                  >
                    {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => openProjectFromRail(project.id, project.currentPhase)}
                    title={`${project.name} · ${phaseLabel(project.currentPhase)}`}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  >
                    <span
                      title={toneTitle}
                      className={`size-1.5 shrink-0 rounded-full ${TONE_DOT_CLASS[tone]} ${tone === 'running' ? 'animate-pulse' : ''}`}
                    />
                    <span className="min-w-0 flex-1 truncate text-xs font-medium">{project.name}</span>
                    {pendingCount > 0 && (
                      <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 text-[10px] font-semibold text-amber-600" title={t('workbenchShell.rail.pendingCount', { count: pendingCount })}>
                        {pendingCount}
                      </span>
                    )}
                    <span className="shrink-0 rounded bg-surface px-1 py-0.5 font-mono text-[9px] text-muted ring-1 ring-line">{project.currentPhase}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation()
                      void handleDeleteProject(project)
                    }}
                    data-testid={`delete-project-${project.id}`}
                    title={t('projects.deleteTitle')}
                    aria-label={t('workbenchShell.rail.deleteProject', { name: project.name })}
                    className="hidden size-5 shrink-0 items-center justify-center rounded text-faint hover:bg-red-50 hover:text-danger group-hover:flex"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>

                {expanded && (
                  <div className="mb-1.5 ml-3 mt-0.5 border-l border-line pl-2">
                    <div className="mb-1 flex items-center justify-between gap-1 pl-1 pr-1">
                      <span className="text-[10px] text-muted" title={t('workbenchShell.rail.currentPhase', { phase: phaseLabel(project.currentPhase) })}>
                        {phaseLabel(project.currentPhase)}
                      </span>
                      <button
                        type="button"
                        onClick={() => { setNewSessionTitle(''); setNewSessionError(''); setNewSessionProject({ id: project.id, name: project.name }) }}
                        className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] text-muted hover:bg-hover hover:text-accent"
                        title={t('chat.tabs.newTaskTitle')}
                      >
                        <Plus size={11} />
                        {t('workbenchShell.rail.newSession')}
                      </button>
                    </div>

                    {project.currentPhase === 'VERIF' && (() => {
                      const isCurrentVerifProject = activeProjectId === project.id && workflow.project?.id === project.id
                      const indicator = isCurrentVerifProject
                        ? resolveVerifRunIndicator(workflow.verifRunData)
                        : {
                            tone: (activity[project.id]?.pendingActions?.loopDecisions ?? 0) > 0 ? ('decision' as const) : ('idle' as const),
                            pendingDecisions: activity[project.id]?.pendingActions?.loopDecisions ?? 0
                          }
                      const verifSelected = activeProjectId === project.id && mode === 'project' && stageView === 'verifrun'
                      return (
                        <button
                          type="button"
                          data-testid={`rail-verif-run-${project.id}`}
                          aria-current={verifSelected ? 'page' : undefined}
                          title={t('workbenchShell.rail.verifRunTitle')}
                          onClick={() => openVerifRunStage(project.id)}
                          className={`mb-1 flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                            verifSelected
                              ? 'bg-accent-soft font-medium text-accent'
                              : 'text-fg-secondary hover:bg-hover hover:text-fg'
                          }`}
                        >
                          <FlaskConical size={13} className="shrink-0" />
                          <span className="min-w-0 flex-1 truncate">{t('workbenchShell.ambient.verifRun')}</span>
                          {indicator.tone !== 'idle' && (
                            <span
                              className={`size-1.5 shrink-0 rounded-full ${
                                indicator.tone === 'breaker'
                                  ? 'bg-danger-indicator'
                                  : indicator.tone === 'decision'
                                    ? 'animate-pulse bg-warning-indicator'
                                    : 'animate-pulse bg-success-indicator'
                              }`}
                            />
                          )}
                          {indicator.pendingDecisions > 0 && (
                            <span className="shrink-0 rounded-full bg-warning-soft px-1.5 text-[10px] font-semibold text-warning">
                              {indicator.pendingDecisions}
                            </span>
                          )}
                        </button>
                      )
                    })()}

                    {partitionedSessions.user.length === 0 && partitionedSessions.system.length === 0 && (
                      <p className="px-2 py-2 text-[11px] text-faint">{t('workbenchShell.rail.sessionEmpty')}</p>
                    )}

                    <div className="space-y-0.5">
                      {partitionedSessions.user.map((session) => {
                        const label = session.name === 'main' ? t('chat.mainSession') : session.label.replace(/\s*\([^)]*\)\s*$/, '')
                        const sessionSelected =
                          session.isActive &&
                          activeProjectId === project.id &&
                          mode === 'project' &&
                          (project.currentPhase !== 'VERIF' || stageView === 'chat')
                        return (
                          <div
                            key={session.name}
                            className={`group flex items-center rounded-lg pr-1 text-xs ${
                              sessionSelected
                                ? 'bg-accent-soft font-medium text-accent'
                                : 'text-fg-secondary hover:bg-hover'
                            }`}
                          >
                            <button
                              type="button"
                              disabled={busySession}
                              onClick={() => void handleSelectSession(session, project.id, project.currentPhase)}
                              title={session.modelLabel || label}
                              className="flex min-w-0 flex-1 items-center gap-1.5 px-2 py-1.5 text-left disabled:opacity-50"
                            >
                              {(session.pendingDecisions ?? 0) > 0 ? (
                                <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-amber-500" />
                              ) : (
                                <span className={`size-1.5 shrink-0 rounded-full ${session.isRunning ? 'animate-pulse bg-sky-500' : sessionSelected ? 'bg-accent' : 'bg-transparent'}`} />
                              )}
                              <span className="min-w-0 flex-1 truncate">{label}</span>
                              {(session.pendingDecisions ?? 0) > 0 && (
                                <span className="shrink-0 text-[10px] font-semibold text-amber-600">{session.pendingDecisions}</span>
                              )}
                            </button>
                            {session.name !== 'main' && (
                              <button
                                type="button"
                                disabled={busySession}
                                onClick={() => void handleCloseSession(session, project.id)}
                                aria-label={t('workbenchShell.rail.closeSession', { label })}
                                title={t('chat.tabs.closeTitle')}
                                className="hidden size-4 shrink-0 items-center justify-center rounded text-faint hover:text-danger group-hover:flex"
                              >
                                <X size={11} />
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>

                    {partitionedSessions.system.length > 0 && (
                      <div className="mt-1">
                        <button
                          type="button"
                          onClick={() => setBatchOpen((open) => !open)}
                          className="flex w-full items-center gap-1 rounded-lg px-1.5 py-1 text-left text-[11px] text-muted hover:bg-hover hover:text-fg"
                        >
                          {batchOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                          <Layers size={11} className="shrink-0" />
                          <span className="truncate">{t('workbenchShell.rail.autoBatches', { count: partitionedSessions.system.length })}</span>
                        </button>
                        {batchOpen && (
                          <div className="ml-2 space-y-0.5 border-l border-line pl-1.5">
                            {partitionedSessions.system.map((session) => (
                              <div key={session.name} className="group flex items-center rounded-lg text-[11px] text-muted hover:bg-hover">
                                <button
                                  type="button"
                                  onClick={() => setPeekSession(session)}
                                  title={t('chat.tabs.peekBatch')}
                                  className="flex min-w-0 flex-1 items-center gap-1 px-2 py-1 text-left"
                                >
                                  <span className={`size-1.5 shrink-0 rounded-full ${session.isRunning ? 'animate-pulse bg-sky-500' : 'bg-zinc-300'}`} />
                                  <span className="min-w-0 flex-1 truncate">{session.label.replace(/\s*\([^)]*\)\s*$/, '')}</span>
                                  {session.isRunning && <span className="shrink-0 text-[9px] text-sky-600">{t('workbenchShell.rail.runningBadge')}</span>}
                                </button>
                                {!session.isRunning && (
                                  <button
                                    type="button"
                                    onClick={() => void handleCloseSession(session, project.id)}
                                    aria-label={t('workbenchShell.rail.closeSession', { label: session.label })}
                                    className="mr-1 hidden size-4 items-center justify-center rounded hover:text-danger group-hover:flex"
                                  >
                                    <X size={10} />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="relative shrink-0 border-t border-line bg-surface p-2">
        <div className="grid grid-cols-5 gap-1">
          {([
            ['plugins', Plug, t('workbenchShell.rail.plugins')],
            ['assets', FolderKanban, t('workbenchShell.rail.assets')],
            ['theme', Palette, t('workbenchShell.rail.themeLanguage')],
            ['about', Info, t('workbenchShell.rail.aboutLicense')]
          ] as const).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (id === 'plugins') {
                  setBottomMenu(null)
                  openPluginManager()
                } else {
                  toggleBottomMenu(id)
                }
              }}
              title={label}
              aria-label={label}
              className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] ${bottomMenu === id ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-hover hover:text-fg'}`}
            >
              <Icon size={15} />
              <span className="max-w-full truncate">{label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => goTo('/settings')}
            title={t('workbenchShell.rail.settings')}
            aria-label={t('workbenchShell.rail.settings')}
            className="flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] text-muted hover:bg-hover hover:text-fg"
          >
            <Settings size={15} />
            <span className="max-w-full truncate">{t('workbenchShell.rail.settings')}</span>
          </button>
        </div>

        {bottomMenu && (
          <>
            <div className="fixed inset-0 z-40 cursor-default" onClick={() => setBottomMenu(null)} />
            <div className="absolute bottom-full left-2 right-2 z-50 mb-2 rounded-2xl border border-line bg-surface p-3 shadow-xl">
              {bottomMenu === 'assets' && (
                <div className="space-y-1">
                  {([
                    [GLOBAL_ASSET_PLUGIN_IDS[0], Boxes, t('workbenchShell.rail.assetIp')],
                    [GLOBAL_ASSET_PLUGIN_IDS[1], Factory, t('workbenchShell.rail.assetProcess')],
                    [GLOBAL_ASSET_PLUGIN_IDS[2], BookOpen, t('workbenchShell.rail.assetKnowledge')],
                    [GLOBAL_ASSET_PLUGIN_IDS[3], ScrollText, t('workbenchShell.rail.assetScripts')]
                  ] as const).map(([pluginId, Icon, label]) => {
                    const manifest = pluginRegistry.get(pluginId)?.manifest
                    const enabled = manifest ? isPluginEnabled(manifest, pluginConfig) : false
                    return (
                      <button
                        key={pluginId}
                        type="button"
                        disabled={!enabled}
                        onClick={() => {
                          setBottomMenu(null)
                          hostBridge.openPluginPanel({ pluginId, projectId: null, maximized: true })
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-fg-secondary hover:bg-hover hover:text-fg disabled:opacity-40"
                      >
                        <Icon size={14} className="text-muted" />
                        {label}
                      </button>
                    )
                  })}
                </div>
              )}
              {bottomMenu === 'theme' && (
                <div>
                  <div className="mb-2 text-xs font-semibold text-fg">{t('workbenchShell.rail.themeLanguage')}</div>
                  <ThemePicker compact />
                  <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-2">
                    <button
                      type="button"
                      onClick={() => setLocale('zh-CN')}
                      className={`flex-1 rounded-lg px-2 py-1 text-xs ${locale === 'zh-CN' ? 'bg-accent-soft font-medium text-accent' : 'text-muted hover:bg-hover'}`}
                    >
                      {t('workbenchShell.rail.languageZh')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocale('en')}
                      className={`flex-1 rounded-lg px-2 py-1 text-xs ${locale === 'en' ? 'bg-accent-soft font-medium text-accent' : 'text-muted hover:bg-hover'}`}
                    >
                      {t('workbenchShell.rail.languageEn')}
                    </button>
                  </div>
                  {!isDsh && (
                    <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2.5">
                      <span className="text-xs text-fg-secondary">{t('pet.toggle.label')}</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={petEnabled}
                        disabled={petBusy}
                        onClick={() => void togglePet()}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                          petEnabled
                            ? 'bg-accent-soft text-accent ring-1 ring-accent-border'
                            : 'bg-canvas text-muted ring-1 ring-line hover:text-fg'
                        }`}
                      >
                        {petEnabled ? t('pet.toggle.on') : t('pet.toggle.off')}
                      </button>
                    </div>
                  )}
                </div>
              )}
              {bottomMenu === 'about' && (
                <div className="text-xs text-fg-secondary">
                  <div className="flex items-center gap-2 font-semibold text-fg">
                    <Cpu size={14} className="text-accent" />
                    MoonGlass
                  </div>
                  <p className="mt-1 text-[11px] text-muted">{t('workbenchShell.brandTagline')}</p>
                  <div className="mt-2 space-y-1 rounded-xl bg-canvas p-2 text-[11px]">
                    <div>{t('workbenchShell.rail.versionLabel', { version: APP_INFO.version })}</div>
                    <div>{t('workbenchShell.rail.licenseStatus')}: <span className="font-mono">{licenseStateText}</span></div>
                  </div>
                  <button
                    type="button"
                    onClick={() => goTo('/information')}
                    className="mt-2 w-full rounded-lg border border-line px-2 py-1.5 text-xs text-accent hover:bg-accent-soft"
                  >
                    {t('workbenchShell.rail.openInformation')}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

            <Modal
        open={Boolean(newSessionProject)}
        onClose={() => setNewSessionProject(null)}
        title={t('chat.tabs.newTask')}
        description={newSessionProject?.name}
        size="sm"
        footer={(
          <>
            <button type="button" onClick={() => setNewSessionProject(null)} className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:bg-hover">
              {t('common.cancel')}
            </button>
            <button
              type="button"
              disabled={creatingSession}
              onClick={() => void handleCreateSession()}
              className="rounded-lg bg-accent-solid px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
            >
              {creatingSession ? t('chat.tabs.creating') : t('common.create')}
            </button>
          </>
        )}
      >
        <p className="mb-2 text-xs text-muted">{t('chat.tabs.newTaskDesc')}</p>
        <input
          autoFocus
          value={newSessionTitle}
          onChange={(event) => setNewSessionTitle(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') void handleCreateSession() }}
          placeholder={t('chat.tabs.newTaskPlaceholder')}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg outline-none focus:border-accent"
        />
        {newSessionError && <p className="mt-2 text-xs text-danger">{newSessionError}</p>}
      </Modal>

      {peekSession && expandedProject && (
        <BatchSessionPeek projectId={expandedProject.id} session={peekSession} onClose={() => { setPeekSession(null); void refreshSessions() }} />
      )}
    </aside>
  )
}
