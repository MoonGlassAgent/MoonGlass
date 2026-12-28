import { useState } from 'react'
import type { AgentDecisionRequest } from '@shared/types'
import { serializeDecisionResponse } from '@shared/agent-interaction'
import { useTranslation } from '../i18n'
import type { PiChatControlDecision } from '@shared/pi-chat'

interface PiChatDecisionCardProps {
  request: AgentDecisionRequest
  answered: boolean
  onSubmit: (text: string, decision?: PiChatControlDecision) => void
}

export function PiChatDecisionCard({ request, answered, onSubmit }: PiChatDecisionCardProps): React.JSX.Element {
  const { t } = useTranslation()
  const [selected, setSelected] = useState<string[]>([])
  const [customText, setCustomText] = useState('')

  if (answered) return <span className="text-[11px] text-emerald-600">{t('piChat.decisionApproved')}</span>

  const toggle = (id: string): void => {
    setSelected((current) => request.mode === 'single' ? [id] : current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }
  const valid = selected.length > 0 || (request.allowCustom !== false && customText.trim())

  return (
    <div className="mt-2 rounded-lg border border-violet-200 bg-violet-50 p-3">
      <h4 className="text-xs font-semibold text-violet-900">{request.title}</h4>
      {request.prompt && <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-violet-700">{request.prompt}</p>}
      <div className="mt-2 space-y-1.5">
        {request.options.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => toggle(option.id)}
            className={`block w-full rounded border px-3 py-2 text-left text-xs ${selected.includes(option.id) ? 'border-violet-500 bg-white text-violet-800' : 'border-violet-100 bg-white/60 text-zinc-600'}`}
          >
            <span className="font-medium">{option.label}</span>
            {option.recommended && <span className="ml-1 text-emerald-600">✓</span>}
            {option.description && <span className="mt-0.5 block text-[11px] text-zinc-500">{option.description}</span>}
          </button>
        ))}
      </div>
      {request.allowCustom !== false && (
        <input value={customText} onChange={(event) => setCustomText(event.target.value)} placeholder={request.customLabel || t('piChat.decisionCustom')} className="mt-2 w-full rounded border border-violet-200 bg-white px-2.5 py-1.5 text-xs outline-none" />
      )}
      <button
        type="button"
        disabled={!valid}
        onClick={() => onSubmit(
          serializeDecisionResponse(request, selected, customText),
          request.controlApprovalId ? { approvalId: request.controlApprovalId, approved: selected[0] === 'approve' } : undefined
        )}
        className="mt-2 rounded bg-violet-600 px-3 py-1.5 text-xs text-white disabled:opacity-40"
      >
        {t('piChat.decisionSubmit')}
      </button>
    </div>
  )
}
