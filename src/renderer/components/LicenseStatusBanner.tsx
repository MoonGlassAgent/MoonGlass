import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ShieldAlert } from 'lucide-react'
import type { LicenseStatus } from '@shared/license'
import { useTranslation } from '../i18n'

export function LicenseStatusBanner(): React.JSX.Element | null {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [status, setStatus] = useState<LicenseStatus | null>(null)

  useEffect(() => {
    const api = window.moonglass.license
    if (!api) return
    void api.getStatus().then(setStatus).catch(() => undefined)
    return api.onChanged(setStatus)
  }, [])

  if (!status || status.state === 'licensed' || (status.state === 'trial' && status.daysRemaining > 7)) return null
  const text = status.canUse
    ? t('information.license.trialBanner', { days: status.daysRemaining })
    : t('information.license.restrictedBanner')

  return (
    <button
      type="button"
      onClick={() => void navigate({ to: '/information' })}
      className="fixed right-4 top-3 z-[140] inline-flex max-w-md items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-left text-xs font-medium text-amber-900 shadow-lg hover:bg-amber-100"
    >
      <ShieldAlert size={16} className="shrink-0" />
      <span>{text}</span>
    </button>
  )
}
