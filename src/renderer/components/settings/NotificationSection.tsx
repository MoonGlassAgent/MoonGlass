/**
 * 设置页：消息通知偏好区块
 *
 * 控制桌面弹窗通知与应用内弹窗通知的开关、事件类别范围、静音选项，
 * 并提供一键测试通知按钮即时验证当前系统环境（Linux/Windows/macOS）。
 */

import { useEffect, useState } from 'react'
import { Bell, Send } from 'lucide-react'
import { DEFAULT_NOTIFICATION_PREFERENCES, type NotificationPreferences } from '@shared/notification'
import { useTranslation } from '../../i18n'

interface ToggleRowProps {
  id: string
  checked: boolean
  disabled?: boolean
  label: string
  hint: string
  onChange: (checked: boolean) => void
}

function ToggleRow({ id, checked, disabled, label, hint, onChange }: ToggleRowProps): React.JSX.Element {
  return (
    <label
      htmlFor={id}
      className={`flex items-start gap-3 rounded-md border border-zinc-200/80 px-3 py-2.5 ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-zinc-50'
      }`}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-zinc-800">{label}</span>
        <span className="mt-0.5 block text-xs text-zinc-500">{hint}</span>
      </span>
    </label>
  )
}

export function NotificationSection(): React.JSX.Element {
  const { t } = useTranslation()
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES)
  const [loading, setLoading] = useState(true)
  const [testing, setTesting] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'error'; text: string } | null>(null)

  useEffect(() => {
    const load = async (): Promise<void> => {
      const loaded = await window.moonglass.notification.getPreferences()
      setPrefs(loaded)
      setLoading(false)
    }
    void load().catch(() => setLoading(false))
    const changed = (event: Event): void => {
      if ((event as CustomEvent<{ kind?: string }>).detail?.kind === 'notifications') void load().catch(() => undefined)
    }
    window.addEventListener('moonglass:workbench-changed', changed)
    return () => window.removeEventListener('moonglass:workbench-changed', changed)
  }, [])

  const update = async (patch: Partial<NotificationPreferences>): Promise<void> => {
    const previous = prefs
    const optimistic = { ...prefs, ...patch }
    setPrefs(optimistic)
    setFeedback(null)
    try {
      const saved = await window.moonglass.notification.updatePreferences(patch)
      setPrefs(saved)
    } catch (error) {
      setPrefs(previous)
      setFeedback({
        tone: 'error',
        text: t('settings.notifications.saveFailed', { message: error instanceof Error ? error.message : String(error) })
      })
    }
  }

  const sendTest = async (): Promise<void> => {
    if (testing) return
    setTesting(true)
    setFeedback(null)
    try {
      const result = await window.moonglass.notification.test()
      if (!prefs.enabled) {
        setFeedback({ tone: 'info', text: t('settings.notifications.testResultDisabled') })
      } else if (result.desktopSent && result.inAppSent) {
        setFeedback({ tone: 'info', text: t('settings.notifications.testResultBoth') })
      } else if (result.desktopSent) {
        setFeedback({ tone: 'info', text: t('settings.notifications.testResultDesktopOnly') })
      } else if (result.inAppSent) {
        setFeedback({ tone: 'info', text: t('settings.notifications.testResultInAppOnly') })
      } else {
        setFeedback({ tone: 'info', text: t('settings.notifications.testResultDisabled') })
      }
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: t('settings.notifications.testFailed', { message: error instanceof Error ? error.message : String(error) })
      })
    } finally {
      setTesting(false)
    }
  }

  const disabledSub = loading || !prefs.enabled

  return (
    <section className="surface-panel mb-5 rounded-lg border border-zinc-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 font-semibold text-zinc-800">
            <Bell size={16} className="text-zinc-500" aria-hidden="true" />
            <span>{t('settings.notifications.title')}</span>
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">{t('settings.notifications.description')}</p>
        </div>
        <button
          type="button"
          onClick={() => void sendTest()}
          disabled={loading || testing}
          className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          <Send size={13} aria-hidden="true" />
          <span>{testing ? t('settings.notifications.testing') : t('settings.notifications.sendTest')}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`mb-3 rounded border px-3 py-2 text-xs ${
            feedback.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-blue-200 bg-blue-50 text-blue-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-2">
        <ToggleRow
          id="notif-enabled"
          checked={prefs.enabled}
          disabled={loading}
          label={t('settings.notifications.enabled')}
          hint={t('settings.notifications.enabledHint')}
          onChange={(enabled) => void update({ enabled })}
        />
        <div className="grid gap-2 md:grid-cols-2">
          <ToggleRow
            id="notif-desktop"
            checked={prefs.desktopEnabled}
            disabled={disabledSub}
            label={t('settings.notifications.desktopEnabled')}
            hint={t('settings.notifications.desktopEnabledHint')}
            onChange={(desktopEnabled) => void update({ desktopEnabled })}
          />
          <ToggleRow
            id="notif-inapp"
            checked={prefs.inAppEnabled}
            disabled={disabledSub}
            label={t('settings.notifications.inAppEnabled')}
            hint={t('settings.notifications.inAppEnabledHint')}
            onChange={(inAppEnabled) => void update({ inAppEnabled })}
          />
        </div>
        <ToggleRow
          id="notif-silent"
          checked={prefs.silent}
          disabled={disabledSub || !prefs.desktopEnabled}
          label={t('settings.notifications.silent')}
          hint={t('settings.notifications.silentHint')}
          onChange={(silent) => void update({ silent })}
        />
      </div>

      <h3 className="mt-4 mb-2 text-xs font-medium text-zinc-500">{t('settings.notifications.categoriesTitle')}</h3>
      <div className="grid gap-2">
        <ToggleRow
          id="notif-attention"
          checked={prefs.notifyAttention}
          disabled={disabledSub}
          label={t('settings.notifications.notifyAttention')}
          hint={t('settings.notifications.notifyAttentionHint')}
          onChange={(notifyAttention) => void update({ notifyAttention })}
        />
        <ToggleRow
          id="notif-exhausted"
          checked={prefs.notifyExhausted}
          disabled={disabledSub}
          label={t('settings.notifications.notifyExhausted')}
          hint={t('settings.notifications.notifyExhaustedHint')}
          onChange={(notifyExhausted) => void update({ notifyExhausted })}
        />
        <ToggleRow
          id="notif-completion"
          checked={prefs.notifyCompletion}
          disabled={disabledSub}
          label={t('settings.notifications.notifyCompletion')}
          hint={t('settings.notifications.notifyCompletionHint')}
          onChange={(notifyCompletion) => void update({ notifyCompletion })}
        />
      </div>
    </section>
  )
}
