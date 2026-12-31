import { useState } from 'react'
import type { Phase, PostureBlocker, PostureView } from '@shared/types'
import { useTranslation } from '../../i18n'
import { PhaseCapabilityPlanPanel } from '../PhaseCapabilityPlanPanel'
import { EvidenceDrawer } from './EvidenceDrawer'
import { SpecGapDrawer } from './SpecGapDrawer'

interface BlockersTabProps {
  projectId: string
  phase: Phase
  view: PostureView
  onRefresh: (view: PostureView) => void
  onProof: (blocker: PostureBlocker) => void
  onClarifySpecGaps: () => Promise<void>
}

export function BlockersTab({ projectId, phase, view, onRefresh, onProof, onClarifySpecGaps }: BlockersTabProps): React.JSX.Element {
  const { t } = useTranslation()
  const [showWarnings, setShowWarnings] = useState(false)
  const [showFolded, setShowFolded] = useState(false)
  const [showSpecGaps, setShowSpecGaps] = useState(false)
  const [clarifying, setClarifying] = useState(false)
  const [clarifyError, setClarifyError] = useState('')
  const [approval, setApproval] = useState<PostureBlocker | null>(null)
  const [approver, setApprover] = useState('')
  const [rationale, setRationale] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [drawer, setDrawer] = useState<{ title: string; evidence: string[] } | null>(null)
  const activeGapWarning = view.warnings.find((warning) => warning.id === 'SPEC-GAP-ACTIVE')
  const otherWarnings = view.warnings.filter((warning) => warning.id !== 'SPEC-GAP-ACTIVE')

  const startClarification = async (): Promise<void> => {
    if (clarifying) return
    setClarifying(true)
    setClarifyError('')
    try {
      await onClarifySpecGaps()
    } catch (reason) {
      setClarifyError(t('verificationPosture.specGaps.taskStartFailed', { error: reason instanceof Error ? reason.message : String(reason) }))
    } finally {
      setClarifying(false)
    }
  }

  const submitApproval = async (): Promise<void> => {
    if (!approval || !approver.trim() || !rationale.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const next = await window.moonglass.posture.approveResidualRisk(projectId, {
        riskId: approval.id,
        approver: approver.trim(),
        rationale: rationale.trim()
      })
      onRefresh(next)
      setApproval(null)
      setApprover('')
      setRationale('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <section className="space-y-2">
        {view.blockers.length === 0 && <p className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t('verificationPosture.noBlockers')}</p>}
        {view.blockers.map((blocker) => (
          <article key={blocker.id} id={`blocker-${blocker.id}`} className="rounded-md border border-red-200 bg-red-50 p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-red-800">{blocker.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-zinc-700">
                  <span className="font-medium text-zinc-900">{t('verificationPosture.blockerImpact')}: </span>
                  {blocker.detail}
                </p>
                <div className="mt-2 rounded border border-red-100 bg-white px-2.5 py-2">
                  <p className="text-xs leading-5 text-zinc-700">
                    <span className="font-medium text-blue-800">{t('verificationPosture.blockerNextStep')}: </span>
                    {blocker.nextAction}
                  </p>
                </div>
                {blocker.technicalDetail && blocker.technicalDetail !== blocker.title && (
                  <details className="mt-1.5 text-[11px] text-zinc-500">
                    <summary className="cursor-pointer hover:text-zinc-700">{t('verificationPosture.blockerTechnicalDetail')}</summary>
                    <p className="mt-1 leading-4">{blocker.technicalDetail}</p>
                  </details>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {(blocker.kind === 'formal-residual-risk' || blocker.action?.kind === 'approve-waiver') && (
                  <button type="button" onClick={() => setApproval(blocker)} className="rounded border border-amber-300 bg-white px-2 py-1 text-xs text-amber-700 hover:bg-amber-100">
                    {t('verificationPosture.approveWaiver')}
                  </button>
                )}
                <button type="button" onClick={() => onProof(blocker)} className="rounded border border-blue-300 bg-white px-2 py-1 text-xs text-blue-700 hover:bg-blue-100">
                  {blocker.kind === 'formal-residual-risk' ? t('verificationPosture.formalProof') : t('verificationPosture.agentHandle')}
                </button>
                {blocker.evidence.length > 0 && (
                  <button type="button" onClick={() => setDrawer({ title: blocker.title, evidence: blocker.evidence })} className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100">
                    {t('verificationPosture.evidence')}
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </section>

      {view.specGapActive.length > 0 && (
        <section className="rounded-md border border-amber-200 bg-amber-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-amber-800">{t('verificationPosture.specGaps.entryTitle', { count: view.specGapActive.length })}</h3>
              <p className="mt-1 text-xs leading-5 text-amber-700">{activeGapWarning?.detail ?? t('verificationPosture.specGaps.entryDetail')}</p>
              <p className="mt-1 rounded border border-amber-100 bg-white px-2 py-1.5 text-xs leading-5 text-amber-800">{t('verificationPosture.specGaps.evidenceFirst')}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button type="button" onClick={() => setShowSpecGaps(true)} className="rounded border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100">
                {t('verificationPosture.specGaps.open')}
              </button>
              <button type="button" disabled={clarifying} onClick={() => void startClarification()} className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50">
                {clarifying ? t('verificationPosture.specGaps.starting') : t('verificationPosture.specGaps.clarify')}
              </button>
            </div>
          </div>
          {clarifyError && <p className="mt-2 text-xs text-red-700">{clarifyError}</p>}
        </section>
      )}

      {otherWarnings.length > 0 && (
        <section className="rounded-md border border-amber-200 bg-amber-50 p-3">
          <button type="button" onClick={() => setShowWarnings((value) => !value)} className="text-sm font-medium text-amber-800">
            {t('verificationPosture.warnings', { count: otherWarnings.length })} {showWarnings ? '−' : '+'}
          </button>
          {showWarnings && (
            <ul className="mt-2 space-y-2">
              {otherWarnings.map((warning) => (
                <li key={warning.id} className="rounded border border-amber-100 bg-white px-2 py-1.5 text-xs text-amber-800">
                  <strong>{warning.title}</strong>
                  <p className="mt-0.5 text-amber-700">{warning.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {view.specGapFolded.count > 0 && (
        <section className="rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs">
          <button type="button" onClick={() => setShowFolded((value) => !value)} className="font-medium text-zinc-700">
            {t('verificationPosture.foldedDetails')} {showFolded ? '−' : '+'}
          </button>
          {showFolded && (
            <div className="mt-2 space-y-2">
              <p className="text-zinc-500">{view.specGapFolded.rules.map((rule) => `${rule.id === 'management' ? t('verificationPosture.foldRuleManagement') : rule.id === 'literal-fragment' ? t('verificationPosture.foldRuleLiteralFragment') : t('verificationPosture.foldRuleSynthPpa')}: ${rule.count}`).join(' · ')}</p>
              <ul className="space-y-1">
                {view.specGapFolded.items.map((gap) => <li key={gap.id} className="rounded bg-white px-2 py-1 text-zinc-600">{gap.title}</li>)}
              </ul>
            </div>
          )}
        </section>
      )}

      <PhaseCapabilityPlanPanel projectId={projectId} phase={phase} />

      {approval && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center bg-black/40 p-4">
          <section role="dialog" aria-modal="true" aria-label={t('verificationPosture.approvalTitle')} className="w-full max-w-lg rounded-lg bg-white p-4 shadow-xl">
            <h2 className="text-sm font-semibold text-zinc-900">{t('verificationPosture.approvalTitle')} · {approval.title}</h2>
            <label className="mt-4 block text-xs font-medium text-zinc-600">{t('verificationPosture.approver')}</label>
            <input value={approver} onChange={(event) => setApprover(event.target.value)} placeholder={t('verificationPosture.approverPlaceholder')} className="mt-1 w-full rounded border border-zinc-300 px-3 py-2 text-sm" />
            <label className="mt-3 block text-xs font-medium text-zinc-600">{t('verificationPosture.rationale')}</label>
            <textarea value={rationale} onChange={(event) => setRationale(event.target.value)} placeholder={t('verificationPosture.rationalePlaceholder')} rows={5} className="mt-1 w-full rounded border border-zinc-300 px-3 py-2 text-sm leading-5" />
            {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setApproval(null)} className="rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-600">{t('verificationPosture.close')}</button>
              <button type="button" disabled={busy || !approver.trim() || !rationale.trim()} onClick={() => void submitApproval()} className="rounded bg-amber-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40">
                {t('verificationPosture.submitApproval')}
              </button>
            </div>
          </section>
        </div>
      )}
      {drawer && <EvidenceDrawer projectId={projectId} title={drawer.title} evidence={drawer.evidence} onClose={() => setDrawer(null)} />}
      {showSpecGaps && <SpecGapDrawer projectId={projectId} gaps={view.specGapActive} onClose={() => setShowSpecGaps(false)} />}
    </div>
  )
}
