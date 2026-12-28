import { useState } from 'react'
import { ArrowUp, FolderInput, FolderOpen, LoaderCircle, Plus, Sparkles } from 'lucide-react'
import logoUrl from '../../assets/logo.png'
import { phaseLabel, useTranslation } from '../../i18n'
import { useAppStore } from '../../store/appStore'
import { useChatStore } from '../../store/chatStore'
import { toast } from '../../store/toastStore'
import { useWorkbenchShell } from './workbenchShellContext'

export function WelcomeStage(): React.JSX.Element {
  const { t } = useTranslation()
  const projects = useAppStore((state) => state.projects)
  const openProject = useWorkbenchShell().openProject
  const openCreateProject = useWorkbenchShell().openCreateProject
  const [prompt, setPrompt] = useState('')
  const [creating, setCreating] = useState(false)

  const handlePromptStart = async (): Promise<void> => {
    const text = prompt.trim()
    if (!text || creating) return
    setCreating(true)
    try {
      const created = await window.moonglass.project.create({ name: text.slice(0, 24), description: text })
      await useAppStore.getState().refreshProjects()
      openProject(created.id)
      const chat = useChatStore.getState()
      await chat.ensure(created.id)
      await useChatStore.getState().send(text, undefined, created.id)
    } catch (error) {
      toast.error(t('workbenchShell.welcome.createFailed', { error: error instanceof Error ? error.message : String(error) }))
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 items-center justify-center overflow-y-auto bg-canvas px-6 py-10">
      <div className="w-full max-w-2xl">
        <div className="text-center">
          <img src={logoUrl} alt="MoonGlass" className="mx-auto size-12 rounded-2xl shadow-sm" />
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-medium text-muted">
            <Sparkles size={12} className="text-accent" />
            {t('workbenchShell.welcome.badge')}
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{t('workbenchShell.welcome.title')}</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted">{t('workbenchShell.welcome.subtitle')}</p>
        </div>

        <div className="mt-7 rounded-2xl border border-line bg-surface p-3 shadow-sm focus-within:border-accent">
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void handlePromptStart()
              }
            }}
            rows={3}
            disabled={creating}
            placeholder={t('workbenchShell.welcome.promptPlaceholder')}
            className="w-full resize-none bg-transparent px-2 py-1 text-sm leading-6 text-fg outline-none placeholder:text-faint"
          />
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-[11px] text-faint">{t('workbenchShell.welcome.promptHint')}</span>
            <button
              type="button"
              onClick={() => void handlePromptStart()}
              disabled={!prompt.trim() || creating}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent-solid px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
            >
              {creating ? <LoaderCircle size={13} className="animate-spin" /> : <ArrowUp size={14} />}
              {creating ? t('workbenchShell.welcome.creating') : t('workbenchShell.welcome.promptSubmit')}
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => openCreateProject('create')}
            className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-left transition-colors hover:border-accent"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent"><Plus size={18} /></span>
            <span>
              <b className="block text-sm font-medium text-fg">{t('workbenchShell.welcome.createBlank')}</b>
              <span className="mt-1 block text-xs text-muted">{t('workbenchShell.welcome.createBlankDesc')}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => openCreateProject('import')}
            className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-left transition-colors hover:border-accent"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent"><FolderInput size={18} /></span>
            <span>
              <b className="block text-sm font-medium text-fg">{t('workbenchShell.welcome.importRtl')}</b>
              <span className="mt-1 block text-xs text-muted">{t('workbenchShell.welcome.importRtlDesc')}</span>
            </span>
          </button>
        </div>

        {projects.length > 0 && (
          <div className="mt-7">
            <div className="mb-2 flex items-center gap-2 px-1 text-xs font-medium text-muted">
              <FolderOpen size={13} />
              {t('workbenchShell.welcome.recentProjects')}
            </div>
            <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {projects.slice(0, 6).map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => openProject(project.id)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-hover"
                >
                  <span className="min-w-0 truncate text-sm text-fg">{project.name}</span>
                  <span className="shrink-0 rounded-md bg-canvas px-2 py-0.5 font-mono text-[11px] text-muted">{project.currentPhase} · {phaseLabel(project.currentPhase)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
