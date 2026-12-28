import { useEffect, useRef } from 'react'
import { useTranslation } from '../../i18n'
import { useWorkbenchShell } from '../shell/workbenchShellContext'

export function LegacyPluginRedirectShell({
  pluginId,
  projectId
}: {
  pluginId: string
  projectId: string | null
}): React.JSX.Element {
  const { t } = useTranslation()
  const { redirectLegacyPlugin } = useWorkbenchShell()
  const startedRef = useRef(false)

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    redirectLegacyPlugin(pluginId, projectId)
  }, [pluginId, projectId, redirectLegacyPlugin])

  return (
    <div className="flex h-full items-center justify-center bg-canvas text-sm text-muted" role="status">
      {t('workbenchShell.shell.openingPlugin')}
    </div>
  )
}
