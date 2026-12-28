import { useMemo, useState } from 'react'
import { FileText, X } from 'lucide-react'
import type { PostureView } from '@shared/types'
import { useTranslation, type MessageKey } from '../../i18n'

type SpecGap = PostureView['specGapActive'][number]
type CategoryFilter = 'all' | SpecGap['category']

const CATEGORY_KEYS: Record<SpecGap['category'], MessageKey> = {
  SPEC_WITHOUT_RTL: 'verificationPosture.specGaps.categories.SPEC_WITHOUT_RTL',
  RTL_WITHOUT_SPEC: 'verificationPosture.specGaps.categories.RTL_WITHOUT_SPEC',
  SPEC_UNDEFINED: 'verificationPosture.specGaps.categories.SPEC_UNDEFINED',
  TEMPORAL_UNDEFINED: 'verificationPosture.specGaps.categories.TEMPORAL_UNDEFINED'
}

const CATEGORY_GUIDANCE: Record<SpecGap['category'], MessageKey> = {
  SPEC_WITHOUT_RTL: 'verificationPosture.specGaps.guidance.SPEC_WITHOUT_RTL',
  RTL_WITHOUT_SPEC: 'verificationPosture.specGaps.guidance.RTL_WITHOUT_SPEC',
  SPEC_UNDEFINED: 'verificationPosture.specGaps.guidance.SPEC_UNDEFINED',
  TEMPORAL_UNDEFINED: 'verificationPosture.specGaps.guidance.TEMPORAL_UNDEFINED'
}

function plainText(value: string): string {
  return value.replace(/\*\*/g, '').replace(/`/g, '')
}

export function SpecGapDrawer({ projectId, gaps, onClose }: { projectId: string; gaps: SpecGap[]; onClose: () => void }): React.JSX.Element {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return gaps.filter((gap) => {
      if (category !== 'all' && gap.category !== category) return false
      const text = [gap.id, gap.title, gap.description, ...gap.requirementIds, ...gap.rtlObjects].join(' ').toLowerCase()
      return text.includes(needle)
    })
  }, [gaps, query, category])

  return (
    <div className="fixed inset-y-0 right-0 z-[200] flex w-full max-w-2xl flex-col border-l border-zinc-300 bg-white shadow-2xl" role="dialog" aria-modal="true" aria-label={t('verificationPosture.specGaps.drawerTitle')}>
      <div className="border-b border-zinc-200 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">{t('verificationPosture.specGaps.drawerTitle')}</h2>
            <p className="mt-1 text-xs text-zinc-500">{t('verificationPosture.specGaps.drawerSubtitle', { count: gaps.length })}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t('verificationPosture.close')} className="rounded p-1 text-zinc-500 hover:bg-zinc-100"><X size={17} /></button>
        </div>
        <div className="mt-3 flex gap-2">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('verificationPosture.specGaps.search')} className="min-w-0 flex-1 rounded border border-zinc-300 px-3 py-1.5 text-xs" />
          <select value={category} onChange={(event) => setCategory(event.target.value as CategoryFilter)} className="max-w-56 rounded border border-zinc-300 px-2 py-1.5 text-xs">
            <option value="all">{t('verificationPosture.specGaps.allCategories')}</option>
            {(Object.keys(CATEGORY_KEYS) as SpecGap['category'][]).map((id) => <option key={id} value={id}>{t(CATEGORY_KEYS[id])}</option>)}
          </select>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <p className="mb-2 text-xs text-zinc-400">{t('verificationPosture.specGaps.showing', { shown: filtered.length, total: gaps.length })}</p>
        <div className="space-y-2">
          {filtered.map((gap, index) => (
            <details key={gap.id} open={index === 0} className="overflow-hidden rounded-md border border-amber-200 bg-white">
              <summary className="cursor-pointer list-none bg-amber-50 px-3 py-2.5 hover:bg-amber-100">
                <span className="mb-1 inline-block rounded bg-white px-1.5 py-0.5 text-[11px] text-amber-800">{t(CATEGORY_KEYS[gap.category])}</span>
                <strong className="block whitespace-pre-wrap text-xs leading-5 text-zinc-900">{plainText(gap.title)}</strong>
                <span className="mt-0.5 block font-mono text-[11px] text-zinc-400">{gap.id}</span>
              </summary>
              <div className="space-y-3 border-t border-amber-100 p-3 text-xs leading-5">
                <section className="rounded border border-emerald-200 bg-emerald-50 p-2.5">
                  <p className="whitespace-pre-wrap text-emerald-800">{t(CATEGORY_GUIDANCE[gap.category])}</p>
                </section>
                <section>
                  <h3 className="font-semibold text-zinc-800">{t('verificationPosture.specGaps.description')}</h3>
                  <p className="mt-1 whitespace-pre-wrap text-zinc-600">{plainText(gap.description)}</p>
                </section>
                <section className="rounded bg-red-50 p-2.5">
                  <h3 className="font-semibold text-red-800">{t('verificationPosture.specGaps.impact')}</h3>
                  <p className="mt-1 whitespace-pre-wrap text-red-700">{plainText(gap.impact)}</p>
                </section>
                <section className="rounded bg-blue-50 p-2.5">
                  <h3 className="font-semibold text-blue-800">{t('verificationPosture.specGaps.action')}</h3>
                  <p className="mt-1 whitespace-pre-wrap text-blue-900">{plainText(gap.action)}</p>
                </section>
                {gap.requirementIds.length > 0 && (
                  <section>
                    <h3 className="font-semibold text-zinc-800">{t('verificationPosture.specGaps.requirements')}</h3>
                    <p className="mt-1 break-all font-mono text-[11px] text-zinc-600">{gap.requirementIds.join(t('common.listSeparator'))}</p>
                  </section>
                )}
                {gap.rtlObjects.length > 0 && (
                  <section>
                    <h3 className="font-semibold text-zinc-800">{t('verificationPosture.specGaps.rtlObjects')}</h3>
                    <p className="mt-1 break-all font-mono text-[11px] text-zinc-600">{gap.rtlObjects.join(t('common.listSeparator'))}</p>
                  </section>
                )}
                {gap.sources.length > 0 && (
                  <section>
                    <h3 className="font-semibold text-zinc-800">{t('verificationPosture.specGaps.sources')}</h3>
                    <ul className="mt-1 space-y-1">
                      {gap.sources.map((source) => (
                        <li key={`${source.file}-${source.line ?? 0}-${source.section ?? ''}`}>
                          <button type="button" onClick={() => void window.moonglass.fs.openExternal(projectId, source.file)} className="flex max-w-full items-start gap-1.5 break-all text-left font-mono text-[11px] text-blue-700 hover:underline">
                            <FileText size={13} className="mt-0.5 shrink-0" />
                            <span>{source.file}{source.line ? `:${source.line}` : ''}{source.section ? ` · ${source.section}` : ''}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </details>
          ))}
        </div>
        {filtered.length === 0 && <p className="py-8 text-center text-xs text-zinc-400">{t('verificationPosture.specGaps.noMatches')}</p>}
      </div>
    </div>
  )
}
