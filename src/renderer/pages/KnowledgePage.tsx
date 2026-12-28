import { LegacyPluginRedirectShell } from '../components/plugins/LegacyPluginRedirectShell'
import { BUILTIN_PLUGIN_IDS } from '../plugins/builtin/ids'

export { KnowledgePanel } from '../components/assets/KnowledgePanel'

export function KnowledgePage(): React.JSX.Element {
  return <LegacyPluginRedirectShell pluginId={BUILTIN_PLUGIN_IDS.knowledge} projectId={null} />
}
