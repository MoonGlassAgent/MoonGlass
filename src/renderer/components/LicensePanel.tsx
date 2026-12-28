import { useEffect, useState } from 'react'
import { KeyRound, LoaderCircle, ShieldAlert, ShieldCheck, Upload } from 'lucide-react'
import type { LicenseStatus } from '@shared/license'
import { useTranslation } from '../i18n'
import { getLocale } from '../i18n'

function formatDate(value: string | undefined): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

export function LicensePanel(): React.JSX.Element | null {
  const { t } = useTranslation()
  const [status, setStatus] = useState<LicenseStatus | null>(null)
  const [activationKey, setActivationKey] = useState('')
  const [busy, setBusy] = useState<'import' | 'online' | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const api = window.moonglass.license
    if (!api) return
    void api.getStatus().then(setStatus).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)))
    return api.onChanged(setStatus)
  }, [])

  if (!window.moonglass.license) return null

  const importLicense = async (): Promise<void> => {
    setBusy('import')
    setError('')
    try {
      const next = await window.moonglass.license!.importLicense()
      if (next) setStatus(next)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(null)
    }
  }

  const activateOnline = async (): Promise<void> => {
    if (!activationKey.trim()) return
    setBusy('online')
    setError('')
    try {
      const next = await window.moonglass.license!.activateOnline(activationKey)
      setStatus(next)
      setActivationKey('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(null)
    }
  }

  const stateKey = !status
    ? 'information.license.loading'
    : status.state === 'licensed'
    ? 'information.license.licensedStatus'
    : status?.state === 'trial'
      ? 'information.license.trialStatus'
      : status?.state === 'clock-rollback'
        ? 'information.license.clockRollbackStatus'
        : status.state === 'registration-required'
          ? 'information.license.registrationRequiredStatus'
          : status?.state === 'invalid'
          ? 'information.license.invalidStatus'
          : 'information.license.expiredStatus'
  const accessible = status?.canUse === true

  return (
    <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          {accessible ? <ShieldCheck size={22} className="mt-0.5 text-emerald-600" /> : <ShieldAlert size={22} className="mt-0.5 text-amber-600" />}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${accessible ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                {t(stateKey)}
              </span>
              {status && <span className="text-sm font-medium text-zinc-800">{t('information.license.daysRemaining', { days: status.daysRemaining })}</span>}
              {status?.plan === 'trial' && status.canUse && (
                <span className="rounded bg-zinc-200 px-2 py-0.5 text-xs text-zinc-600">
                  {t(status.trialProtection === 'server' ? 'information.license.serverProtected' : 'information.license.localProtected')}
                </span>
              )}
            </div>
            {status && status.state !== 'registration-required' && (
              <p className="mt-2 text-sm text-zinc-600">
                {status.plan === 'trial'
                  ? t('information.license.trialExpiresAt', { date: formatDate(status.trialExpiresAt) })
                  : t('information.license.commercialExpiresAt', { date: formatDate(status.licenseExpiresAt) })}
              </p>
            )}
            {status?.licensee && (
              <p className="mt-1 text-sm text-zinc-600">
                {t('information.license.licensee', { name: status.licensee, seats: status.seats ?? 1 })}
              </p>
            )}
            {status && !status.canUse && (
              <p className="mt-2 text-sm leading-6 text-amber-800">
                {t(status.state === 'registration-required' ? 'information.license.registrationRequiredDesc' : 'information.license.restrictedDesc')}
              </p>
            )}
            {status?.detail && <p className="mt-2 break-words text-xs leading-5 text-amber-800">{status.detail}</p>}
          </div>
        </div>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void importLicense()}
          className="inline-flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy === 'import' ? <LoaderCircle size={16} className="animate-spin" /> : <Upload size={16} />}
          {t('information.license.import')}
        </button>
      </div>

      {status?.onlineActivationAvailable && (
        <div className="mt-5 border-t border-zinc-200 pt-4">
          <label htmlFor="online-activation-key" className="text-sm font-medium text-zinc-800">{t('information.license.onlineTitle')}</label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="online-activation-key"
              type="password"
              value={activationKey}
              onChange={(event) => setActivationKey(event.target.value)}
              placeholder={t('information.license.activationKeyPlaceholder')}
              autoComplete="off"
              className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
            <button
              type="button"
              disabled={busy !== null || !activationKey.trim()}
              onClick={() => void activateOnline()}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === 'online' ? <LoaderCircle size={16} className="animate-spin" /> : <KeyRound size={16} />}
              {busy === 'online' ? t('information.license.activating') : t('information.license.activate')}
            </button>
          </div>
          <p className="mt-2 text-xs leading-5 text-zinc-500">{t('information.license.onlinePrivacy')}</p>
        </div>
      )}

      {status?.installId && (
        <div className="mt-4 text-xs text-zinc-500">
          {t('information.license.installId')}<code className="ml-2 select-all break-all font-mono text-zinc-600">{status.installId}</code>
        </div>
      )}
      {error && <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm leading-5 text-red-700">{error}</p>}
    </div>
  )
}
