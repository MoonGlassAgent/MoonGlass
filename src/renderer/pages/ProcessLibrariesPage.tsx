import { LegacyPluginRedirectShell } from '../components/plugins/LegacyPluginRedirectShell'
import { BUILTIN_PLUGIN_IDS } from '../plugins/builtin/ids'

export { ProcessLibrariesPanel } from '../components/assets/ProcessLibrariesPanel'

export function ProcessLibrariesPage(): React.JSX.Element {
  return <LegacyPluginRedirectShell pluginId={BUILTIN_PLUGIN_IDS.processLibraries} projectId={null} />
}
