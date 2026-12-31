import { lazy, Suspense } from 'react'
import { Minus, Plus, RefreshCw, Search } from 'lucide-react'
import { fileLanguage } from '../../utils/file-language'
import { MarkdownPreview } from '../../components/MarkdownPreview'

const LazyCodeViewer = lazy(() => import('../../components/CodeViewer').then((module) => ({ default: module.CodeViewer })))

import type { ProjectWorkflowReadyController } from './useProjectWorkflow.ts'
import { shouldOpenExternally } from './workspace-utils.ts'
import type { OpenFile } from './workspace-types.ts'
export function WorkspaceFileViewer({ activeFile, c }: { activeFile: OpenFile; c: ProjectWorkflowReadyController }): React.JSX.Element {
const { projectId, t, wordWrap, setWordWrap, findRequestKey, viewerFontSize, setViewerFontSize, markdownPreview, setMarkdownPreview, refreshOpenFile, requestFileFind } = c
  return (
    <>
              {activeFile && (
                <div className="source-surface flex h-full flex-col overflow-hidden p-3">
                  <div className="mb-1 flex shrink-0 items-center justify-between gap-3 overflow-x-auto pb-1">
                    <div className="flex min-w-0 shrink items-center gap-2">
                      <span className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] ${
                        fileLanguage(activeFile.path) !== 'plaintext'
                          ? 'bg-accent-soft text-accent'
                          : 'bg-hover text-muted'
                      }`}>
                        {fileLanguage(activeFile.path)}
                      </span>
                      <span className="max-w-80 truncate font-mono text-xs text-faint" title={activeFile.path}>{activeFile.path}</span>
                      <span className="text-[11px] text-faint">
                        {t('workspace.viewer.lineCount', { count: activeFile.content.split(/\r\n|\r|\n/).length })}
                      </span>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        onClick={requestFileFind}
                        className="flex h-6 w-6 items-center justify-center rounded border border-line-strong text-fg-secondary hover:bg-hover"
                        title={t('workspace.viewer.findTitle')}
                        aria-label={t('workspace.viewer.findAria')}
                      ><Search size={12} /></button>
                      {/\.md$/i.test(activeFile.path) && (
                        <button
                          onClick={() => setMarkdownPreview((value) => !value)}
                          className="rounded border border-line-strong px-2 py-0.5 text-xs text-fg-secondary hover:bg-hover"
                        >
                          {markdownPreview ? t('workspace.viewer.source') : t('workspace.viewer.preview')}
                        </button>
                      )}
                      <button
                        onClick={() => void refreshOpenFile(activeFile.path)}
                        className="flex h-6 w-6 items-center justify-center rounded border border-line-strong text-fg-secondary hover:bg-hover"
                        title={t('workspace.viewer.reload')}
                      ><RefreshCw size={12} /></button>
                      <button
                        onClick={() => setWordWrap((value) => !value)}
                        className={`rounded border px-2 py-0.5 text-xs ${wordWrap ? 'border-accent-border bg-accent-soft text-accent' : 'border-line-strong text-fg-secondary hover:bg-hover'}`}
                        title={t('workspace.viewer.wordWrapTitle')}
                      >{t('workspace.viewer.wordWrap')}</button>
                      <button
                        onClick={() => setViewerFontSize((size) => Math.max(10, size - 1))}
                        className="flex h-6 w-6 items-center justify-center rounded border border-line-strong text-fg-secondary hover:bg-hover"
                        title={t('workspace.viewer.decreaseFont')}
                      ><Minus size={12} /></button>
                      <span className="min-w-7 text-center text-[11px] leading-6 text-faint">{viewerFontSize}</span>
                      <button
                        onClick={() => setViewerFontSize((size) => Math.min(24, size + 1))}
                        className="flex h-6 w-6 items-center justify-center rounded border border-line-strong text-fg-secondary hover:bg-hover"
                        title={t('workspace.viewer.increaseFont')}
                      ><Plus size={12} /></button>
                      {shouldOpenExternally(activeFile.path) && (
                        <button
                          onClick={() => window.moonglass.fs.openExternal(projectId, activeFile.path).catch(() => {})}
                          className="rounded border border-line-strong px-2 py-0.5 text-xs text-fg-secondary hover:bg-hover"
                        >
                          {t('workspace.viewer.openExternal')}
                        </button>
                      )}
                      <button
                        onClick={() => navigator.clipboard.writeText(activeFile.content).catch(() => {})}
                        className="rounded border border-line-strong px-2 py-0.5 text-xs text-fg-secondary hover:bg-hover"
                      >
                        📋 {t('common.copy')}
                      </button>
                    </div>
                  </div>
                  <div className="project-source min-h-0 flex-1 overflow-hidden rounded border border-line bg-subtle">
                    {/\.md$/i.test(activeFile.path) && markdownPreview ? (
                      <MarkdownPreview content={activeFile.content} />
                    ) : (
                      <Suspense fallback={<div className="flex h-full items-center justify-center text-xs text-muted">{t('components.codeViewer.loading')}</div>}>
                        <LazyCodeViewer
                          path={activeFile.path}
                          content={activeFile.content}
                          line={activeFile.line}
                          column={activeFile.column}
                          revealKey={activeFile.revealKey}
                          findRequestKey={findRequestKey}
                          wordWrap={wordWrap}
                          fontSize={viewerFontSize}
                        />
                      </Suspense>
                    )}
                  </div>
                  {activeFile.truncated && (
                    <p className="mt-1 shrink-0 text-xs text-faint">{t('workspace.viewer.truncated')}</p>
                  )}
                </div>
              )}
    </>
  )
}
