/**
 * 全局外部 Agent 首次握手授权与按需提权审批弹窗（挂载于 AppLayout）。
 *
 * - 首次握手：展示 6 位可视化配对码、来源 IP（跨主机醒目告警）、对方身份与指纹，
 *   由本地用户勾选授权项目、五档权限（project:signoff 高危红标提醒）与有效期后签发凭证。
 * - 按需提权：支持「仅本次放行」「追加至该项目授权」「拒绝」。
 */

import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck, X } from 'lucide-react'
import {
  EXTERNAL_AGENT_SCOPES,
  type ExternalAgentElevationRequest,
  type ExternalAgentGrantTtl,
  type ExternalAgentPairingRequest,
  type ExternalAgentScope
} from '@shared/external-agent'
import type { ChipProject } from '@shared/types'
import { useTranslation } from '../../i18n'

const TTL_OPTIONS: readonly ExternalAgentGrantTtl[] = ['session', '7d', '30d', 'persistent']

export function ExternalAgentConsentModal(): React.JSX.Element | null {
  const { t } = useTranslation()
  const [pairings, setPairings] = useState<ExternalAgentPairingRequest[]>([])
  const [elevations, setElevations] = useState<ExternalAgentElevationRequest[]>([])
  const [projects, setProjects] = useState<ChipProject[]>([])
  const [selectedProjects, setSelectedProjects] = useState<string[]>([])
  const [selectedScopes, setSelectedScopes] = useState<ExternalAgentScope[]>(['project:read', 'project:message'])
  const [ttl, setTtl] = useState<ExternalAgentGrantTtl>('persistent')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const syncPending = useCallback(async (): Promise<void> => {
    try {
      const state = await window.moonglass.externalAgent.getState()
      setPairings(state.pendingPairings)
      setElevations(state.pendingElevations)
      if (state.pendingPairings.length > 0 || state.pendingElevations.length > 0) {
        const list = await window.moonglass.project.list()
        setProjects(list)
      }
    } catch {
      // ignore on non-desktop hosts
    }
  }, [])

  useEffect(() => {
    void syncPending()
    const offPairing = window.moonglass.externalAgent.onPairingRequested((req) => {
      setPairings((prev) => (prev.some((p) => p.pairingId === req.pairingId) ? prev : [req, ...prev]))
      void window.moonglass.project.list().then(setProjects).catch(() => undefined)
    })
    const offElevation = window.moonglass.externalAgent.onElevationRequested((req) => {
      setElevations((prev) => (prev.some((e) => e.elevationId === req.elevationId) ? prev : [req, ...prev]))
    })
    const offState = window.moonglass.externalAgent.onStateChanged(() => {
      void syncPending()
    })
    return () => {
      offPairing()
      offElevation()
      offState()
    }
  }, [syncPending])

  const activePairing = pairings[0] ?? null
  const activeElevation = !activePairing ? (elevations[0] ?? null) : null

  // 切换到新的配对请求时初始化默认项目和默认安全权限（严禁默认勾选 project:signoff）
  useEffect(() => {
    if (!activePairing) return
    setError('')
    const requested = activePairing.requestedProjects
    const matched = projects
      .filter((p) => requested.includes(p.id) || requested.includes(p.name))
      .map((p) => p.id)
    setSelectedProjects(matched.length > 0 ? matched : projects.length === 1 ? [projects[0]!.id] : [])
    const safeDefault = activePairing.requestedScopes.filter((s) => s !== 'project:signoff')
    setSelectedScopes(safeDefault.length > 0 ? safeDefault : ['project:read', 'project:message'])
    setTtl('persistent')
  }, [activePairing?.pairingId, projects])

  if (!activePairing && !activeElevation) return null

  const toggleProject = (id: string): void => {
    setSelectedProjects((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  const toggleScope = (scope: ExternalAgentScope): void => {
    setSelectedScopes((prev) => (prev.includes(scope) ? prev.filter((item) => item !== scope) : [...prev, scope]))
  }

  const handleApprovePairing = async (): Promise<void> => {
    if (!activePairing || selectedProjects.length === 0 || selectedScopes.length === 0 || busy) return
    setBusy(true)
    setError('')
    try {
      await window.moonglass.externalAgent.approvePairing({
        pairingId: activePairing.pairingId,
        projectIds: selectedProjects,
        scopes: selectedScopes,
        ttl
      })
      setPairings((prev) => prev.filter((p) => p.pairingId !== activePairing.pairingId))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const handleRejectPairing = async (): Promise<void> => {
    if (!activePairing || busy) return
    setBusy(true)
    setError('')
    try {
      await window.moonglass.externalAgent.rejectPairing(activePairing.pairingId)
      setPairings((prev) => prev.filter((p) => p.pairingId !== activePairing.pairingId))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const handleElevationDecision = async (decision: 'once' | 'grant' | 'reject'): Promise<void> => {
    if (!activeElevation || busy) return
    setBusy(true)
    setError('')
    try {
      if (decision === 'reject') {
        await window.moonglass.externalAgent.rejectElevation(activeElevation.elevationId)
      } else {
        await window.moonglass.externalAgent.approveElevation(activeElevation.elevationId, decision)
      }
      setElevations((prev) => prev.filter((e) => e.elevationId !== activeElevation.elevationId))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  if (activePairing) {
    const signoffSelected = selectedScopes.includes('project:signoff')
    return (
      <div className="fixed inset-0 z-[260] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
        <section
          role="dialog"
          aria-modal="true"
          aria-label={t('externalAgent.consent.pairingTitle')}
          className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-2xl"
        >
          <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-fg">
                <ShieldCheck size={18} className="text-accent" />
                <span>{t('externalAgent.consent.pairingTitle')}</span>
              </h2>
              <p className="mt-1 text-xs text-muted">{t('externalAgent.consent.pairingSubtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleRejectPairing()}
              className="rounded p-1 text-muted hover:bg-surface-muted hover:text-fg"
              aria-label={t('externalAgent.consent.reject')}
            >
              <X size={17} />
            </button>
          </header>

          <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
            {/* 来源 IP 告警条（跨主机醒目高亮） */}
            {activePairing.isRemoteHost ? (
              <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-red-800">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-600" />
                <span className="font-semibold">
                  {t('externalAgent.consent.remoteIpWarning', { ip: activePairing.remoteIp })}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-emerald-800">
                <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                <span>{t('externalAgent.consent.localIpHint', { ip: activePairing.remoteIp })}</span>
              </div>
            )}

            {/* 配对码与接入方身份 */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-accent/40 bg-accent/5 p-3 text-center">
                <div className="text-[11px] font-medium text-muted">{t('externalAgent.consent.verificationCode')}</div>
                <div className="mt-1 font-mono text-2xl font-extrabold tracking-wider text-accent">
                  {activePairing.verificationCode}
                </div>
              </div>
              <div className="rounded-lg border border-line bg-surface-muted/40 p-3 sm:col-span-2">
                <div className="text-[11px] font-medium text-muted">{t('externalAgent.consent.peerInfo')}</div>
                <div className="mt-1 text-sm font-bold text-fg">
                  {activePairing.peer.name}
                  {activePairing.peer.version ? <span className="ml-1.5 font-mono text-xs font-normal text-muted">v{activePairing.peer.version}</span> : null}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-muted">
                  {activePairing.peer.clientId}{activePairing.peer.vendor ? ` · ${activePairing.peer.vendor}` : ''}
                </div>
                {activePairing.peer.description && (
                  <p className="mt-1 text-fg-secondary">{activePairing.peer.description}</p>
                )}
                {activePairing.peer.publicKeyFingerprint && (
                  <p className="mt-1 break-all font-mono text-[10px] text-muted">
                    {t('externalAgent.consent.fingerprint')}: {activePairing.peer.publicKeyFingerprint}
                  </p>
                )}
                {activePairing.callback.webhookUrl && (
                  <p className="mt-1 break-all font-mono text-[10px] text-blue-700">
                    {t('externalAgent.consent.callbackWebhook')}: {activePairing.callback.webhookUrl}
                  </p>
                )}
              </div>
            </div>

            {/* 项目多选 */}
            <div>
              <h3 className="mb-2 font-semibold text-fg">{t('externalAgent.consent.selectProjects')}</h3>
              {projects.length === 0 ? (
                <p className="rounded border border-dashed border-line p-3 text-muted">{t('externalAgent.consent.noProjects')}</p>
              ) : (
                <div className="grid max-h-40 gap-1.5 overflow-y-auto rounded-lg border border-line p-2.5 sm:grid-cols-2">
                  {projects.map((proj) => {
                    const checked = selectedProjects.includes(proj.id)
                    return (
                      <label
                        key={proj.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 transition-colors ${
                          checked ? 'border-accent bg-accent/5 text-fg' : 'border-line bg-surface hover:bg-surface-muted'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleProject(proj.id)}
                          className="accent-accent"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{proj.name}</div>
                          <div className="truncate font-mono text-[10px] text-muted">{proj.currentPhase} · {proj.id}</div>
                        </div>
                      </label>
                    )
                  })}
                </div>
              )}
            </div>

            {/* 五档权限开关 */}
            <div>
              <h3 className="mb-2 font-semibold text-fg">{t('externalAgent.consent.selectScopes')}</h3>
              <div className="space-y-1.5">
                {EXTERNAL_AGENT_SCOPES.map((scope) => {
                  const checked = selectedScopes.includes(scope)
                  const isHighRisk = scope === 'project:signoff'
                  return (
                    <label
                      key={scope}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 transition-colors ${
                        isHighRisk
                          ? checked
                            ? 'border-red-400 bg-red-50 text-red-900'
                            : 'border-red-200 bg-red-50/40 text-fg'
                          : checked
                            ? 'border-accent/60 bg-accent/5 text-fg'
                            : 'border-line bg-surface hover:bg-surface-muted'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleScope(scope)}
                        className="mt-0.5 accent-accent"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold">{scope}</span>
                          {isHighRisk && <ShieldAlert size={13} className="text-red-600" />}
                        </div>
                        <div className="mt-0.5 text-[11px] text-fg-secondary">{t(`externalAgent.scopes.${scope}`)}</div>
                      </div>
                    </label>
                  )
                })}
              </div>
              {signoffSelected && (
                <p className="mt-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-[11px] leading-5 text-red-800">
                  {t('externalAgent.consent.signoffWarning')}
                </p>
              )}
            </div>

            {/* 有效期 */}
            <div>
              <label className="mb-1.5 block font-semibold text-fg">{t('externalAgent.consent.ttlLabel')}</label>
              <select
                value={ttl}
                onChange={(e) => setTtl(e.target.value as ExternalAgentGrantTtl)}
                className="w-full rounded-md border border-line bg-surface px-3 py-2 text-xs text-fg"
              >
                {TTL_OPTIONS.map((item) => (
                  <option key={item} value={item}>{t(`externalAgent.ttls.${item}`)}</option>
                ))}
              </select>
            </div>

            {error && <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">{error}</p>}
          </div>

          <footer className="flex items-center justify-end gap-2 border-t border-line bg-surface-muted/30 px-5 py-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRejectPairing()}
              className="rounded-md border border-line bg-surface px-3.5 py-2 text-xs font-medium text-fg-secondary hover:bg-surface-muted disabled:opacity-50"
            >
              {t('externalAgent.consent.reject')}
            </button>
            <button
              type="button"
              disabled={busy || selectedProjects.length === 0 || selectedScopes.length === 0}
              onClick={() => void handleApprovePairing()}
              className="rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40"
            >
              {t('externalAgent.consent.approve')}
            </button>
          </footer>
        </section>
      </div>
    )
  }

  // 按需提权弹窗
  const elev = activeElevation!
  return (
    <div className="fixed inset-0 z-[260] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t('externalAgent.consent.elevationTitle')}
        className="w-full max-w-lg rounded-xl border border-line bg-surface p-5 shadow-2xl"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-fg">
          <ShieldAlert size={18} className="text-amber-600" />
          <span>{t('externalAgent.consent.elevationTitle')}</span>
        </h2>
        <p className="mt-1 text-xs text-muted">{t('externalAgent.consent.elevationSubtitle')}</p>

        {elev.isRemoteHost && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-red-600" />
            <span className="font-semibold">{t('externalAgent.consent.remoteIpWarning', { ip: elev.remoteIp })}</span>
          </div>
        )}

        <dl className="mt-4 space-y-2 rounded-lg border border-line bg-surface-muted/40 p-3 text-xs">
          <div>
            <dt className="text-muted">{t('externalAgent.consent.peerInfo')}</dt>
            <dd className="mt-0.5 font-semibold text-fg">{elev.peerName} ({elev.remoteIp})</dd>
          </div>
          <div>
            <dt className="text-muted">{t('externalAgent.consent.elevationProject')}</dt>
            <dd className="mt-0.5 font-semibold text-fg">{elev.projectName}</dd>
          </div>
          <div>
            <dt className="text-muted">{t('externalAgent.consent.elevationScope')}</dt>
            <dd className="mt-0.5 font-mono font-semibold text-red-700">
              {elev.requiredScope} · {t(`externalAgent.scopes.${elev.requiredScope}`)}
            </dd>
          </div>
          <div>
            <dt className="text-muted">{t('externalAgent.consent.elevationReason')}</dt>
            <dd className="mt-0.5 text-fg-secondary">{elev.reason}</dd>
          </div>
        </dl>

        {error && <p className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleElevationDecision('reject')}
            className="rounded-md border border-line px-3 py-1.5 text-xs text-fg-secondary hover:bg-surface-muted"
          >
            {t('externalAgent.consent.rejectElevation')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleElevationDecision('once')}
            className="rounded-md border border-accent bg-surface px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/5"
          >
            {t('externalAgent.consent.approveOnce')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleElevationDecision('grant')}
            className="rounded-md bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
          >
            {t('externalAgent.consent.approveGrant')}
          </button>
        </div>
      </section>
    </div>
  )
}
