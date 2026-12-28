import { createContext, useContext } from 'react'
import type { PluginHostBridge } from '../../plugins/hostBridge'
import type { VerifStageView } from '../../store/workbenchLayoutStore'
import type { ProjectWorkflowController } from '../workspace/useProjectWorkflow'

export type WorkbenchMode = 'project' | 'assistant' | 'welcome' | 'legacy'

export interface WorkbenchShellContextValue {
  workflow: ProjectWorkflowController
  activeProjectId: string | null
  mode: WorkbenchMode
  pathname: string
  isDsh: boolean
  hostBridge: PluginHostBridge
  stageView: VerifStageView
  openVerifRunStage: (projectId?: string | null) => void
  openChatStage: (projectId?: string | null) => void
  openProject: (projectId: string) => void
  openAssistant: () => void
  openWelcome: () => void
  openCreateProject: (mode?: 'create' | 'import') => void
  createProjectDialog: { open: boolean; mode: 'create' | 'import' }
  setCreateProjectDialog: (state: { open: boolean; mode: 'create' | 'import' }) => void
  toggleQuickPanel: (pluginId: string, title: string, params?: Record<string, unknown>) => string
  redirectLegacyPlugin: (pluginId: string, projectId: string | null) => void
  commandPaletteOpen: boolean
  setCommandPaletteOpen: (open: boolean | ((current: boolean) => boolean)) => void
  pluginManagerOpen: boolean
  openPluginManager: () => void
}

export const WorkbenchShellContext = createContext<WorkbenchShellContextValue | null>(null)

export function useWorkbenchShell(): WorkbenchShellContextValue {
  const value = useContext(WorkbenchShellContext)
  if (!value) throw new Error('useWorkbenchShell 必须在 WorkbenchShell 内使用')
  return value
}
