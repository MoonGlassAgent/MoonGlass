import { useEffect, useState } from 'react'
import { Check, Copy, Eye, EyeOff } from 'lucide-react'
import type { IntegrationServerInfo } from '@shared/integration'
import { useTranslation, type MessageKey } from '../../i18n'
import { useConfirmDialog } from '../ui'
import { ExternalAgentSection } from './ExternalAgentSection'

const DEFAULT_HOST = '127.0.0.1'
const DEFAULT_PORT = 32100

function isLoopbackHost(host: string): boolean {
  return host === '127.0.0.1' || host.startsWith('127.') || host === '::1'
}

function formatListenAddress(host: string, port: number): string {
  return `${host.includes(':') ? `[${host}]` : host}:${port}`
}

function parsePortInput(raw: string): number | null {
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  return Number.isInteger(value) && value >= 1 && value <= 65535 ? value : null
}

export function IntegrationSection(): React.JSX.Element {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const [info, setInfo] = useState<IntegrationServerInfo | null>(null)
  const [hostInput, setHostInput] = useState(DEFAULT_HOST)
  const [portInput, setPortInput] = useState(String(DEFAULT_PORT))
  const [saving, setSaving] = useState(false)
  const [savedTip, setSavedTip] = useState('')
  const [showToken, setShowToken] = useState(false)
  const [copied, setCopied] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    void window.moonglass.integration.info().then((data) => {
      setInfo(data)
      setHostInput(data.configuredHost)
      setPortInput(String(data.configuredPort > 0 ? data.configuredPort : data.port))
    }).catch((reason) => {
      setError(reason instanceof Error ? reason.message : String(reason))
    })
  }, [])

  const copy = async (key: 'rest' | 'mcp' | 'token', value: string): Promise<void> => {
    await navigator.clipboard.writeText(value)
    setCopied(key)
    window.setTimeout(() => setCopied(''), 1500)
  }

  const applyConfig = async (targetHost: string, rawPort: string): Promise<void> => {
    const parsedPort = parsePortInput(rawPort)
    if (parsedPort === null) {
      setError(t('settings.integration.invalidPort'))
      return
    }
    setSaving(true)
    setError('')
    setSavedTip('')
    try {
      const updated = await window.moonglass.integration.updateConfig({ host: targetHost, port: parsedPort })
      setInfo(updated)
      setHostInput(updated.configuredHost)
      setPortInput(String(updated.configuredPort > 0 ? updated.configuredPort : updated.port))
      setSavedTip(t('settings.integration.saved', { address: formatListenAddress(updated.host, updated.port) }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setSaving(false)
    }
  }

  const rotateToken = async (): Promise<void> => {
    if (!await confirm(t('settings.integration.rotateConfirm'))) return
    setSaving(true)
    setError('')
    try {
      setInfo(await window.moonglass.integration.rotateToken())
      setSavedTip(t('settings.integration.rotated'))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setSaving(false)
    }
  }

  const endpoint = (key: 'rest' | 'mcp', labelKey: MessageKey, value: string): React.JSX.Element => (
    <div className="mt-2">
      <div className="mb-1 text-xs font-medium text-zinc-600">{t(labelKey)}</div>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded bg-zinc-100 px-2.5 py-2 font-mono text-xs text-zinc-700">{value}</code>
        <button type="button" className="shrink-0 rounded border border-zinc-300 p-2 text-zinc-600 hover:bg-zinc-50" title={t('settings.integration.copy')} onClick={() => void copy(key, value)}>
          {copied === key ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
        </button>
      </div>
    </div>
  )

  const remoteExposure = info ? !isLoopbackHost(info.host) : false
  const isWildcard = info ? info.host === '0.0.0.0' || info.host === '::' : false
  const trimmedHost = hostInput.trim()
  const parsedPort = parsePortInput(portInput)
  const listenAddress = info ? formatListenAddress(info.host, info.port) : ''
  const configChanged = info
    ? (trimmedHost !== info.host || parsedPort !== info.port || Boolean(info.listenWarning))
    : false
  const isNonDefault = info
    ? (info.host !== DEFAULT_HOST
      || info.configuredHost !== DEFAULT_HOST
      || info.port !== DEFAULT_PORT
      || info.configuredPort !== DEFAULT_PORT
      || trimmedHost !== DEFAULT_HOST
      || portInput.trim() !== String(DEFAULT_PORT))
    : false

  return (
    <>
    <section className="surface-panel mb-8 rounded-lg border border-zinc-200 bg-white p-4">
      <h2 className="font-semibold text-zinc-800">{t('settings.integration.title')}</h2>
      <p className="mt-1 text-sm text-zinc-500">{t('settings.integration.description')}</p>
      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
      {info && (
        <div className="mt-3">
          <span
            className={`inline-block rounded border px-2 py-1 text-xs ${
              remoteExposure
                ? 'border-amber-200 bg-amber-50 text-amber-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {remoteExposure
              ? t('settings.integration.readOnlyRemote', { address: listenAddress })
              : t('settings.integration.readOnly', { address: listenAddress })}
          </span>

          {info.listenWarning && (
            <p className="mt-2 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-700">
              {info.listenWarning}
            </p>
          )}

          <div className="mt-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[180px] flex-1">
                <label htmlFor="integration-listen-host" className="mb-1 block text-xs font-medium text-zinc-600">
                  {t('settings.integration.host')}
                </label>
                <input
                  id="integration-listen-host"
                  type="text"
                  value={hostInput}
                  disabled={saving}
                  placeholder={t('settings.integration.hostPlaceholder')}
                  onChange={(e) => {
                    setHostInput(e.target.value)
                    setSavedTip('')
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && trimmedHost && !saving) void applyConfig(trimmedHost, portInput)
                  }}
                  className="w-full rounded border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-800 focus:border-zinc-500 focus:outline-none"
                />
              </div>
              <div className="w-28 shrink-0">
                <label htmlFor="integration-listen-port" className="mb-1 block text-xs font-medium text-zinc-600">
                  {t('settings.integration.port')}
                </label>
                <input
                  id="integration-listen-port"
                  type="text"
                  inputMode="numeric"
                  value={portInput}
                  disabled={saving}
                  placeholder={t('settings.integration.portPlaceholder')}
                  onChange={(e) => {
                    setPortInput(e.target.value)
                    setSavedTip('')
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && trimmedHost && !saving) void applyConfig(trimmedHost, portInput)
                  }}
                  className="w-full rounded border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-800 focus:border-zinc-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={saving || !trimmedHost || !portInput.trim() || !configChanged}
                onClick={() => void applyConfig(trimmedHost, portInput)}
                className="shrink-0 rounded bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? t('settings.integration.applying') : t('settings.integration.apply')}
              </button>
              {isNonDefault && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setHostInput(DEFAULT_HOST)
                    setPortInput(String(DEFAULT_PORT))
                    void applyConfig(DEFAULT_HOST, String(DEFAULT_PORT))
                  }}
                  className="shrink-0 rounded border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-600 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t('settings.integration.resetDefault')}
                </button>
              )}
            </div>
            {info.availableHosts.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {info.availableHosts.map((candidate) => {
                  const selected = trimmedHost === candidate
                  return (
                    <button
                      key={candidate}
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setHostInput(candidate)
                        setSavedTip('')
                        setError('')
                      }}
                      className={`rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                        selected
                          ? 'border-zinc-700 bg-zinc-800 text-white'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 hover:bg-zinc-100'
                      }`}
                    >
                      {candidate === '0.0.0.0' ? `${candidate} (${t('settings.integration.allInterfaces')})` : candidate}
                    </button>
                  )
                })}
              </div>
            )}
            {savedTip && <p className="mt-1.5 text-xs text-emerald-600">{savedTip}</p>}
            {isWildcard && (
              <p className="mt-1.5 text-xs text-amber-700">
                {t('settings.integration.wildcardHint', { host: info.host })}
              </p>
            )}
          </div>

          {endpoint('rest', 'settings.integration.rest', info.restBaseUrl)}
          {endpoint('mcp', 'settings.integration.mcp', info.mcpUrl)}
          <div className="mt-2">
            <div className="mb-1 text-xs font-medium text-zinc-600">{t('settings.integration.token')}</div>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded bg-zinc-100 px-2.5 py-2 font-mono text-xs text-zinc-700">
                {showToken ? info.token : '••••••••••••••••••••••••••••••••'}
              </code>
              <button type="button" className="shrink-0 rounded border border-zinc-300 p-2 text-zinc-600 hover:bg-zinc-50" title={showToken ? t('settings.integration.hideToken') : t('settings.integration.showToken')} onClick={() => setShowToken((value) => !value)}>
                {showToken ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
              <button type="button" className="shrink-0 rounded border border-zinc-300 p-2 text-zinc-600 hover:bg-zinc-50" title={t('settings.integration.copy')} onClick={() => void copy('token', info.token)}>
                {copied === 'token' ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              </button>
              <button type="button" disabled={saving} className="shrink-0 rounded border border-amber-300 px-2.5 py-2 text-xs text-amber-700 hover:bg-amber-50" onClick={() => void rotateToken()}>
                {t('settings.integration.rotateToken')}
              </button>
            </div>
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            {remoteExposure ? t('settings.integration.securityRemote') : t('settings.integration.security')}
          </p>
          <button
            type="button"
            className="mt-3 rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-700 hover:bg-zinc-50"
            onClick={() => void window.moonglass.system.exportDiagnostics().then((path) => {
              if (path) setSavedTip(t('settings.integration.diagnosticsExported', { path }))
            })}
          >
            {t('settings.integration.exportDiagnostics')}
          </button>
        </div>
      )}
    </section>
    <ExternalAgentSection info={info} />
    </>
  )
}
