/**
 * 设置页「外部 Agent 双向互联」管理面板：
 * - 展示 A2A Agent Card / Handshake / SSE / WebSocket 协议端点（支持一键复制）
 * - 全局写入熔断开关（Kill Switch）
 * - 已授权外部 Agent 列表（状态 / 在线 / Webhook 健康 / 项目与权限在线编辑 / 暂停恢复 / 立即吊销）
 * - Phase 3 多 Agent 按项目 + 阶段路由规则配置
 * - 外部互联审计流水
 */

import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, Pause, Play, Plus, Radio, ShieldAlert, Trash2, Webhook } from 'lucide-react'
import {
  EXTERNAL_AGENT_SCOPES,
  type ExternalAgentAuditLogView,
  type ExternalAgentOverviewState,
  type ExternalAgentPeerView,
  type ExternalAgentRoutingRule,
  type ExternalAgentScope
} from '@shared/external-agent'
import type { IntegrationServerInfo } from '@shared/integration'
import { PHASE_ORDER, type ChipProject, type Phase } from '@shared/types'
import { useTranslation } from '../../i18n'
import { useConfirmDialog } from '../ui'

export function ExternalAgentSection({ info }: { info: IntegrationServerInfo | null }): React.JSX.Element {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const [state, setState] = useState<ExternalAgentOverviewState | null>(null)
  const [projects, setProjects] = useState<ChipProject[]>([])
  const [audits, setAudits] = useState<ExternalAgentAuditLogView[]>([])
  const [copied, setCopied] = useState('')
  const [editingPeerId, setEditingPeerId] = useState<string | null>(null)
  const [editProjects, setEditProjects] = useState<string[]>([])
  const [editScopes, setEditScopes] = useState<ExternalAgentScope[]>([])
  const [routeProject, setRouteProject] = useState('')
  const [routePhase, setRoutePhase] = useState<Phase | 'ALL'>('ALL')
  const [routeKind, setRouteKind] = useState<ExternalAgentRoutingRule['eventKind']>('all')
  const [routePeer, setRoutePeer] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const reload = useCallback(async (): Promise<void> => {
    try {
      const [nextState, nextProjects, nextAudits] = await Promise.all([
        window.moonglass.externalAgent.getState(),
        window.moonglass.project.list(),
        window.moonglass.externalAgent.listAuditLogs({ limit: 40 })
      ])
      setState(nextState)
      setProjects(nextProjects)
      setAudits(nextAudits)
      setRouteProject((prev) => prev || nextProjects[0]?.id || '')
      const activePeers = nextState.peers.filter((p) => p.status === 'active')
      setRoutePeer((prev) => prev || activePeers[0]?.id || '')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    }
  }, [])

  useEffect(() => {
    void reload()
    return window.moonglass.externalAgent.onStateChanged(() => {
      void reload()
    })
  }, [reload])

  const copy = async (key: string, value: string): Promise<void> => {
    await navigator.clipboard.writeText(value)
    setCopied(key)
    window.setTimeout(() => setCopied(''), 1500)
  }

  const startEditGrant = (peer: ExternalAgentPeerView): void => {
    setEditingPeerId(peer.id)
    setEditProjects(peer.grant?.projectIds ?? [])
    setEditScopes(peer.grant?.scopes ?? ['project:read'])
  }

  const saveEditGrant = async (peerId: string): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      await window.moonglass.externalAgent.updateGrant(peerId, {
        projectIds: editProjects,
        scopes: editScopes
      })
      setEditingPeerId(null)
      await reload()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const handleRevoke = async (peer: ExternalAgentPeerView): Promise<void> => {
    if (!await confirm(t('externalAgent.settings.revokeConfirm', { name: peer.name }))) return
    setBusy(true)
    try {
      await window.moonglass.externalAgent.revokePeer(peer.id)
      await reload()
    } finally {
      setBusy(false)
    }
  }

  const handleAddRule = async (): Promise<void> => {
    if (!routeProject || !routePeer || busy) return
    setBusy(true)
    setError('')
    try {
      await window.moonglass.externalAgent.upsertRoutingRule({
        projectId: routeProject,
        phase: routePhase,
        eventKind: routeKind,
        peerId: routePeer,
        enabled: true
      })
      await reload()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const endpoints = info
    ? [
        { key: 'agentCard', label: t('externalAgent.settings.agentCardUrl'), value: info.agentCardUrl },
        { key: 'handshake', label: t('externalAgent.settings.handshakeUrl'), value: info.handshakeUrl },
        { key: 'sse', label: t('externalAgent.settings.eventsSseUrl'), value: info.eventsSseUrl },
        { key: 'ws', label: t('externalAgent.settings.eventsWsUrl'), value: info.eventsWsUrl }
      ].filter((e): e is { key: string; label: string; value: string } => Boolean(e.value))
    : []

  const projectNameById = new Map(projects.map((p) => [p.id, p.name]))
  const peerNameById = new Map((state?.peers ?? []).map((p) => [p.id, p.name]))
  const activePeers = (state?.peers ?? []).filter((p) => p.status === 'active')

  return (
    <section className="surface-panel mb-8 rounded-lg border border-line bg-surface p-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
            <Radio size={16} className="text-accent" />
            <span>{t('externalAgent.settings.title')}</span>
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted">{t('externalAgent.settings.description')}</p>
        </div>

        {state && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void window.moonglass.externalAgent.setGlobalPaused(!state.globalPaused).then(reload)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
              state.globalPaused
                ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
                : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            {state.globalPaused ? <Play size={13} /> : <Pause size={13} />}
            {t(state.globalPaused ? 'externalAgent.settings.toggleGlobalResume' : 'externalAgent.settings.toggleGlobalPause')}
          </button>
        )}
      </div>

      {error && <p className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">{error}</p>}

      {state && (state.pendingPairings.length > 0 || state.pendingElevations.length > 0) && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 font-medium text-amber-800">
          <ShieldAlert size={14} className="shrink-0" />
          <span>
            {t('externalAgent.settings.pendingBanner', {
              pairings: state.pendingPairings.length,
              elevations: state.pendingElevations.length
            })}
          </span>
        </div>
      )}

      {/* 协议端点展示 */}
      {endpoints.length > 0 && (
        <div className="mt-4 space-y-2 rounded-lg border border-line bg-surface-muted/30 p-3">
          <h3 className="font-semibold text-fg-secondary">{t('externalAgent.settings.endpointsTitle')}</h3>
          <div className="grid gap-2 md:grid-cols-2">
            {endpoints.map((ep) => (
              <div key={ep.key}>
                <div className="mb-1 text-[11px] text-muted">{ep.label}</div>
                <div className="flex items-center gap-1.5">
                  <code className="min-w-0 flex-1 truncate rounded bg-surface px-2 py-1.5 font-mono text-[11px] text-fg-secondary" title={ep.value}>
                    {ep.value}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copy(ep.key, ep.value)}
                    className="shrink-0 rounded border border-line bg-surface p-1.5 text-muted hover:text-fg"
                  >
                    {copied === ep.key ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 已授权外部 Agent 列表 */}
      <div className="mt-5">
        <h3 className="mb-2 text-xs font-semibold text-fg">
          {t('externalAgent.settings.peersTitle', { count: state?.peers.length ?? 0 })}
        </h3>
        {!state || state.peers.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line py-5 text-center text-muted">
            {t('externalAgent.settings.peersEmpty')}
          </p>
        ) : (
          <div className="space-y-2.5">
            {state.peers.map((peer) => {
              const isEditing = editingPeerId === peer.id
              return (
                <div key={peer.id} className="rounded-lg border border-line bg-surface-muted/25 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <strong className="text-sm text-fg">{peer.name}</strong>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          peer.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : peer.status === 'paused'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-zinc-200 text-zinc-700'
                        }`}>
                          {t(`externalAgent.status.${peer.status}`)}
                        </span>
                        {peer.status === 'active' && (
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            peer.online ? 'bg-blue-100 text-blue-700' : 'bg-surface-muted text-muted'
                          }`}>
                            {t(peer.online ? 'externalAgent.status.online' : 'externalAgent.status.offline')}
                          </span>
                        )}
                        <span className="font-mono text-[10px] text-muted">{peer.remoteIp}</span>
                      </div>

                      <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-muted">
                        <span>{t('externalAgent.settings.boundProjects', { count: peer.grant?.projectIds.length ?? 0 })}</span>
                        {(peer.grant?.projectIds ?? []).map((pid) => (
                          <span key={pid} className="rounded bg-surface px-1.5 py-0.5 text-fg-secondary">
                            {projectNameById.get(pid) ?? pid}
                          </span>
                        ))}
                      </div>

                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {(peer.grant?.scopes ?? []).map((scope) => (
                          <span
                            key={scope}
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                              scope === 'project:signoff'
                                ? 'bg-red-100 font-semibold text-red-700'
                                : 'bg-surface text-fg-secondary'
                            }`}
                          >
                            {scope}
                          </span>
                        ))}
                      </div>

                      {peer.webhookUrl && (
                        <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                          <Webhook size={12} className={peer.webhookFailureCount > 0 ? 'text-red-600' : 'text-emerald-600'} />
                          <span className="truncate font-mono text-muted">{peer.webhookUrl}</span>
                          <span className={peer.webhookFailureCount > 0 ? 'text-red-700' : 'text-emerald-700'}>
                            {peer.webhookFailureCount > 0
                              ? t('externalAgent.settings.webhookError', { count: peer.webhookFailureCount, error: peer.lastWebhookError ?? '' })
                              : t('externalAgent.settings.webhookHealthy')}
                          </span>
                        </div>
                      )}
                    </div>

                    {peer.status !== 'revoked' && (
                      <div className="flex shrink-0 flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => (isEditing ? setEditingPeerId(null) : startEditGrant(peer))}
                          className="rounded border border-line bg-surface px-2.5 py-1 text-[11px] text-fg-secondary hover:border-accent"
                        >
                          {t(isEditing ? 'externalAgent.settings.cancelEdit' : 'externalAgent.settings.editGrant')}
                        </button>
                        {peer.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => void window.moonglass.externalAgent.pausePeer(peer.id).then(reload)}
                            className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] text-amber-800 hover:bg-amber-100"
                          >
                            {t('externalAgent.settings.pause')}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void window.moonglass.externalAgent.resumePeer(peer.id).then(reload)}
                            className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] text-emerald-800 hover:bg-emerald-100"
                          >
                            {t('externalAgent.settings.resume')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleRevoke(peer)}
                          className="rounded border border-red-300 bg-red-50 px-2.5 py-1 text-[11px] text-red-700 hover:bg-red-100"
                        >
                          {t('externalAgent.settings.revoke')}
                        </button>
                      </div>
                    )}
                  </div>

                  {isEditing && (
                    <div className="mt-3 space-y-2.5 border-t border-line pt-3">
                      <div className="flex flex-wrap gap-1.5">
                        {projects.map((p) => {
                          const checked = editProjects.includes(p.id)
                          return (
                            <label key={p.id} className="inline-flex cursor-pointer items-center gap-1 rounded border border-line bg-surface px-2 py-1">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => setEditProjects((prev) => checked ? prev.filter((x) => x !== p.id) : [...prev, p.id])}
                              />
                              <span>{p.name}</span>
                            </label>
                          )
                        })}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {EXTERNAL_AGENT_SCOPES.map((scope) => {
                          const checked = editScopes.includes(scope)
                          return (
                            <label key={scope} className="inline-flex cursor-pointer items-center gap-1 rounded border border-line bg-surface px-2 py-1 font-mono text-[11px]">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => setEditScopes((prev) => checked ? prev.filter((x) => x !== scope) : [...prev, scope])}
                              />
                              <span>{scope}</span>
                            </label>
                          )
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void saveEditGrant(peer.id)}
                        className="rounded bg-accent px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90"
                      >
                        {t('externalAgent.settings.saveGrant')}
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Phase 3 多 Agent 阶段路由规则 */}
      <div className="mt-5 rounded-lg border border-line bg-surface-muted/25 p-3">
        <h3 className="font-semibold text-fg">
          {t('externalAgent.settings.routingTitle', { count: state?.routingRules.length ?? 0 })}
        </h3>
        <p className="mt-0.5 text-[11px] text-muted">{t('externalAgent.settings.routingDesc')}</p>

        {activePeers.length > 0 && projects.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <select value={routeProject} onChange={(e) => setRouteProject(e.target.value)} className="rounded border border-line bg-surface px-2 py-1 text-xs">
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select value={routePhase} onChange={(e) => setRoutePhase(e.target.value as Phase | 'ALL')} className="rounded border border-line bg-surface px-2 py-1 text-xs">
              <option value="ALL">{t('externalAgent.settings.routingAllPhases')}</option>
              {PHASE_ORDER.map((ph) => <option key={ph} value={ph}>{ph}</option>)}
            </select>
            <select value={routeKind} onChange={(e) => setRouteKind(e.target.value as ExternalAgentRoutingRule['eventKind'])} className="rounded border border-line bg-surface px-2 py-1 text-xs">
              {(['all', 'interrupt', 'message', 'task'] as const).map((k) => (
                <option key={k} value={k}>{t(`externalAgent.settings.routingKinds.${k}`)}</option>
              ))}
            </select>
            <select value={routePeer} onChange={(e) => setRoutePeer(e.target.value)} className="rounded border border-line bg-surface px-2 py-1 text-xs">
              {activePeers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAddRule()}
              className="inline-flex items-center gap-1 rounded bg-accent px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
            >
              <Plus size={12} />
              {t('externalAgent.settings.routingAdd')}
            </button>
          </div>
        )}

        {(state?.routingRules.length ?? 0) === 0 ? (
          <p className="mt-2 text-[11px] text-muted">{t('externalAgent.settings.routingEmpty')}</p>
        ) : (
          <ul className="mt-2.5 space-y-1.5">
            {state!.routingRules.map((rule) => (
              <li key={rule.id} className="flex items-center justify-between gap-2 rounded border border-line bg-surface px-2.5 py-1.5">
                <span className="truncate text-fg-secondary">
                  <strong>{projectNameById.get(rule.projectId) ?? rule.projectId}</strong>
                  {' · '}
                  <span className="font-mono">{rule.phase}</span>
                  {' · '}
                  {t(`externalAgent.settings.routingKinds.${rule.eventKind}`)}
                  {' → '}
                  <strong className="text-accent">{peerNameById.get(rule.peerId) ?? rule.peerId}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => void window.moonglass.externalAgent.deleteRoutingRule(rule.id).then(reload)}
                  className="text-muted hover:text-red-600"
                >
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 审计流水 */}
      <details className="mt-4 rounded-lg border border-line bg-surface-muted/20 p-3">
        <summary className="cursor-pointer font-semibold text-fg">
          {t('externalAgent.settings.auditTitle', { count: audits.length })}
        </summary>
        {audits.length === 0 ? (
          <p className="mt-2 text-muted">{t('externalAgent.settings.auditEmpty')}</p>
        ) : (
          <ul className="mt-2 max-h-60 space-y-1.5 overflow-y-auto">
            {audits.map((log) => (
              <li key={log.id} className="rounded border border-line bg-surface px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-mono font-semibold text-fg">
                    [{log.direction}] {log.eventType} · {log.actionOrScope}
                  </span>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    log.outcome === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                  }`}>
                    {log.outcome}
                  </span>
                </div>
                <p className="mt-0.5 text-fg-secondary">{log.summary}</p>
                <p className="mt-0.5 font-mono text-[10px] text-muted">{log.createdAt}</p>
              </li>
            ))}
          </ul>
        )}
      </details>
    </section>
  )
}
