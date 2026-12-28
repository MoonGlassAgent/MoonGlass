import { useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, ShieldCheck } from 'lucide-react'
import type { PiChatL3Mode } from '@shared/pi-chat'
import { usePiChatStore } from '../store/piChatStore.ts'
import { useTranslation } from '../i18n'
import { useConfirmDialog } from './ui'

export function PiChatPermissionBar(): React.JSX.Element {
  const { t } = useTranslation()
  const deployment = usePiChatStore((state) => state.deployment)
  const workspaceShortcuts = usePiChatStore((state) => state.workspaceShortcuts)
  const restartRequest = usePiChatStore((state) => state.restartRequest)
  const setFreeMode = usePiChatStore((state) => state.setFreeMode)
  const setL3 = usePiChatStore((state) => state.setL3)
  const respondRestart = usePiChatStore((state) => state.respondRestart)
  const setCwd = usePiChatStore((state) => state.setCwd)
  const streaming = usePiChatStore((state) => state.streaming)
  const confirm = useConfirmDialog()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const source = deployment.deploymentMode === 'source'
  const sessionMode = deployment.freeMode ? 'free' : deployment.l3Enabled ? 'l3' : 'l2'

  const changeL3 = async (enabled: boolean, mode: PiChatL3Mode): Promise<void> => {
    if (enabled && !await confirm(t('piChat.l3Confirm'))) return
    setBusy(true)
    setError('')
    try {
      await setL3(enabled, mode)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const changeMode = async (mode: 'free' | 'l2' | 'l3'): Promise<void> => {
    if (mode === 'l3' && !await confirm(t('piChat.l3Confirm'))) return
    setBusy(true)
    setError('')
    try {
      if (mode === 'free') await setFreeMode(true)
      else if (mode === 'l2') await setFreeMode(false)
      else await setL3(true, deployment.l3Mode)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className={`flex flex-wrap items-center gap-3 border-b px-5 py-2 text-xs ${deployment.l3Enabled ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-zinc-200 bg-white text-zinc-600'}`}>
        <span className="flex items-center gap-1.5 rounded bg-emerald-100 px-2 py-1 font-medium text-emerald-700"><ShieldCheck size={13} />{deployment.freeMode ? t('piChat.freeMode') : t('piChat.l2')}</span>
        <select
          aria-label={t('piChat.sessionMode')}
          value={sessionMode}
          disabled={busy || streaming}
          onChange={(event) => void changeMode(event.target.value as 'free' | 'l2' | 'l3')}
          className="rounded border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-600"
        >
          <option value="free">{t('piChat.freeMode')}</option>
          <option value="l2">{t('piChat.l2')}</option>
          <option value="l3" disabled={!source}>{t('piChat.l3')}</option>
        </select>
        <select
          aria-label={t('piChat.workspaceShortcut')}
          disabled={streaming}
          onChange={(event) => {
            const shortcut = workspaceShortcuts.find((item) => item.id === event.target.value)
            if (shortcut) void setCwd(shortcut.cwd).catch(() => undefined)
          }}
          className="max-w-64 rounded border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-600"
          value=""
        >
          <option value="">{t('piChat.workspaceShortcut')}</option>
          {workspaceShortcuts.map((shortcut) => <option key={shortcut.id} value={shortcut.id}>{shortcut.label}</option>)}
        </select>
        <div className="ml-auto flex items-center gap-2">
          {deployment.l3Enabled && (
            <select
              aria-label={t('piChat.l3Mode')}
              value={deployment.l3Mode}
              disabled={busy || streaming}
              onChange={(event) => void changeL3(true, event.target.value as PiChatL3Mode)}
              className="rounded border border-amber-300 bg-white px-2 py-1 text-xs text-amber-800"
            >
              <option value="direct">{t('piChat.l3Direct')}</option>
              <option value="branch" disabled={!deployment.gitAvailable}>{t('piChat.l3Branch')}</option>
              <option value="worktree" disabled={!deployment.gitAvailable}>{t('piChat.l3Worktree')}</option>
            </select>
          )}
        </div>
        {deployment.l3Enabled && !deployment.gitAvailable && source && <span className="text-[10px] text-zinc-400">{t('piChat.l3NoGit')}</span>}
        {error && <span className="w-full whitespace-pre-wrap text-red-600">{error}</span>}
      </div>

      {restartRequest && createPortal(
        <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/30 p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-600"><AlertTriangle size={20} /><h2 className="text-base font-semibold">{t('piChat.restartTitle')}</h2></div>
            <p className="mt-3 text-sm text-zinc-700">{restartRequest.reason}</p>
            <p className="mt-2 rounded bg-zinc-50 p-2 text-xs text-zinc-500">{t('piChat.restartScope')}: {restartRequest.changedScope}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => void respondRestart(false)} className="rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-600">{t('piChat.restartLater')}</button>
              <button type="button" onClick={() => void respondRestart(true)} className="rounded bg-amber-600 px-3 py-1.5 text-xs text-white">{t('piChat.restartNow')}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
