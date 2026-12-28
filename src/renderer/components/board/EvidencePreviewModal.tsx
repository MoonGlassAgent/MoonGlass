import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ExternalLink, FileText, X } from 'lucide-react'
import { useTranslation } from '../../i18n'
import { Button } from '../ui'

interface EvidencePreviewModalProps {
  projectId: string
  relPath: string
  onClose: () => void
  onOpenInWorkspace: (relPath: string) => void
}

export function EvidencePreviewModal({
  projectId,
  relPath,
  onClose,
  onOpenInWorkspace
}: EvidencePreviewModalProps): React.JSX.Element {
  const { t } = useTranslation()
  const [content, setContent] = useState('')
  const [truncated, setTruncated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void window.moonglass.fs.readFile(projectId, relPath)
      .then((result) => {
        if (!active) return
        if (!result) {
          setContent('')
          setTruncated(false)
          setError(t('board.actions.evidenceEmpty'))
          return
        }
        setContent(result.content)
        setTruncated(result.truncated)
      })
      .catch((reason) => {
        if (!active) return
        setError(t('board.actions.evidenceLoadFailed', { error: reason instanceof Error ? reason.message : String(reason) }))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [projectId, relPath, t])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={relPath}
        className="flex h-[80vh] w-full max-w-4xl flex-col rounded-lg border border-line bg-surface shadow-2xl"
      >
        <header className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          <FileText size={15} className="shrink-0 text-accent" />
          <span className="min-w-0 flex-1 truncate font-mono text-xs font-medium text-fg">{relPath}</span>
          <Button
            size="sm"
            variant="secondary"
            icon={<ExternalLink size={13} />}
            onClick={() => onOpenInWorkspace(relPath)}
          >
            {t('board.actions.openInWorkspace')}
          </Button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('board.actions.closePreview')}
            className="flex h-7 w-7 items-center justify-center rounded text-muted hover:bg-subtle hover:text-fg"
          >
            <X size={15} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-auto p-4">
          {loading && <p className="text-center text-xs text-muted">{t('board.actions.evidenceLoading')}</p>}
          {!loading && error && (
            <p className="rounded border border-danger-border bg-danger-soft p-3 text-xs text-danger">{error}</p>
          )}
          {!loading && !error && (
            <>
              {truncated && (
                <p className="mb-3 rounded border border-warning-border bg-warning-soft px-3 py-1.5 text-xs text-warning">
                  {t('board.actions.evidenceTruncated')}
                </p>
              )}
              <pre className="whitespace-pre-wrap break-words rounded border border-line bg-subtle p-3 font-mono text-xs leading-5 text-fg">
                {content}
              </pre>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
