import { useParams } from '@tanstack/react-router'
import { LegacyPluginRedirectShell } from '../components/plugins/LegacyPluginRedirectShell'
import { BUILTIN_PLUGIN_IDS } from '../plugins/builtin/ids'

export { DesignBrowserPanel } from '../components/design-browser/DesignBrowserPanel'

export function DesignBrowserPage(): React.JSX.Element {
  const { projectId } = useParams({ from: '/design-browser/$projectId' })
  return <LegacyPluginRedirectShell pluginId={BUILTIN_PLUGIN_IDS.designBrowser} projectId={projectId} />
}
