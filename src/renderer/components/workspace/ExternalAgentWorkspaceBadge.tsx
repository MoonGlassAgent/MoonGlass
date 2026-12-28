/**
 * 项目工作区顶栏「外部 Agent 协作徽标 + 抽屉面板」：
 * - 仅在当前项目存在已授权外部 Agent 或未决中断时显示
 * - 点击打开右侧抽屉，支持查看已授权 Agent、由本地工程师抢先结案中断、以及收发双向消息
 */

import { useCallback, useEffect, useState } from 'react'
import { MessageSquare, Radio, Send, ShieldAlert, X } from 'lucide-react'
import type {
  ExternalAgentInterruptView,
  ExternalAgentMessageView,
  ExternalAgentPeerView
} from '@shared/external-agent'
import { useTranslation } from '../../i18n'

type DrawerTab = 'interrupts' | 'messages' | 'peers'

export function ExternalAgentWorkspaceBadge({ projectId }: { projectId: string }): React.JSX.Element | null {
  const { t } = useTranslation()
  const [peers, setPeers] = useState<ExternalAgentPeerView[]>([])
  const [interrupts, setInterrupts] = useState<ExternalAgentInterruptView[]>([])
  const [messages, setMessages] = useState<ExternalAgentMessageView[]>([])
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<DrawerTab>('interrupts')
  const [comments, setComments] = useState<Record<string, string>>({})
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({})
  const [msgTitle, setMsgTitle] = useState('')
  const [msgBody, setMsgBody] = useState('')
  const [busy, setBusy] = useState(false)

  const reload = useCallback(async (): Promise<void> => {
    try {
      const [state, ints, msgs] = await Promise.all([
        window.moonglass.externalAgent.getState(),
        window.moonglass.externalAgent.listInterrupts(projectId),
        window.moonglass.externalAgent.listMessages(projectId, 50)
      ])
      const bound = state.peers.filter((p) =>
        p.status !== 'revoked' && (p.grant?.projectIds.includes(projectId) ?? false)
      )
      setPeers(bound)
      setInterrupts(ints)
      setMessages(msgs)
    } catch {
      // ignore on unsupported hosts
    }
  }, [projectId])

  useEffect(() => {
    void reload()
    const offState = window.moonglass.externalAgent.onStateChanged(() => void reload())
    const offMsg = window.moonglass.externalAgent.onMessageReceived((msg) => {
      if (msg.projectId === projectId) void reload()
    })
    return () => {
      offState()
      offMsg()
    }
  }, [projectId, reload])

  const pendingInterrupts = interrupts.filter((i) => i.status === 'pending' || i.status === 'claimed' || i.status === 'escalated-to-human')
  if (peers.length === 0 && pendingInterrupts.length === 0) return null

  const handleResolve = async (item: ExternalAgentInterruptView): Promise<void> => {
    setBusy(true)
    try {
      await window.moonglass.externalAgent.resolveInterrupt(item.id, {
        selectedOptionId: selectedOptions[item.id] ?? item.options[0]?.id,
        comment: comments[item.id] ?? ''
      })
      await reload()
    } finally {
      setBusy(false)
    }
  }

  const handleSend = async (): Promise<void> => {
    if (!msgBody.trim() || busy) return
    setBusy(true)
    try {
      await window.moonglass.externalAgent.sendMessage(projectId, {
        title: msgTitle.trim() || 'MoonGlass Message',
        body: msgBody.trim()
      })
      setMsgTitle('')
      setMsgBody('')
      await reload()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTab(pendingInterrupts.length > 0 ? 'interrupts' : 'messages')
          setOpen(true)
        }}
        className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-control border px-2.5 text-xs font-medium transition-colors ${
          pendingInterrupts.length > 0
            ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
            : 'border-accent-border bg-accent-soft text-accent hover:border-accent'
        }`}
      >
        <Radio size={13} />
        <span>
          {pendingInterrupts.length > 0
            ? t('externalAgent.workspace.badgePending', { count: peers.length, interrupts: pendingInterrupts.length })
            : t('externalAgent.workspace.badge', { count: peers.length })}
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[220] flex justify-end bg-black/40"
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false) }}
        >
          <aside className="flex h-full w-full max-w-xl flex-col border-l border-line bg-surface shadow-2xl">
            <header className="flex items-start justify-between gap-2 border-b border-line px-4 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-fg">{t('externalAgent.workspace.drawerTitle')}</h2>
                <p className="mt-0.5 text-xs text-muted">{t('externalAgent.workspace.drawerSubtitle')}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded p-1 text-muted hover:bg-surface-muted">
                <X size={16} />
              </button>
            </header>

            <div className="flex gap-1.5 border-b border-line px-4 py-2 text-xs">
              {([
                ['interrupts', t('externalAgent.workspace.interruptsTab', { count: pendingInterrupts.length })],
                ['messages', t('externalAgent.workspace.messagesTab', { count: messages.length })],
                ['peers', t('externalAgent.workspace.peersTab', { count: peers.length })]
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`rounded-md px-2.5 py-1 font-medium ${tab === id ? 'bg-accent text-white' : 'bg-surface-muted text-fg-secondary'}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 text-xs">
              {tab === 'interrupts' && (
                interrupts.length === 0 ? (
                  <p className="py-8 text-center text-muted">{t('externalAgent.workspace.interruptsEmpty')}</p>
                ) : (
                  <div className="space-y-3">
                    {interrupts.map((item) => {
                      const isOpen = item.status === 'pending' || item.status === 'claimed' || item.status === 'escalated-to-human'
                      return (
                        <div key={item.id} className={`rounded-lg border p-3 ${isOpen ? 'border-amber-300 bg-amber-50/40' : 'border-line bg-surface-muted/30'}`}>
                          <div className="flex items-center justify-between gap-2">
                            <strong className="flex items-center gap-1.5 text-fg">
                              {isOpen && <ShieldAlert size={13} className="text-amber-600" />}
                              <span>{item.title}</span>
                            </strong>
                            <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">{item.status}</span>
                          </div>
                          <p className="mt-1.5 leading-5 text-fg-secondary">{item.humanSummary}</p>
                          {isOpen ? (
                            <div className="mt-2.5 space-y-2">
                              {item.options.length > 0 && (
                                <select
                                  value={selectedOptions[item.id] ?? item.options[0]!.id}
                                  onChange={(e) => setSelectedOptions((prev) => ({ ...prev, [item.id]: e.target.value }))}
                                  className="w-full rounded border border-line bg-surface px-2 py-1.5 text-xs"
                                >
                                  {item.options.map((opt) => (
                                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                                  ))}
                                </select>
                              )}
                              <input
                                value={comments[item.id] ?? ''}
                                onChange={(e) => setComments((prev) => ({ ...prev, [item.id]: e.target.value }))}
                                placeholder={t('externalAgent.workspace.resolveCommentPlaceholder')}
                                className="w-full rounded border border-line bg-surface px-2.5 py-1.5 text-xs"
                              />
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleResolve(item)}
                                className="rounded bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                              >
                                {t('externalAgent.workspace.resolveAction')}
                              </button>
                            </div>
                          ) : (
                            item.resolvedBy && (
                              <p className="mt-2 text-[11px] text-emerald-700">
                                {t('externalAgent.workspace.resolvedBy', { actor: item.resolvedBy })}
                              </p>
                            )
                          )}
                        </div>
                      )
                    })}
                  </div>
                )
              )}

              {tab === 'messages' && (
                <div className="space-y-3">
                  <div className="space-y-2 rounded-lg border border-line bg-surface-muted/30 p-3">
                    <input
                      value={msgTitle}
                      onChange={(e) => setMsgTitle(e.target.value)}
                      placeholder={t('externalAgent.workspace.sendTitlePlaceholder')}
                      className="w-full rounded border border-line bg-surface px-2.5 py-1.5 text-xs"
                    />
                    <textarea
                      rows={3}
                      value={msgBody}
                      onChange={(e) => setMsgBody(e.target.value)}
                      placeholder={t('externalAgent.workspace.sendBodyPlaceholder')}
                      className="w-full rounded border border-line bg-surface px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy || !msgBody.trim()}
                      onClick={() => void handleSend()}
                      className="inline-flex items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
                    >
                      <Send size={12} />
                      {t('externalAgent.workspace.sendButton')}
                    </button>
                  </div>

                  {messages.length === 0 ? (
                    <p className="py-6 text-center text-muted">{t('externalAgent.workspace.messagesEmpty')}</p>
                  ) : (
                    <ul className="space-y-2">
                      {messages.map((m) => (
                        <li key={m.id} className="rounded-lg border border-line bg-surface-muted/25 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 font-semibold text-fg">
                              <MessageSquare size={12} className={m.direction === 'in' ? 'text-blue-600' : 'text-emerald-600'} />
                              <span>{m.title}</span>
                            </span>
                            <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                              {t(m.direction === 'in' ? 'externalAgent.workspace.directionIn' : 'externalAgent.workspace.directionOut')} · {m.peerName}
                            </span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap leading-5 text-fg-secondary">{m.body}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {tab === 'peers' && (
                <div className="space-y-2">
                  {peers.map((peer) => (
                    <div key={peer.id} className="rounded-lg border border-line bg-surface-muted/25 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-fg">{peer.name}</strong>
                        <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                          {t(`externalAgent.status.${peer.status}`)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {(peer.grant?.scopes ?? []).map((s) => (
                          <span key={s} className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg-secondary">{s}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
