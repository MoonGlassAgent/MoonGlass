import { VerificationPosturePanel } from '../../components/posture/VerificationPosturePanel'
import { useTranslation } from '../../i18n'
import type { PluginPanelProps } from '../types'

export function VerificationPosturePlugin({ projectId, maximized, isNarrow, host, params }: PluginPanelProps): React.JSX.Element {
  const { t } = useTranslation()
  if (!projectId) return <div className="p-4 text-xs text-muted">{t('workbenchShell.shell.projectNotFound')}</div>
  return <VerificationPosturePanel projectId={projectId} embedded maximized={maximized} isNarrow={isNarrow} host={host} params={params} />
}

export { VerificationPosturePanel }
