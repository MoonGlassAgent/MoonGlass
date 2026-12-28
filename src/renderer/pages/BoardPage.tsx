import { useParams } from '@tanstack/react-router'
import { LegacyPluginRedirectShell } from '../components/plugins/LegacyPluginRedirectShell'
import { BUILTIN_PLUGIN_IDS } from '../plugins/builtin/ids'

export { FlowBoardPanel } from '../plugins/builtin/FlowBoardPlugin'

export function BoardPage(): React.JSX.Element {
  const { projectId } = useParams({ from: '/board/$projectId' })
  return <LegacyPluginRedirectShell pluginId={BUILTIN_PLUGIN_IDS.flowBoard} projectId={projectId} />
}
