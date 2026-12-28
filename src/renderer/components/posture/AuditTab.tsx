import { useState } from 'react'
import type { PostureView } from '@shared/types'
import { useTranslation } from '../../i18n'
import { EvidenceDrawer } from './EvidenceDrawer'

export function AuditTab({ projectId, view }: { projectId: string; view: PostureView }): React.JSX.Element {
  const { t } = useTranslation()
  const [drawer, setDrawer] = useState<{ title: string; evidence: string[] } | null>(null)
  const audit = view.audit
  return (
    <div className="space-y-3">
      <section className="rounded-md border border-zinc-200 bg-white p-3 text-xs">
        <h3 className="mb-2 text-sm font-semibold text-zinc-800">{t('verificationPosture.audit.fingerprints')}</h3>
        <dl className="space-y-1 break-all font-mono text-[11px]">
          <div><dt className="inline text-zinc-400">{t('verificationPosture.audit.rtlHash')}: </dt><dd className="inline text-zinc-700">{audit.rtlHash}</dd></div>
          <div><dt className="inline text-zinc-400">{t('verificationPosture.audit.semanticFingerprint')}: </dt><dd className="inline text-zinc-700">{audit.semanticFingerprint}</dd></div>
          <div><dt className="inline text-zinc-400">{t('verificationPosture.audit.evidenceManifestHash')}: </dt><dd className="inline text-zinc-700">{audit.evidenceManifestHash}</dd></div>
          {audit.contractSourceHash && <div><dt className="inline text-zinc-400">{t('verificationPosture.audit.contractSourceHash')}: </dt><dd className="inline text-zinc-700">{audit.contractSourceHash}</dd></div>}
          {audit.traceGraphHash && <div><dt className="inline text-zinc-400">{t('verificationPosture.audit.traceGraphHash')}: </dt><dd className="inline text-zinc-700">{audit.traceGraphHash}</dd></div>}
        </dl>
        <p className="mt-2 text-zinc-500">{t('verificationPosture.audit.exploration', {
          status: audit.explorationHistory.saturation.status,
          count: audit.explorationHistory.saturation.completedRounds
        })}</p>
      </section>

      {audit.contractChangeImpact && (
        <section className="rounded-md border border-zinc-200 bg-white p-3">
          <h3 className="text-sm font-semibold text-zinc-800">{t('verificationPosture.audit.impactTitle', { count: audit.contractChangeImpact.changes.length })}</h3>
          <p className="mt-1 text-xs text-zinc-500">{t('verificationPosture.audit.impactStatus', { status: audit.contractChangeImpact.status, count: audit.contractChangeImpact.requiredRegressionScenarioIds.length })}</p>
          <p className="mt-1 break-all font-mono text-[11px] text-zinc-600">
            {audit.contractChangeImpact.requiredRegressionScenarioIds.join(t('common.listSeparator')) || t('verificationPosture.audit.noRegression')}
          </p>
          <h4 className="mt-3 text-xs font-semibold text-zinc-700">{t('verificationPosture.audit.workOrders', { count: audit.contractChangeImpact.workOrders.length })}</h4>
          <ul className="mt-1 space-y-1">
            {audit.contractChangeImpact.workOrders.map((order) => (
              <li key={order.id} className="rounded bg-zinc-50 px-2 py-1 text-xs">
                <strong className="text-zinc-800">{order.kind}</strong>
                <span className="ml-2 text-zinc-500">{order.contractId ?? order.scenarioId}</span>
                <p className="mt-0.5 text-zinc-600">{order.summary}</p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-zinc-500">{t('verificationPosture.audit.automationBoundary')}</p>
        </section>
      )}

      {audit.variantReplay && (
        <section className="rounded-md border border-zinc-200 bg-white p-3">
          <h3 className="text-sm font-semibold text-zinc-800">{t('verificationPosture.audit.variantReplayTitle')}</h3>
          <p className="mt-1 text-xs text-zinc-500">{t('verificationPosture.audit.variantReplaySummary', { status: audit.variantReplay.status, divergences: audit.variantReplay.divergences.length, invalid: audit.variantReplay.invalidRuns.length })}</p>
          {audit.variantReplay.divergences.length > 0 && (
            <ul className="mt-2 space-y-1">
              {audit.variantReplay.divergences.map((item) => (
                <li key={`${item.scenarioId}-${item.variantId}`} className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
                  {item.scenarioId} · {item.variantId}：{String(item.baselinePassed)} → {String(item.variantPassed)} · {item.classification}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="rounded-md border border-zinc-200 bg-white p-3">
        <h3 className="text-sm font-semibold text-zinc-800">{t('verificationPosture.audit.rootCauses', { count: audit.rootCauses.length })}</h3>
        {audit.rootCauses.length === 0 && <p className="mt-2 text-xs text-zinc-400">{t('verificationPosture.audit.noRootCauses')}</p>}
        <ul className="mt-2 space-y-2">
          {audit.rootCauses.map((record) => (
            <li key={record.id} className="rounded border border-zinc-100 bg-zinc-50 px-2 py-2 text-xs">
              <strong className="text-zinc-800">{record.id} · {record.scenarioId}</strong>
              <span className="ml-2 text-zinc-500">{record.verdict}</span>
              <p className="mt-1 text-zinc-700">{record.rootCause || record.hypothesis}</p>
              {record.fix && <p className="mt-0.5 text-emerald-700">{record.fix}</p>}
              {record.evidence.length > 0 && (
                <button type="button" onClick={() => setDrawer({ title: record.id, evidence: record.evidence })} className="mt-1 text-blue-700 hover:underline">{t('verificationPosture.openEvidence')}</button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-md border border-zinc-200 bg-white p-3">
        <h3 className="text-sm font-semibold text-zinc-800">{t('verificationPosture.audit.utEscalations', { count: audit.utEscalations.length })}</h3>
        {audit.utEscalations.length === 0 && <p className="mt-2 text-xs text-zinc-400">{t('verificationPosture.audit.noUtEscalations')}</p>}
        <ul className="mt-2 space-y-2">
          {audit.utEscalations.map((record) => (
            <li key={record.id} className="rounded border border-zinc-100 bg-zinc-50 px-2 py-2 text-xs">
              <strong className="text-zinc-800">{record.module}</strong>
              <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-600">{record.status}</span>
              <p className="mt-1 text-zinc-600">{record.reason}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-md border border-zinc-200 bg-white p-3">
        <h3 className="text-sm font-semibold text-zinc-800">{t('verificationPosture.audit.evidenceFiles', { count: audit.evidenceFiles.length })}</h3>
        {audit.evidenceFiles.length === 0 && <p className="mt-2 text-xs text-zinc-400">{t('verificationPosture.audit.noEvidenceFiles')}</p>}
        {audit.evidenceFiles.length > 0 && (
          <button type="button" onClick={() => setDrawer({ title: t('verificationPosture.audit.evidenceFiles', { count: audit.evidenceFiles.length }), evidence: audit.evidenceFiles })} className="mt-2 text-xs text-blue-700 hover:underline">
            {t('verificationPosture.openEvidence')}
          </button>
        )}
      </section>
      {drawer && <EvidenceDrawer projectId={projectId} title={drawer.title} evidence={drawer.evidence} onClose={() => setDrawer(null)} />}
    </div>
  )
}
