import { useParams } from '@tanstack/react-router'
import { LegacyPluginRedirectShell } from '../components/plugins/LegacyPluginRedirectShell'
import { BUILTIN_PLUGIN_IDS } from '../plugins/builtin/ids'

export { ProjectDashboardPanel } from '../plugins/builtin/ProjectDashboardPlugin'

export function ProjectDashboardPage(): React.JSX.Element {
  const { projectId } = useParams({ from: '/project-dashboard/$projectId' })
  return <LegacyPluginRedirectShell pluginId={BUILTIN_PLUGIN_IDS.projectDashboard} projectId={projectId} />
}
