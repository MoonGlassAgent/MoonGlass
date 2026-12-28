import { useParams } from '@tanstack/react-router'
import { LegacyPluginRedirectShell } from '../components/plugins/LegacyPluginRedirectShell'
import { BUILTIN_PLUGIN_IDS } from '../plugins/builtin/ids'

export { VerificationPosturePanel } from '../components/posture/VerificationPosturePanel'

export function VerificationPosturePage(): React.JSX.Element {
  const { projectId } = useParams({ from: '/verification-posture/$projectId' })
  return <LegacyPluginRedirectShell pluginId={BUILTIN_PLUGIN_IDS.verifPosture} projectId={projectId} />
}
