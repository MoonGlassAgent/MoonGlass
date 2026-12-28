import { useEffect, useMemo, useState } from 'react'
import { Bot, Check, FileSearch, FolderPlus, LoaderCircle, Square, Wand2 } from 'lucide-react'
import type { UserEnvironmentProfile } from '@shared/types'
import type { UserEnvironmentAnalysisDraft, UserEnvironmentAnalysisJob } from '@shared/user-environment-analysis'
import { useTranslation } from '../../i18n'
import { useConfirmDialog } from '../ui'

interface EnvironmentAnalysisWizardProps {
  profile?: UserEnvironmentProfile
  onCreated: (profileId: string) => Promise<void>
}

const CAPABILITIES = ['compile', 'lint', 'simulate', 'coverage', 'cdc', 'formal', 'synthesize', 'sta'] as const

export function EnvironmentAnalysisWizard({ profile, onCreated }: EnvironmentAnalysisWizardProps): React.JSX.Element {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const [paths, setPaths] = useState('')
  const [notes, setNotes] = useState('')
  const [job, setJob] = useState<UserEnvironmentAnalysisJob | null>(null)
  const [draft, setDraft] = useState<UserEnvironmentAnalysisDraft | null>(null)
  const [name, setName] = useState('')
  const [rootPath, setRootPath] = useState('')
  const [setupCommand, setSetupCommand] = useState('')
  const [ruleMarkdown, setRuleMarkdown] = useState('')
  const [showProcess, setShowProcess] = useState(true)
  const [applying, setApplying] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setPaths(profile?.sourcePaths?.join('\n') ?? profile?.rootPath ?? '')
    setNotes('')
    setJob(null)
    setDraft(null)
    setRuleMarkdown('')
    setError('')
  }, [profile?.id])

  useEffect(() => {
    if (job?.status !== 'running') return
    const timer = window.setTimeout(async () => {
      try {
        const next = await window.moonglass.userEnvironment.getAnalysis(job.id)
        setJob(next)
        if (next.status === 'succeeded' && next.draft) {
          setDraft(next.draft)
          setName(next.draft.name)
          setRootPath(next.draft.rootPath)
          setSetupCommand(next.draft.setupCommand ?? '')
          setRuleMarkdown(next.draft.ruleMarkdown)
        }
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason))
      }
    }, 800)
    return () => window.clearTimeout(timer)
  }, [job])

  const addPath = async (): Promise<void> => {
    const selected = await window.moonglass.project.chooseDirectory()
    if (!selected) return
    const values = new Set([...paths.split(/\r?\n/).map((item) => item.trim()).filter(Boolean), selected])
    setPaths([...values].join('\n'))
  }

  const analyze = async (): Promise<void> => {
    setError('')
    setNotice('')
    setDraft(null)
    setJob(null)
    try {
      const next = await window.moonglass.userEnvironment.startAnalysis({
        paths: paths.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
        notes: notes.trim() || undefined,
        profileId: profile?.id,
        baseRuleMarkdown: profile?.ruleMarkdown
      })
      setShowProcess(true)
      setJob(next)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  const abort = async (): Promise<void> => {
    if (!job) return
    setJob(await window.moonglass.userEnvironment.abortAnalysis(job.id))
  }

  const apply = async (): Promise<void> => {
    if (!draft) return
    if (profile && !await confirm(t('settings.environmentAnalysis.confirmOverwrite'))) return
    setApplying(true)
    setError('')
    setNotice('')
    try {
      const saved = await window.moonglass.userEnvironment.applyAnalysis({
        profileId: profile?.id,
        draft: { ...draft, name, rootPath, setupCommand: setupCommand.trim() || undefined, ruleMarkdown }
      })
      await onCreated(saved.id)
      setNotice(t('settings.environmentAnalysis.applied'))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setApplying(false)
    }
  }

  const ruleChanges = useMemo(() => {
    if (!profile?.ruleMarkdown || !ruleMarkdown) return null
    const before = new Set(profile.ruleMarkdown.split(/\r?\n/).map((line) => line.trim()).filter(Boolean))
    const after = new Set(ruleMarkdown.split(/\r?\n/).map((line) => line.trim()).filter(Boolean))
    const added = [...after].filter((line) => !before.has(line))
    const removed = [...before].filter((line) => !after.has(line))
    return { added, removed }
  }, [profile?.ruleMarkdown, ruleMarkdown])

  const inputClass = 'w-full rounded border border-zinc-300 bg-white px-2.5 py-2 text-sm text-zinc-800 outline-none focus:border-blue-500'
  const labelClass = 'mb-1 block text-xs font-medium text-zinc-600'
  const running = job?.status === 'running'

  return (
    <div className="mb-4 rounded-lg border border-sky-200 bg-sky-50/60 p-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-lg bg-sky-600 p-2 text-white"><FileSearch size={18} /></div>
        <div>
          <h3 className="text-sm font-semibold text-sky-950">{t('settings.environmentAnalysis.title')}</h3>
          <p className="mt-1 text-xs leading-5 text-sky-800">{t('settings.environmentAnalysis.description')}</p>
        </div>
      </div>

      <div className="mt-4">
        <label className={labelClass} htmlFor="environment-analysis-paths">{t('settings.environmentAnalysis.paths')}</label>
        <textarea id="environment-analysis-paths" className={`${inputClass} min-h-20 font-mono text-xs`} value={paths} disabled={running} onChange={(event) => setPaths(event.target.value)} placeholder={t('settings.environmentAnalysis.pathsPlaceholder')} />
        <button type="button" disabled={running} onClick={() => void addPath()} className="mt-2 flex items-center gap-1.5 rounded border border-sky-300 bg-white px-3 py-1.5 text-xs text-sky-700 hover:bg-sky-50 disabled:opacity-50">
          <FolderPlus size={13} />{t('settings.environmentAnalysis.addPath')}
        </button>
      </div>
      <div className="mt-3">
        <label className={labelClass} htmlFor="environment-analysis-notes">{t('settings.environmentAnalysis.notes')}</label>
        <textarea id="environment-analysis-notes" className={`${inputClass} min-h-16 text-xs`} value={notes} disabled={running} onChange={(event) => setNotes(event.target.value)} placeholder={t('settings.environmentAnalysis.notesPlaceholder')} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" disabled={running || !paths.trim()} onClick={() => void analyze()} className="flex items-center gap-1.5 rounded bg-sky-600 px-4 py-2 text-xs text-white hover:bg-sky-500 disabled:opacity-50">
          {running ? <LoaderCircle size={14} className="animate-spin" /> : <Wand2 size={14} />}
          {running ? t('settings.environmentAnalysis.analyzing') : job?.draft ? t('settings.environmentAnalysis.reanalyze') : t('settings.environmentAnalysis.analyze')}
        </button>
        {running && job && (
          <button type="button" onClick={() => void abort()} className="flex items-center gap-1.5 rounded border border-red-300 bg-white px-3 py-2 text-xs text-red-600 hover:bg-red-50">
            <Square size={12} fill="currentColor" />{t('settings.environmentAnalysis.abort')}
          </button>
        )}
        <span className="text-[11px] text-zinc-500">{t('settings.environmentAnalysis.readOnlyNote')}</span>
      </div>

      {profile?.ruleMarkdown && !draft && !running && (
        <details className="mt-3 rounded border border-zinc-200 bg-white p-3 text-xs">
          <summary className="cursor-pointer font-medium text-zinc-600">{t('settings.environmentAnalysis.currentRule')}</summary>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-[11px] leading-5 text-zinc-600">{profile.ruleMarkdown}</pre>
        </details>
      )}

      {job && (
        <div className="mt-3 rounded border border-sky-200 bg-white p-3">
          <button type="button" onClick={() => setShowProcess((value) => !value)} className="flex items-center gap-2 text-xs font-medium text-sky-800">
            <Bot size={14} />{showProcess ? t('settings.environmentAnalysis.hideProcess') : t('settings.environmentAnalysis.process')}
          </button>
          {showProcess && (
            <div className="mt-2 max-h-44 space-y-1 overflow-y-auto rounded bg-zinc-50 p-2 font-mono text-[10px] leading-4 text-zinc-600">
              {job.events.map((event, index) => <p key={`${event.at}-${index}`} className={event.kind === 'error' ? 'text-red-600' : ''}><span className="text-zinc-400">{new Date(event.at).toLocaleTimeString()}</span> {event.text}</p>)}
            </div>
          )}
          {job.error && <p className="mt-2 whitespace-pre-wrap text-xs text-red-600">{job.error}</p>}
        </div>
      )}

      {draft && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-white p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-emerald-900">{t('settings.environmentAnalysis.draftTitle')}</h3>
            <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] text-zinc-500">{draft.model}</span>
          </div>
          {draft.summary && <p className="mt-2 text-xs leading-5 text-zinc-600">{draft.summary}</p>}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CAPABILITIES.filter((capability) => draft.capabilities[capability]).map((capability) => (
              <span key={capability} className="rounded bg-emerald-50 px-2 py-1 text-[11px] text-emerald-700">{t(`settings.userEnvironment.capabilities.${capability}`)}</span>
            ))}
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="analysis-draft-name">{t('settings.environmentAnalysis.name')}</label>
              <input id="analysis-draft-name" className={inputClass} value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="analysis-draft-root">{t('settings.environmentAnalysis.rootPath')}</label>
              <input id="analysis-draft-root" className={`${inputClass} font-mono text-xs`} value={rootPath} onChange={(event) => setRootPath(event.target.value)} />
            </div>
          </div>
          <div className="mt-3">
            <label className={labelClass} htmlFor="analysis-draft-setup">{t('settings.environmentAnalysis.setupCommand')}</label>
            <input id="analysis-draft-setup" className={`${inputClass} font-mono text-xs`} value={setupCommand} onChange={(event) => setSetupCommand(event.target.value)} />
          </div>
          {draft.pendingQuestions.length > 0 && (
            <div className="mt-3 rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>{t('settings.environmentAnalysis.questions')}</strong>
              <ul className="mt-1 list-disc pl-5">
                {draft.pendingQuestions.map((question, index) => <li key={`${question}-${index}`} className="mt-1">{question}</li>)}
              </ul>
            </div>
          )}
          <div className="mt-3">
            <label className={labelClass} htmlFor="analysis-rule-preview">{t('settings.environmentAnalysis.rulePreview')}</label>
            <textarea id="analysis-rule-preview" className={`${inputClass} min-h-72 font-mono text-xs leading-5`} value={ruleMarkdown} onChange={(event) => setRuleMarkdown(event.target.value)} />
          </div>
          {profile?.ruleMarkdown && (
            <details className="mt-3 rounded border border-zinc-200 bg-zinc-50 p-3 text-xs">
              <summary className="cursor-pointer font-medium text-zinc-600">{t('settings.environmentAnalysis.originalRule')}</summary>
              {ruleChanges && <p className="mt-2 text-[11px] text-zinc-500">{t('settings.environmentAnalysis.changes', { added: ruleChanges.added.length, removed: ruleChanges.removed.length })}</p>}
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-[11px] text-zinc-500">{profile.ruleMarkdown}</pre>
            </details>
          )}
          <button type="button" disabled={applying || !name.trim() || !rootPath.trim() || !ruleMarkdown.trim()} onClick={() => void apply()} className="mt-4 flex items-center gap-1.5 rounded bg-emerald-600 px-4 py-2 text-xs text-white hover:bg-emerald-500 disabled:opacity-50">
            <Check size={14} />{applying ? t('settings.environmentAnalysis.applying') : t('settings.environmentAnalysis.apply')}
          </button>
        </div>
      )}
      {notice && <p className="mt-3 text-xs text-emerald-700">{notice}</p>}
      {error && <p className="mt-3 whitespace-pre-wrap text-xs text-red-600">{error}</p>}
    </div>
  )
}
