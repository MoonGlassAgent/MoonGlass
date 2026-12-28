import { useEffect, useState } from 'react'
import { CheckCircle2, Play, Plus, Trash2, XCircle } from 'lucide-react'
import type {
  UserEnvironmentApprovalMode,
  UserEnvironmentCapability,
  UserEnvironmentProfile,
  UserEnvironmentRunRecord
} from '@shared/types'
import { useTranslation, type MessageKey } from '../../i18n'
import { EnvironmentAnalysisWizard } from './EnvironmentAnalysisWizard'
import { useConfirmDialog } from '../ui'

const CAPABILITIES: readonly UserEnvironmentCapability[] = ['compile', 'lint', 'simulate', 'coverage', 'cdc', 'formal', 'synthesize', 'sta']

export function UserEnvironmentSection(): React.JSX.Element {
  const { t } = useTranslation()
  const [profiles, setProfiles] = useState<UserEnvironmentProfile[]>([])
  const [selectedProfileId, setSelectedProfileId] = useState('')
  const [loading, setLoading] = useState(true)
  const confirm = useConfirmDialog()
  const [running, setRunning] = useState<UserEnvironmentCapability | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [lastRun, setLastRun] = useState<UserEnvironmentRunRecord | null>(null)

  const selectProfile = (profileId: string): void => {
    setSelectedProfileId(profileId)
    setLastRun(null)
    setNotice('')
    setError('')
  }

  const load = async (selectedId?: string): Promise<void> => {
    const list = await window.moonglass.userEnvironment.list()
    setProfiles(list)
    setSelectedProfileId((current) => selectedId ?? (list.some((profile) => profile.id === current) ? current : list[0]?.id ?? ''))
    setLoading(false)
  }

  useEffect(() => {
    void load().catch((reason) => {
      setError(reason instanceof Error ? reason.message : String(reason))
      setLoading(false)
    })
  }, [])

  const run = async (capability: UserEnvironmentCapability): Promise<void> => {
    const profile = profiles.find((item) => item.id === selectedProfileId)
    const definition = profile?.capabilities[capability]
    if (!profile || !definition) return
    if (!await confirm(t('settings.userEnvironment.confirmRun', { command: definition.command }))) return
    setRunning(capability)
    setError('')
    setNotice('')
    setLastRun(null)
    try {
      const record = await window.moonglass.userEnvironment.run(profile.id, capability)
      await load(profile.id)
      setLastRun(record)
      setNotice(record.passed ? t('settings.userEnvironment.probePassed') : t('settings.userEnvironment.probeFailed'))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setRunning(null)
    }
  }

  const remove = async (): Promise<void> => {
    if (!selectedProfileId || !await confirm(t('settings.userEnvironment.confirmDelete'))) return
    await window.moonglass.userEnvironment.delete(selectedProfileId)
    setSelectedProfileId('')
    setLastRun(null)
    await load()
  }

  const changeApprovalMode = async (approvalMode: UserEnvironmentApprovalMode): Promise<void> => {
    if (!selectedProfileId) return
    setError('')
    try {
      await window.moonglass.userEnvironment.setApprovalMode(selectedProfileId, approvalMode)
      await load(selectedProfileId)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  const capabilityLabel = (capability: UserEnvironmentCapability): MessageKey => `settings.userEnvironment.capabilities.${capability}`
  const selectedProfile = profiles.find((profile) => profile.id === selectedProfileId)

  const renderCapability = (capability: UserEnvironmentCapability): React.JSX.Element | null => {
    const definition = selectedProfile?.capabilities[capability]
    if (!selectedProfile || !definition) return null
    const verification = selectedProfile.verification[capability]
    return (
      <div className="rounded border border-zinc-200 bg-white p-3">
        <div className="mb-2 flex items-center gap-2">
          <h3 className="text-sm font-semibold text-zinc-700">{t(capabilityLabel(capability))}</h3>
          {verification && (
            <span className={`text-xs ${verification.status === 'verified' ? 'text-emerald-700' : 'text-red-600'}`}>
              {verification.status === 'verified' ? t('settings.userEnvironment.verified') : t('settings.userEnvironment.failed')}
            </span>
          )}
        </div>
        <dl className="space-y-2 text-xs">
          <div>
            <dt className="text-zinc-400">{t('settings.userEnvironment.command')}</dt>
            <dd><code className="mt-0.5 block whitespace-pre-wrap break-words rounded bg-zinc-50 px-2 py-1.5 text-zinc-700">{definition.command}</code></dd>
          </div>
          {definition.rootPath && (
            <div>
              <dt className="text-zinc-400">{t('settings.userEnvironment.rootPath')}</dt>
              <dd className="mt-0.5 break-all font-mono text-zinc-600">{definition.rootPath}</dd>
            </div>
          )}
          <div className="grid gap-2 md:grid-cols-2">
            <div>
              <dt className="text-zinc-400">{t('settings.userEnvironment.cwd')}</dt>
              <dd className="mt-0.5 font-mono text-zinc-600">{definition.cwd || '.'}</dd>
            </div>
            <div>
              <dt className="text-zinc-400">{t('settings.userEnvironment.artifacts')}</dt>
              <dd className="mt-0.5 whitespace-pre-wrap break-words font-mono text-zinc-600">{definition.requiredArtifacts?.join('\n') || '—'}</dd>
            </div>
          </div>
          {definition.sourceFiles && definition.sourceFiles.length > 0 && (
            <div>
              <dt className="text-zinc-400">{t('settings.userEnvironment.sources')}</dt>
              <dd className="mt-0.5 whitespace-pre-wrap break-words font-mono text-zinc-600">{definition.sourceFiles.join('\n')}</dd>
            </div>
          )}
        </dl>
        <button
          type="button"
          className="mt-3 flex items-center gap-1.5 rounded bg-violet-600 px-3 py-1.5 text-xs text-white hover:bg-violet-500 disabled:opacity-50"
          disabled={running !== null}
          onClick={() => void run(capability)}
        >
          <Play size={13} />
          {running === capability ? t('settings.userEnvironment.running') : t('settings.userEnvironment.runProbe')}
        </button>
      </div>
    )
  }

  return (
    <section className="surface-panel mb-8 rounded-lg border border-zinc-200 bg-white p-4">
      <div className="mb-3">
        <h2 className="font-semibold text-zinc-800">{t('settings.userEnvironment.title')}</h2>
        <p className="mt-1 text-sm text-zinc-500">{t('settings.userEnvironment.description')}</p>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" className="flex items-center gap-1.5 rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-700 hover:bg-zinc-50" onClick={() => selectProfile('')}>
          <Plus size={13} />{t('settings.userEnvironment.new')}
        </button>
        {!loading && profiles.map((profile) => (
          <button
            type="button"
            key={profile.id}
            className={`rounded px-3 py-1.5 text-xs ${selectedProfileId === profile.id ? 'bg-blue-100 text-blue-800' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'}`}
            onClick={() => selectProfile(profile.id)}
          >
            {profile.name}
          </button>
        ))}
      </div>

      <EnvironmentAnalysisWizard profile={selectedProfile} onCreated={load} />

      {loading ? <p className="text-sm text-zinc-500">{t('common.loading')}</p> : selectedProfile && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-700">{selectedProfile.name}</h3>
              <p className="mt-1 break-all font-mono text-[11px] text-zinc-400">{selectedProfile.rootPath}</p>
            </div>
            <button type="button" className="flex items-center gap-1.5 rounded border border-red-200 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50" onClick={() => void remove()}>
              <Trash2 size={13} />{t('settings.userEnvironment.delete')}
            </button>
          </div>
          <p className="mb-3 text-xs text-zinc-500">{t('settings.userEnvironment.generatedSummary')}</p>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span>{t('settings.userEnvironment.shell')}: {selectedProfile.shell ?? 'bash'} · {t('settings.userEnvironment.executionMode')}: {selectedProfile.executionMode ?? 'direct'}</span>
            <label className="flex items-center gap-1">
              {t('settings.userEnvironment.approvalMode')}
              <select value={selectedProfile.adapterApprovalMode ?? 'agent-auto'} onChange={(event) => void changeApprovalMode(event.target.value as UserEnvironmentApprovalMode)} className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700">
                <option value="agent-auto">{t('settings.userEnvironment.approvalModes.agentAuto')}</option>
                <option value="review-once">{t('settings.userEnvironment.approvalModes.reviewOnce')}</option>
                <option value="always">{t('settings.userEnvironment.approvalModes.always')}</option>
              </select>
            </label>
          </div>
          <div className="grid gap-3 xl:grid-cols-2">
            {CAPABILITIES.map(renderCapability)}
          </div>
        </div>
      )}

      {notice && <p className="mt-3 text-xs text-emerald-700">{notice}</p>}
      {error && <p className="mt-3 whitespace-pre-wrap text-xs text-red-600">{error}</p>}
      {lastRun && (
        <div className={`mt-4 rounded border p-3 text-xs ${lastRun.passed ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50'}`}>
          <div className="flex items-center gap-2">
            {lastRun.passed ? <CheckCircle2 size={15} className="text-emerald-600" /> : <XCircle size={15} className="text-red-600" />}
            <strong>{lastRun.passed ? t('settings.userEnvironment.evidencePassed') : t('settings.userEnvironment.evidenceFailed')}</strong>
            <span>{lastRun.mode}</span>
            <span>{lastRun.durationMs} ms</span>
          </div>
          <p className="mt-2 whitespace-pre-wrap break-all">{lastRun.message}</p>
          {lastRun.inputHash && <p className="mt-1 break-all font-mono text-[10px] text-zinc-500">inputHash={lastRun.inputHash}</p>}
          <p className="mt-2 break-all font-mono text-[10px] text-zinc-500">{lastRun.manifestPath}</p>
          <p className="break-all font-mono text-[10px] text-zinc-500">{lastRun.stdoutPath}</p>
          <p className="break-all font-mono text-[10px] text-zinc-500">{lastRun.stderrPath}</p>
          {lastRun.artifacts.map((artifact) => <p key={artifact.path} className="mt-1 break-all font-mono text-[10px]">{artifact.path} · {artifact.sizeBytes} B · {artifact.sha256.slice(0, 12)}</p>)}
        </div>
      )}
    </section>
  )
}
