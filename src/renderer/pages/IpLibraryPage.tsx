import { LegacyPluginRedirectShell } from '../components/plugins/LegacyPluginRedirectShell'
import { BUILTIN_PLUGIN_IDS } from '../plugins/builtin/ids'

export { IpLibraryPanel } from '../components/assets/IpLibraryPanel'

export function IpLibraryPage(): React.JSX.Element {
  return <LegacyPluginRedirectShell pluginId={BUILTIN_PLUGIN_IDS.ipLibrary} projectId={null} />
}
