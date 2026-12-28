import { LegacyPluginRedirectShell } from '../components/plugins/LegacyPluginRedirectShell'
import { BUILTIN_PLUGIN_IDS } from '../plugins/builtin/ids'

export { ScriptsPanel } from '../components/assets/ScriptsPanel'

export function ScriptsPage(): React.JSX.Element {
  return <LegacyPluginRedirectShell pluginId={BUILTIN_PLUGIN_IDS.scripts} projectId={null} />
}
