import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Radio, RefreshCw } from 'lucide-react'
import { formatEntityUri } from '@shared/plugin-contract'
import { askAiWithContext } from '../askAi'
import type { BoardModel, BoardTask, BoardTaskKind, BoardTaskNavigation } from '@shared/ipc-contract'
import { useTranslation } from '../../i18n'
import { PanelRefreshGate, usePluginPanelActive } from '../../components/shell/PluginPanelActiveContext'
import { useVerificationChanged } from '../../hooks/useVerificationChanged'
import { dispatchNotificationTarget } from '../../store/notificationNavigation'
import { Button } from '../../components/ui'
import { BoardOverviewBar, type BoardStatusFilter } from '../../components/board/BoardOverviewBar'
import { BoardPhaseColumn } from '../../components/board/BoardPhaseColumn'
import { formatTime } from '../../components/board/board-utils'
import type { PluginHostBridge } from '../hostBridge'
import type { PluginPanelProps } from '../types'
import { BUILTIN_PLUGIN_IDS } from './ids'

export interface FlowBoardPanelProps {
  projectId: string
  embedded?: boolean
  maximized?: boolean
  isNarrow?: boolean
  host?: PluginHostBridge
  params?: Record<string, unknown>
}

export function FlowBoardPlugin({ projectId, maximized, isNarrow, host, params }: PluginPanelProps): React.JSX.Element {
  const { t } = useTranslation()
  if (!projectId) return <div className="p-4 text-xs text-muted">{t('workbenchShell.shell.projectNotFound')}</div>
  return <FlowBoardPanel projectId={projectId} embedded maximized={maximized} isNarrow={isNarrow} host={host} params={params} />
}

