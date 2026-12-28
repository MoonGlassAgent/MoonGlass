import { IpLibraryPanel } from '../../components/assets/IpLibraryPanel'
import { ProcessLibrariesPanel } from '../../components/assets/ProcessLibrariesPanel'
import { KnowledgePanel } from '../../components/assets/KnowledgePanel'
import { ScriptsPanel } from '../../components/assets/ScriptsPanel'
import type { PluginPanelProps } from '../types'

export function IpLibraryPluginPanel(props: PluginPanelProps): React.JSX.Element {
  return <IpLibraryPanel isNarrow={props.isNarrow} maximized={props.maximized} />
}

export function ProcessLibrariesPluginPanel(props: PluginPanelProps): React.JSX.Element {
  return <ProcessLibrariesPanel isNarrow={props.isNarrow} />
}

export function KnowledgePluginPanel(_props: PluginPanelProps): React.JSX.Element {
  return <KnowledgePanel />
}

export function ScriptsPluginPanel(props: PluginPanelProps): React.JSX.Element {
  return <ScriptsPanel isNarrow={props.isNarrow} />
}
