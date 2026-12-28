import { X } from 'lucide-react'
import { useTranslation } from '../../i18n'

interface EvidenceDrawerProps {
  projectId: string
  title: string
  evidence: string[]
  children?: React.ReactNode
  onClose: () => void
}

export function EvidenceDrawer({ projectId, title, evidence, children, onClose }: EvidenceDrawerProps): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <div className="fixed inset-y-0 right-0 z-[180] w-full max-w-2xl overflow-y-auto border-l border-zinc-300 bg-white p-4 shadow-2xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
        <button type="button" onClick={onClose} aria-label={t('verificationPosture.close')} className="rounded p-1 text-zinc-500 hover:bg-zinc-100">
          <X size={17} />
        </button>
      </div>
      {children}
      <h3 className="mb-2 text-xs font-medium text-zinc-500">{t('verificationPosture.evidence')}</h3>
      {evidence.length === 0 ? (
        <p className="text-xs text-zinc-400">{t('verificationPosture.noEvidence')}</p>
      ) : (
        <ul className="space-y-2">
          {evidence.map((path) => (
            <li key={path}>
              <EvidenceLink projectId={projectId} path={path} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function EvidenceLink({ projectId, path }: { projectId: string; path: string }): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      onClick={() => void window.moonglass.fs.openExternal(projectId, path)}
      className="block w-full break-all rounded border border-zinc-200 bg-zinc-50 px-2 py-2 text-left font-mono text-[11px] text-blue-700 hover:bg-blue-50"
    >
      {t('verificationPosture.openEvidence')} · {path}
    </button>
  )
}