export function FlowBoardPanel({
  projectId,
  maximized = false,
  isNarrow = false,
  host,
  params
}: FlowBoardPanelProps): React.JSX.Element {
  const { t, locale } = useTranslation()
  const [model, setModel] = useState<BoardModel | null>(null)
  const [projectName, setProjectName] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [statusFilter, setStatusFilter] = useState<BoardStatusFilter>('all')
  const [kindFilter, setKindFilter] = useState<'all' | BoardTaskKind>('all')
  const [highlightedTaskId, setHighlightedTaskId] = useState<string | null>(null)
  const highlightTimerRef = useRef<number | null>(null)
  const locatedParamRef = useRef('')
  const debounceTimerRef = useRef<number | null>(null)
  const loadingRef = useRef(false)
  const isPanelActive = usePluginPanelActive()
  const gateRef = useRef<PanelRefreshGate | null>(null)
  if (!gateRef.current) gateRef.current = new PanelRefreshGate(isPanelActive)
  const gate = gateRef.current

  const load = useCallback(async (silent = false): Promise<void> => {
    if (loadingRef.current) return
    loadingRef.current = true
    if (silent) setRefreshing(true)
    else setLoading(true)
    if (!silent) setError('')
    try {
      const [board, projectResult] = await Promise.all([
        window.moonglass.board.getBoardModel(projectId),
        window.moonglass.project.get(projectId).then((item) => ({ ok: true as const, item }), () => ({ ok: false as const, item: null }))
      ])
      gate.clearStale()
      setModel(board)
      setProjectName(projectResult.ok ? (projectResult.item?.name ?? '') : '')
    } catch (reason) {
      if (!silent) setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      loadingRef.current = false
      setLoading(false)
      setRefreshing(false)
    }
  }, [projectId, gate])

  useEffect(() => { void load(false) }, [load, locale])

  const scheduleSilentReload = useCallback(() => {
    if (!autoRefresh) return
    if (!gate.onRefreshEvent()) return
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null
      if (!gate.isActive()) {
        gate.markStale()
        return
      }
      void load(true)
    }, 600)
  }, [autoRefresh, load, gate])

  // 隐藏保活期间取消待发静默重拉；恢复激活时立即补拉一次最新看板数据
  useEffect(() => {
    if (isPanelActive) {
      if (gate.setActive(true)) void load(true)
      return
    }
    gate.setActive(false)
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
  }, [isPanelActive, gate, load])

  useEffect(() => () => {
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current)
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current)
  }, [])

  useVerificationChanged(projectId, scheduleSilentReload)
  useEffect(() => {
    if (!autoRefresh) return
    const offManaged = window.moonglass.managedRun.onEvent((payload) => {
      if (payload.snapshot.projectId === projectId) scheduleSilentReload()
    })
    const offProject = window.moonglass.project.onChanged((payload) => {
      if (payload.projectId === projectId) scheduleSilentReload()
    })
    const offAgent = window.moonglass.agent.onEvent((payload) => {
      if (payload.projectId !== projectId) return
      const type = payload.event.type
      if (type === 'agent-start' || type === 'agent-settled' || type === 'session-changed' || type === 'status' || type === 'error') {
        scheduleSilentReload()
      }
    })
    return () => {
      offManaged()
      offProject()
      offAgent()
    }
  }, [autoRefresh, projectId, scheduleSilentReload])

  const totalTasks = useMemo(
    () => model?.phases.reduce((count, phase) => count + phase.tasks.length, 0) ?? 0,
    [model]
  )

  const availableKinds = useMemo(() => {
    const kinds = new Set<BoardTaskKind>()
    for (const phase of model?.phases ?? []) {
      for (const task of phase.tasks) kinds.add(task.kind)
    }
    return [...kinds]
  }, [model])

  const filteredPhases = useMemo(() => {
    if (!model) return []
    return model.phases.map((phase) => ({
      phaseSummary: phase,
      tasks: phase.tasks.filter((task) => {
        if (statusFilter !== 'all' && task.status !== statusFilter) return false
        if (kindFilter !== 'all' && task.kind !== kindFilter) return false
        return true
      })
    }))
  }, [model, statusFilter, kindFilter])

  const filteredTaskCount = useMemo(
    () => filteredPhases.reduce((count, item) => count + item.tasks.length, 0),
    [filteredPhases]
  )

  const hasAnyPhaseState = useMemo(
    () => Boolean(model?.phases.some((phase) => phase.status !== 'locked' || phase.gateTotal > 0 || phase.metrics.length > 0)),
    [model]
  )

  const handleNavigateWorkspace = useCallback((nav: BoardTaskNavigation): void => {
    dispatchNotificationTarget({
      projectId,
      tab: nav.tab ?? 'chat',
      sessionName: nav.sessionName
    })
    if (maximized && host) host.toggleMaximize()
  }, [host, maximized, projectId])

  const handleOpenEvidence = useCallback((relPath: string): void => {
    const normalizedPath = relPath.replaceAll('\\', '/').replace(/\/+$/, '')
    if (host && normalizedPath) {
      const opened = host.openEntityUri({ kind: 'file', path: normalizedPath })
      if (!opened) {
        host.openPluginPanel({
          pluginId: BUILTIN_PLUGIN_IDS.files,
          projectId,
          params: { path: normalizedPath }
        })
      }
    } else if (normalizedPath) {
      sessionStorage.setItem('moonglass-pending-project-file', JSON.stringify({ projectId, path: normalizedPath }))
    }
  }, [host, projectId])

  const handleLocateTask = useCallback((targetTaskId: string): void => {
    const isVisibleNow = filteredPhases.some((entry) => entry.tasks.some((task) => task.id === targetTaskId))
    if (!isVisibleNow) {
      setStatusFilter('all')
      setKindFilter('all')
    }
    setHighlightedTaskId(targetTaskId)
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current)
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedTaskId(null)
      highlightTimerRef.current = null
    }, 2400)
    window.setTimeout(() => {
      document.getElementById(`board-task-${targetTaskId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'center'
      })
    }, 60)
  }, [filteredPhases])

  useEffect(() => {
    const taskId = typeof params?.taskId === 'string' ? params.taskId : undefined
    if (!taskId || !model) return
    const revealNonce = typeof params?.revealNonce === 'number' ? params.revealNonce : 0
    const signature = `${taskId}:${revealNonce}`
    if (locatedParamRef.current === signature) return
    locatedParamRef.current = signature
    handleLocateTask(taskId)
  }, [params?.taskId, params?.revealNonce, model, handleLocateTask])

  const handleAskAiTask = useCallback((task: BoardTask): void => {
    askAiWithContext(host, {
      kind: 'board-task',
      label: task.title,
      entityUri: formatEntityUri({ kind: 'board-task', path: task.id }),
      snippet: task.summary || task.attempts.at(-1)?.note,
      metadata: { taskId: task.id, status: task.status }
    })
  }, [host])

  const isFiltered = statusFilter !== 'all' || kindFilter !== 'all'

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas text-fg">
      <header className={`flex shrink-0 flex-wrap items-center border-b border-line bg-surface ${isNarrow ? 'gap-2 px-2.5 py-2' : 'gap-3 px-5 py-3'}`}>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold sm:text-base">{projectName || t('board.title')}</h1>
          {!isNarrow && <p className="truncate text-xs text-muted">{t('board.subtitle')}</p>}
        </div>
        {model?.updatedAt && !isNarrow && (
          <span className="text-[11px] text-muted">{t('board.updatedAt', { time: formatTime(model.updatedAt, t('board.noTime')) })}</span>
        )}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <Button
            variant={autoRefresh ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setAutoRefresh((value) => !value)}
            icon={<Radio size={13} className={autoRefresh ? 'text-success' : 'text-muted'} />}
          >
            {autoRefresh ? t('board.autoRefreshOn') : t('board.autoRefreshOff')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={loading || refreshing}
            onClick={() => void load(false)}
            icon={<RefreshCw size={14} className={loading || refreshing ? 'animate-spin' : ''} />}
          >
            {t('board.refresh')}
          </Button>
        </div>
      </header>

      {!loading && !error && model && (
        <div className="overflow-x-auto">
          <BoardOverviewBar
            overview={model.overview}
            totalTasks={totalTasks}
            availableKinds={availableKinds}
            statusFilter={statusFilter}
            kindFilter={kindFilter}
            onStatusFilterChange={setStatusFilter}
            onKindFilterChange={setKindFilter}
            onPreviewEvidence={handleOpenEvidence}
          />
        </div>
      )}

      <main className={`min-h-0 flex-1 overflow-auto ${isNarrow ? 'p-2' : 'p-4'}`}>
        {loading && <div role="status" className="p-8 text-center text-sm text-muted">{t('board.loading')}</div>}
        {!loading && error && (
          <div role="alert" className="mx-auto max-w-xl rounded-lg border border-danger-border bg-danger-soft p-5 text-center">
            <p className="text-sm text-danger">{t('board.loadFailed')}：{error}</p>
            <Button className="mt-3" variant="secondary" size="sm" onClick={() => void load(false)}>{t('board.retry')}</Button>
          </div>
        )}
        {!loading && !error && totalTasks === 0 && !hasAnyPhaseState && (
          <div className="p-8 text-center text-sm text-muted">{t('board.emptyAll')}</div>
        )}
        {!loading && !error && model && (totalTasks > 0 || hasAnyPhaseState) && (
          <>
            {isFiltered && filteredTaskCount === 0 && (
              <div className="mb-3 flex flex-wrap items-center justify-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-xs text-muted">
                <span>{t('board.emptyFiltered')}</span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setStatusFilter('all')
                    setKindFilter('all')
                  }}
                >
                  {t('board.clearFilters')}
                </Button>
              </div>
            )}
            <div className="flex min-w-max items-start gap-3">
              {filteredPhases.map(({ phaseSummary, tasks }) => (
                <BoardPhaseColumn
                  key={phaseSummary.phase}
                  phaseSummary={phaseSummary}
                  tasks={tasks}
                  highlightedTaskId={highlightedTaskId}
                  onNavigateWorkspace={handleNavigateWorkspace}
                  onPreviewEvidence={handleOpenEvidence}
                  onLocateTask={handleLocateTask}
                  onAskAi={handleAskAiTask}
                />
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
