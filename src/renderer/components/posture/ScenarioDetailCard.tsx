import { FileCode2 } from 'lucide-react'
import type { PostureTestcaseReference, PostureTraceScenario } from '@shared/types'
import { useTranslation, type MessageKey } from '../../i18n'

const STATUS_KEYS: Record<PostureTraceScenario['status'], MessageKey> = {
  DISCOVERED: 'verificationPosture.scenarioStatuses.DISCOVERED',
  PLANNED: 'verificationPosture.scenarioStatuses.PLANNED',
  IMPLEMENTED: 'verificationPosture.scenarioStatuses.IMPLEMENTED',
  NOT_REACHED: 'verificationPosture.scenarioStatuses.NOT_REACHED',
  REACHED: 'verificationPosture.scenarioStatuses.REACHED',
  VERIFIED: 'verificationPosture.scenarioStatuses.VERIFIED',
  FAILED: 'verificationPosture.scenarioStatuses.FAILED',
  PARTIAL: 'verificationPosture.scenarioStatuses.PARTIAL',
  WAIVED: 'verificationPosture.scenarioStatuses.WAIVED',
  BLOCKED_BY_SPEC: 'verificationPosture.scenarioStatuses.BLOCKED_BY_SPEC',
  FORMAL_PROVED: 'verificationPosture.scenarioStatuses.FORMAL_PROVED',
  FORMAL_UNREACHABLE: 'verificationPosture.scenarioStatuses.FORMAL_UNREACHABLE'
}

const METHOD_KEYS: Record<PostureTraceScenario['method'], MessageKey> = {
  simulation: 'verificationPosture.testcase.methods.simulation',
  'formal-candidate': 'verificationPosture.testcase.methods.formalCandidate',
  static: 'verificationPosture.testcase.methods.static'
}

function referenceWithLine(reference: PostureTestcaseReference): string {
  return reference.line ? `${reference.path}:${reference.line}` : reference.path
}

function DetailList({ title, items, ordered = false, emptyText }: { title: string; items: string[]; ordered?: boolean; emptyText?: string }): React.JSX.Element {
  const List = ordered ? 'ol' : 'ul'
  return (
    <section>
      <h4 className="text-xs font-semibold text-zinc-800">{title}</h4>
      {items.length > 0 ? (
        <List className={`mt-1.5 space-y-1 pl-5 text-xs leading-5 text-zinc-600 ${ordered ? 'list-decimal' : 'list-disc'}`}>
          {items.map((item, index) => <li key={`${index}-${item}`} className="whitespace-pre-wrap">{item}</li>)}
        </List>
      ) : emptyText && <p className="mt-1 text-xs leading-5 text-zinc-400">{emptyText}</p>}
    </section>
  )
}

export function ScenarioDetailCard({ scenario, defaultOpen, onOpenTestcase }: {
  scenario: PostureTraceScenario
  defaultOpen: boolean
  onOpenTestcase: (reference: string) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const failed = scenario.judgment === 'FAIL' || scenario.status === 'FAILED'
  const passed = scenario.judgment === 'PASS' || scenario.status === 'VERIFIED' || scenario.status === 'FORMAL_PROVED'
  return (
    <details open={defaultOpen} className="overflow-hidden rounded-md border border-zinc-200 bg-white">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 bg-zinc-50 px-3 py-2.5 hover:bg-zinc-100">
        <span className="min-w-0">
          <strong className="block text-xs leading-5 text-zinc-900">{scenario.title}</strong>
          <span className="mt-0.5 block font-mono text-[11px] text-zinc-400">{scenario.id}</span>
        </span>
        <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] ${failed ? 'bg-red-50 text-red-700' : passed ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-100 text-zinc-600'}`}>
          {t(STATUS_KEYS[scenario.status])}
        </span>
      </summary>
      <div className="space-y-4 border-t border-zinc-200 p-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded bg-blue-50 px-2 py-1 text-blue-700">{t('verificationPosture.testcase.method')}: {t(METHOD_KEYS[scenario.method])}</span>
          <span className="text-zinc-400">{scenario.id}</span>
        </div>

        <section className="rounded-md bg-blue-50/60 p-3">
          <h4 className="text-xs font-semibold text-blue-900">{t('verificationPosture.testcase.purpose')}</h4>
          <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-blue-950">{scenario.objective}</p>
          {scenario.failureMode && (
            <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-zinc-600">
              <span className="font-medium text-zinc-800">{t('verificationPosture.testcase.failureMode')}: </span>
              {scenario.failureMode}
            </p>
          )}
        </section>

        <section className="rounded-md border border-zinc-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-zinc-800">{t('verificationPosture.testcase.source')}</h4>
            {scenario.testcaseFiles.length === 0 && <span className="text-[11px] text-amber-700">{t('verificationPosture.testcase.noSource')}</span>}
          </div>
          {scenario.testcaseFiles.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {scenario.testcaseFiles.map((reference) => (
                <li key={reference.path}>
                  <button type="button" onClick={() => onOpenTestcase(referenceWithLine(reference))} className="flex max-w-full items-center gap-1.5 text-left text-xs font-medium text-blue-700 hover:underline">
                    <FileCode2 size={14} className="shrink-0" />
                    <span>{t('verificationPosture.testcase.open')}</span>
                  </button>
                  <p className="mt-0.5 break-all pl-5 font-mono text-[11px] text-zinc-400">{referenceWithLine(reference)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <DetailList title={t('verificationPosture.testcase.preconditions')} items={scenario.preconditions} />
        <DetailList
          title={t('verificationPosture.testcase.stimulus')}
          items={scenario.stimulus}
          ordered
          emptyText={t('verificationPosture.testcase.noStimulus')}
        />
        <DetailList title={t('verificationPosture.testcase.expected')} items={scenario.expected} ordered />
        <DetailList title={t('verificationPosture.testcase.observations')} items={scenario.observationPoints} />
        <DetailList title={t('verificationPosture.testcase.rtlObjects')} items={scenario.rtlObjects} />

        {scenario.failureSummary && (
          <section className="rounded-md border border-red-200 bg-red-50 p-3">
            <h4 className="text-xs font-semibold text-red-800">{t('verificationPosture.testcase.failureSummary')}</h4>
            <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-red-700">{scenario.failureSummary}</p>
          </section>
        )}
      </div>
    </details>
  )
}
