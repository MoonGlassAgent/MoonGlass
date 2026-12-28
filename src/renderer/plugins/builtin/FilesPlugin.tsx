import { useEffect, useRef, useState } from 'react'
import { PanelLeftClose, PanelLeftOpen, Sparkles } from 'lucide-react'
import { formatEntityUri } from '@shared/plugin-contract'
import { askAiWithContext } from '../askAi'
import { useTranslation } from '../../i18n'
import { FileTree } from '../../components/FileTree'
import { WorkspaceFileViewer } from '../../components/workspace/WorkspaceFileViewer'
import { useWorkbenchShell } from '../../components/shell/workbenchShellContext'
import { useWorkbenchLayoutStore } from '../../store/workbenchLayoutStore'
import type { PluginPanelProps } from '../types'
import { BUILTIN_PLUGIN_IDS } from './ids'

export function FilesPluginPanel({ projectId, params, isNarrow, host }: PluginPanelProps): React.JSX.Element {
  const { workflow } = useWorkbenchShell()
  const { t } = useTranslation()
  const [treeOpen, setTreeOpen] = useState(!isNarrow)
  const handledRequestRef = useRef('')

  useEffect(() => {
    setTreeOpen(!isNarrow)
  }, [isNarrow])

  const requestedPath = typeof params?.path === 'string' ? params.path : undefined
  const revealNonce = typeof params?.revealNonce === 'number' ? params.revealNonce : undefined
  const workflowProjectId = workflow.project?.id
  useEffect(() => {
    if (!requestedPath || !projectId || workflowProjectId !== projectId) return
    const signature = `${projectId}:${requestedPath}:${revealNonce ?? 0}`
    if (handledRequestRef.current === signature) return
    handledRequestRef.current = signature
    void workflow.openFile(requestedPath)
  }, [projectId, requestedPath, revealNonce, workflowProjectId])

  if (!workflow.project || !projectId || workflow.project.id !== projectId) {
    return <div className="p-4 text-sm text-muted">{t('workbenchShell.shell.projectNotFound')}</div>
  }

  const project = workflow.project
  const requestedBasePath = requestedPath?.replace(/:\d+(?::\d+)?$/, '')
  const activeFile = workflow.openFiles.find((file) => file.path === requestedPath || file.path === requestedBasePath)
    ?? workflow.activeFile
    ?? workflow.openFiles[0]
  const ready = { ...workflow, project }

  const openFileInPanel = (path: string): void => {
    void workflow.openFile(path)
    useWorkbenchLayoutStore.getState().openTab({
      pluginId: BUILTIN_PLUGIN_IDS.files,
      title: t('workbenchShell.ambient.files'),
      projectId,
      params: { path }
    })
    if (isNarrow) setTreeOpen(false)
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-line bg-surface px-2 text-[11px] text-muted">
        <button
          type="button"
          onClick={() => setTreeOpen((open) => !open)}
          aria-expanded={treeOpen}
          title={treeOpen ? t('pluginsUi.files.hideTree') : t('pluginsUi.files.showTree')}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-fg-secondary hover:bg-hover hover:text-fg"
        >
          {treeOpen ? <PanelLeftClose size={13} /> : <PanelLeftOpen size={13} />}
          {t('workbenchShell.canvas.fileTree')}
        </button>
        {activeFile && (
          <button
            type="button"
            onClick={() => {
              const line = activeFile.line && activeFile.line > 0 ? activeFile.line : undefined
              const entityUri = formatEntityUri({
                kind: 'file',
                path: activeFile.path,
                ...(line !== undefined ? { fragment: `L${line}` } : {})
              })
              const selectedText = typeof window !== 'undefined' ? window.getSelection()?.toString().trim() : ''
              askAiWithContext(host, {
                kind: 'file',
                label: line !== undefined ? `${activeFile.path}:${line}` : activeFile.path,
                entityUri,
                snippet: selectedText || undefined,
                metadata: { path: activeFile.path, ...(line !== undefined ? { line } : {}) }
              })
            }}
            title={t('stage4.askAi.fileTooltip')}
            className="ml-auto inline-flex items-center gap-1 rounded-md border border-accent/30 bg-accent-soft px-2 py-1 text-[11px] font-medium text-accent hover:border-accent"
          >
            <Sparkles size={11} />
            {t('stage4.askAi.button')}
          </button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {treeOpen && (
          <aside className={`${isNarrow ? 'w-40 max-w-[45%]' : 'w-52'} shrink-0 overflow-y-auto border-r border-line bg-surface p-2 text-xs`}>
            <FileTree projectId={project.id} onOpenFile={openFileInPanel} refreshTick={workflow.treeTick} />
          </aside>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {workflow.openFiles.length > 0 && (
            <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-line bg-surface px-2 pt-1.5">
              {workflow.openFiles.map((file) => (
                <span
                  key={file.path}
                  className={`flex shrink-0 items-center gap-1 rounded-t-lg px-2 py-1 text-xs ${
                    activeFile?.path === file.path ? 'bg-canvas font-medium text-fg' : 'text-muted hover:text-fg'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openFileInPanel(file.path)}
                    className="max-w-36 truncate font-mono"
                    title={file.path}
                  >
                    {file.path.split(/[\\/]/).pop()}
                  </button>
                  <button
                    type="button"
                    onClick={() => workflow.closeFile(file.path)}
                    className="text-faint hover:text-danger"
                    title={t('common.close')}
                    aria-label={t('common.close')}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
            {activeFile ? (
              <WorkspaceFileViewer activeFile={activeFile} c={ready} />
            ) : (
              <div className="flex h-full items-center justify-center p-4 text-xs text-muted">
                {t('workbenchShell.canvas.noOpenFiles')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
