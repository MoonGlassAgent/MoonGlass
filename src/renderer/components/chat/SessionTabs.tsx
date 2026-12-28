import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useChatStore } from '../../store/chatStore'
import { useTranslation, t } from '../../i18n'
import { BatchSessionPeek } from './BatchSessionPeek.tsx'
import { useConfirmDialog } from '../ui'

export interface SessionInfo {
  name: string
  file: string
  label: string
  messageCount: number
  modelLabel: string
  selectedModel: { providerId: string; modelId: string } | null
  isActive: boolean
  /** 会话进程仍在后台运行（如 VERIF 批次会话） */
  isRunning: boolean
  /** 未答复的待确认决策数（>0 时标签显示待人标记） */
  pendingDecisions?: number
}

/** 编排托管的只读会话名标记：VERIF 批次（phase-verif--batch-N）与 RTL 修复会话（phase-verif--fix-RC-*，M3 §4） */
function isBatchSession(name: string): boolean {
  return name.includes('--batch-') || name.includes('--fix-') || name.includes('--sub-')
}

export function SessionTabs({ projectId, onActivate }: { projectId: string; onActivate?: () => void }): React.JSX.Element {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const sessionInfo = useChatStore((state) => state.sessionInfo)
  const startTask = useChatStore((state) => state.startTask)
  const switchSession = useChatStore((state) => state.switchSession)
  const closeSession = useChatStore((state) => state.closeSession)
  const [sessions, setSessions] = useState<SessionInfo[]>([])
  const [showDialog, setShowDialog] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  /** 正在只读查看的批次会话（不切换活动会话） */
  const [peekSession, setPeekSession] = useState<SessionInfo | null>(null)

  const refresh = useCallback(async () => {
    try {
      setSessions(await window.moonglass.agent.listSessions(projectId))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    }
  }, [projectId])

  useEffect(() => {
    if (sessionInfo?.projectId === projectId && sessionInfo.providersReady) void refresh()
  }, [projectId, refresh, sessionInfo])

  // 待人决策徽标需要近实时：主进程扫描有 mtime 缓存，4s 轻量轮询即可
  // （不依赖 sessionInfo 变化——决策请求到达时 sessionInfo 未必变）
  useEffect(() => {
    if (sessionInfo?.projectId !== projectId || !sessionInfo.providersReady) return
    const timer = window.setInterval(() => void refresh(), 4_000)
    return () => window.clearInterval(timer)
  }, [projectId, refresh, sessionInfo?.projectId, sessionInfo?.providersReady])

  const select = async (sessionName: string): Promise<void> => {
    onActivate?.()
    if (busy || sessions.find((session) => session.name === sessionName)?.isActive) return
    setBusy(true)
    setError('')
    try {
      await switchSession(sessionName, projectId)
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const create = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await startTask(name.trim() || undefined, projectId)
      await refresh()
      onActivate?.()
      setShowDialog(false)
      setName('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const close = async (session: SessionInfo): Promise<void> => {
    if (busy || session.name === 'main') return
    if (!await confirm(t('chat.tabs.confirmClose', { label: session.label }))) return
    setBusy(true)
    setError('')
    try {
      await closeSession(session.name, projectId)
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {sessions.map((session) => (
        <span
          key={session.name}
          title={`${t('chat.tabs.sessionTitle', { label: session.label, count: session.messageCount })}${session.modelLabel ? t('chat.tabs.sessionTitleModel', { model: session.modelLabel }) : t('chat.tabs.sessionTitleNoModel')}${(session.pendingDecisions ?? 0) > 0 ? `\n${t('chat.tabs.pendingDecisions', { count: session.pendingDecisions ?? 0 })}` : ''}`}
          className={`flex max-w-44 shrink-0 items-center rounded-full border text-[11px] ${
            (session.pendingDecisions ?? 0) > 0
              ? 'border-orange-300 bg-orange-50 font-medium text-orange-700'
              : session.isActive
                ? 'border-sky-300 bg-sky-50 font-medium text-sky-700'
                : 'border-transparent text-zinc-500 hover:border-zinc-200 hover:bg-white hover:text-zinc-700'
          }`}
        >
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              // 批次会话（phase-verif--batch-N）由编排托管：不切换、不 attach，只读查看
              if (isBatchSession(session.name)) setPeekSession(session)
              else void select(session.name)
            }}
            title={isBatchSession(session.name) ? t('chat.tabs.peekBatch') : undefined}
            className="min-w-0 truncate px-2.5 py-0.5 disabled:opacity-50"
          >
            {/* 待人标记（橙色脉冲点+计数，最优先）/ 会话身份指示点（当前会话，进行中脉冲） */}
            {(session.pendingDecisions ?? 0) > 0 ? (
              <span className="mr-1 inline-flex items-center gap-0.5 align-middle">
                <span className="inline-block size-1.5 animate-pulse rounded-full bg-orange-500" />
                <span className="text-[10px] font-semibold">{session.pendingDecisions}</span>
              </span>
            ) : session.isActive && <span className={`mr-1 inline-block size-1.5 rounded-full align-middle ${session.isRunning ? 'animate-pulse bg-sky-500' : 'bg-sky-400'}`} />}
            {session.name === 'main' ? t('chat.mainSession') : session.label.replace(/\s*\([^)]*\)$/, '')}
            {isBatchSession(session.name) && (
              <span className={`ml-1 text-[10px] font-normal ${session.isRunning ? 'text-amber-600' : 'opacity-60'}`}>
                {session.isRunning ? t('chat.tabs.runningBadge') : t('chat.tabs.viewBadge')}
              </span>
            )}
            <span className="ml-1 max-w-24 truncate text-[10px] font-normal opacity-60">
              {session.modelLabel || t('chat.tabs.noModel')}
            </span>
          </button>
          {session.name !== 'main' && (!isBatchSession(session.name) || !session.isRunning) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void close(session)}
              aria-label={t('chat.tabs.closeAria', { label: session.label })}
              title={t('chat.tabs.closeTitle')}
              className="mr-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-red-100 hover:text-red-600 disabled:opacity-50"
            >
              ×
            </button>
          )}
        </span>
      ))}
      <button
        type="button"
        onClick={() => {
          setError('')
          setShowDialog(true)
        }}
        title={t('chat.tabs.newTaskTitle')}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm text-zinc-500 hover:bg-white hover:text-sky-700"
      >
        +
      </button>
      {error && !showDialog && <span className="shrink-0 text-xs text-red-600">{error}</span>}

      {showDialog && createPortal((
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/30 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setShowDialog(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="parallel-session-title"
            className="w-full max-w-sm rounded-md border border-zinc-300 bg-white p-4 shadow-xl"
          >
            <h2 id="parallel-session-title" className="text-sm font-semibold text-zinc-900">{t('chat.tabs.newTask')}</h2>
            <p className="mt-1 text-xs text-zinc-500">{t('chat.tabs.newTaskDesc')}</p>
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void create()
                if (event.key === 'Escape' && !busy) setShowDialog(false)
              }}
              placeholder={t('chat.tabs.newTaskPlaceholder')}
              className="mt-3 w-full rounded border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200"
            />
            {error && <p className="mt-2 whitespace-pre-wrap text-xs text-red-600">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowDialog(false)}
                className="rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 disabled:opacity-50"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void create()}
                className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {busy ? t('chat.tabs.creating') : t('common.create')}
              </button>
            </div>
          </div>
        </div>
      ), document.body)}

      {peekSession && (
        <BatchSessionPeek
          projectId={projectId}
          session={peekSession}
          onClose={() => {
            setPeekSession(null)
            void refresh()
          }}
        />
      )}
    </>
  )
}

/**
 * 会话只读查看面板（VERIF 批次与活动看板共用）：
 * 打开时经 getSessionMessages 解析会话 JSONL；会话仍在后台运行时
 * 每 5 秒轮询刷新并标注"运行中（只读）"。只读——不提供输入框。
 */