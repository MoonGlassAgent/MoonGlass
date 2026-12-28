import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bell, ChevronRight, GitBranchPlus, OctagonAlert, Scale, ShieldAlert, Sparkles } from 'lucide-react'
import type { ExternalAgentInterruptView } from '@shared/external-agent'
import type { ProjectSessionActivity } from '@shared/types'
import { useTranslation } from '../../i18n'
import { useAppStore } from '../../store/appStore'
import { dispatchNotificationTarget } from '../../store/notificationNavigation'
import { collectAttentionInboxItems, type AttentionInboxItem, type AttentionItemKind } from './attentionInboxUtils'
import { useWorkbenchShell } from './workbenchShellContext'

const KIND_ICON: Record<AttentionItemKind, typeof Bell> = {
  interrupt: Sparkles,
  decision: Scale,
  'loop-decision': Scale,
  'blocked-phase': OctagonAlert,
  'change-pending': GitBranchPlus
}

export function AttentionInboxPopover({ activity }: { activity: Record<string, ProjectSessionActivity> }): React.JSX.Element {
  const { t } = useTranslation()
  const { openProject } = useWorkbenchShell()
  const projects = useAppStore((state) => state.projects)
  const [interrupts, setInterrupts] = useState<ExternalAgentInterruptView[]>([])
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })

  useEffect(() => {
    let cancelled = false
    const load = async (): Promise<void> => {
      try {
        const api = window.moonglass.externalAgent
        const list = typeof api?.listInterrupts === 'function' ? await api.listInterrupts() : []
        if (!cancelled) setInterrupts(Array.isArray(list) ? list : [])
      } catch {
        if (!cancelled) setInterrupts([])
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), 5_000)
    const offState = typeof window.moonglass.externalAgent?.onStateChanged === 'function'
      ? window.moonglass.externalAgent.onStateChanged(() => void load())
      : () => {}
    return () => { cancelled = true; window.clearInterval(timer); offState() }
  }, [])

  const items = useMemo(
    () => collectAttentionInboxItems({ projects, activityByProject: activity, interrupts }),
    [projects, activity, interrupts]
  )

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  const kindLabels: Record<AttentionItemKind, string> = {
    interrupt: t('stage4.inbox.kinds.interrupt'),
    decision: t('stage4.inbox.kinds.decision'),
    'loop-decision': t('stage4.inbox.kinds.loopDecision'),
    'blocked-phase': t('stage4.inbox.kinds.blockedPhase'),
    'change-pending': t('stage4.inbox.kinds.changePending')
  }

  const toggleOpen = (): void => {
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      setPos({ top: rect.bottom + 6, left: rect.left })
    }
    setOpen((value) => !value)
  }

  const handleSelect = (item: AttentionInboxItem): void => {
    setOpen(false)
    const project = projects.find((entry) => entry.id === item.projectId)
    if (item.phase && project && item.phase !== project.currentPhase) {
      void window.moonglass.phase.enter(item.projectId, item.phase).catch(() => undefined)
    }
    openProject(item.projectId)
    dispatchNotificationTarget({
      projectId: item.projectId,
      tab: item.targetTab
    })
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleOpen}
        aria-expanded={open}
        aria-label={`${t('stage4.inbox.title')} (${items.length})`}
        className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
          items.length > 0
            ? 'bg-amber-50 font-medium text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100'
            : 'text-muted hover:bg-hover hover:text-fg'
        }`}
      >
        <Bell size={14} className={`shrink-0 ${items.length > 0 ? 'text-amber-600' : 'text-muted'}`} />
        <span className="min-w-0 flex-1 truncate">{t('stage4.inbox.title')}</span>
        {items.length > 0 ? (
          <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[10px] font-bold text-white ${items.some((item) => item.severity === 'high') ? 'bg-red-500' : 'bg-amber-500'}`}>
            {items.length > 99 ? '99+' : items.length}
          </span>
        ) : (
          <span className="text-[11px] text-faint">0</span>
        )}
      </button>

      {open && createPortal(
        <>
          <div className="fixed inset-0 z-[240]" onMouseDown={() => setOpen(false)} />
          <div
            role="dialog"
            aria-label={t('stage4.inbox.title')}
            style={{ top: pos.top, left: pos.left, width: 340 }}
            className="fixed z-[250] flex max-h-[65vh] flex-col rounded-2xl border border-line bg-surface shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-line px-3.5 py-2.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-fg">
                <Bell size={13} className="text-accent" />
                {t('stage4.inbox.title')}
              </span>
              <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted ring-1 ring-line">{items.length}</span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {items.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-muted">{t('stage4.inbox.empty')}</p>
              ) : (
                <ul className="space-y-1">
                  {items.map((item) => {
                    const Icon = KIND_ICON[item.kind]
                    return (
                      <li key={item.key}>
                        <button
                          type="button"
                          onClick={() => handleSelect(item)}
                          className="group flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-hover"
                        >
                          <span className={`mt-0.5 shrink-0 rounded-md p-1 ${item.severity === 'high' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'}`}>
                            <Icon size={13} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 text-[10px] font-medium text-muted">
                              <span className={`rounded px-1.5 py-0.5 ${item.severity === 'high' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>{kindLabels[item.kind]}</span>
                              <span className="truncate">{item.projectName}</span>
                              {item.count !== undefined && item.count > 1 && <span className="shrink-0 font-mono">×{item.count}</span>}
                            </span>
                            <span className="mt-1 line-clamp-2 block text-xs font-medium leading-4 text-fg">{item.title}</span>
                            {item.detail && <span className="mt-0.5 line-clamp-1 block text-[11px] text-muted">{item.detail}</span>}
                          </span>
                          <ChevronRight size={14} className="mt-1 shrink-0 text-faint group-hover:text-accent" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        </>,
        document.body
      )}
    </>
  )
}
