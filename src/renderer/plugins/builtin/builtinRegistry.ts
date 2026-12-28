import { PHASE_ORDER, type Phase } from '@shared/types'
import type { RegisteredUiPlugin } from '../types'
import { pluginRegistry } from '../registry'
import { DesignBrowserPlugin } from './DesignBrowserPlugin'
import { VerificationPosturePlugin } from './VerificationPosturePlugin'
import { FilesPluginPanel } from './FilesPlugin'
import { VerifRunPluginPanel } from './VerifRunPlugin'
import { FlowBoardPlugin } from './FlowBoardPlugin'
import { ProjectDashboardPlugin } from './ProjectDashboardPlugin'
import { DesignBrowserInlineCard, FlowBoardInlineCard, VerifPostureInlineCard } from './inlineCards'
import {
  IpLibraryPluginPanel,
  KnowledgePluginPanel,
  ProcessLibrariesPluginPanel,
  ScriptsPluginPanel
} from './GlobalAssetPlugins'
import {
  BUILTIN_PLUGIN_IDS,
  GLOBAL_ASSET_PLUGIN_IDS,
  PROJECT_BUILTIN_PLUGIN_IDS,
  SHELL_PLUGIN_IDS
} from './ids'

export { BUILTIN_PLUGIN_IDS, GLOBAL_ASSET_PLUGIN_IDS, PROJECT_BUILTIN_PLUGIN_IDS, SHELL_PLUGIN_IDS }
export {
  PROJECT_LEGACY_PLUGIN_ROUTES,
  GLOBAL_LEGACY_PLUGIN_ROUTES,
  SHELL_PLUGIN_ID_SET
} from './ids'

const PHASES_ALL: Phase[] = [...PHASE_ORDER]

function createBuiltinPlugins(): RegisteredUiPlugin[] {
  return [
    {
      manifest: {
        id: BUILTIN_PLUGIN_IDS.files,
        version: '2.0.0',
        origin: 'builtin',
        scope: 'project',
        capabilities: ['side-panel', 'slash-command'],
        titleKey: 'workbenchShell.ambient.files',
        descriptionKey: 'pluginsUi.descriptions.files',
        icon: 'Code2',
        defaultEnabled: true,
        removable: false,
        recommendedPhases: PHASES_ALL,
        handledEntityKinds: ['file'],
        order: 10
      },
      Panel: FilesPluginPanel,
      commands: [{
        id: 'files.open-panel',
        titleKey: 'workbenchShell.ambient.files',
        fallbackTitle: '打开文件与代码面板',
        slashCommand: 'files',
        keywords: ['file', 'code', '文件', '代码'],
        execute: ({ host, projectId }) => { host.openPluginPanel({ pluginId: BUILTIN_PLUGIN_IDS.files, projectId }) }
      }]
    },
    {
      manifest: {
        id: BUILTIN_PLUGIN_IDS.verifRun,
        version: '2.0.0',
        origin: 'builtin',
        scope: 'project',
        capabilities: ['side-panel', 'slash-command'],
        titleKey: 'workbenchShell.ambient.verifRun',
        descriptionKey: 'pluginsUi.descriptions.verifRun',
        icon: 'FlaskConical',
        defaultEnabled: true,
        removable: false,
        recommendedPhases: ['VERIF'],
        order: 20
      },
      Panel: VerifRunPluginPanel,
      commands: [{
        id: 'verifRun.open-panel',
        titleKey: 'workbenchShell.ambient.verifRun',
        fallbackTitle: '打开验证运行面板',
        slashCommand: 'verify',
        keywords: ['verif', 'run', '验证', '回归'],
        execute: ({ host, projectId }) => { host.openPluginPanel({ pluginId: BUILTIN_PLUGIN_IDS.verifRun, projectId }) }
      }]
    },
    {
      manifest: {
        id: BUILTIN_PLUGIN_IDS.flowBoard,
        version: '2.0.0',
        origin: 'builtin',
        scope: 'project',
        capabilities: ['side-panel', 'inline-card', 'slash-command', 'command-palette'],
        titleKey: 'workbenchShell.ambient.board',
        descriptionKey: 'pluginsUi.descriptions.flowBoard',
        icon: 'Columns3',
        defaultEnabled: true,
        recommendedPhases: [...PHASE_ORDER],
        handledEntityKinds: ['board-task'],
        order: 30
      },
      Panel: FlowBoardPlugin,
      InlineCard: FlowBoardInlineCard,
      commands: [{
        id: 'flowBoard.open-panel',
        titleKey: 'workbenchShell.ambient.board',
        fallbackTitle: '打开流程看板',
        slashCommand: 'board',
        keywords: ['board', 'flow', '看板', '流程'],
        execute: ({ host, projectId }) => { host.openPluginPanel({ pluginId: BUILTIN_PLUGIN_IDS.flowBoard, projectId }) }
      }]
    },
    {
      manifest: {
        id: BUILTIN_PLUGIN_IDS.projectDashboard,
        version: '2.0.0',
        origin: 'builtin',
        scope: 'project',
        capabilities: ['side-panel', 'slash-command'],
        titleKey: 'workbenchShell.ambient.dashboard',
        descriptionKey: 'pluginsUi.descriptions.projectDashboard',
        icon: 'LayoutDashboard',
        defaultEnabled: true,
        recommendedPhases: [...PHASE_ORDER],
        order: 40
      },
      Panel: ProjectDashboardPlugin,
      commands: [{
        id: 'projectDashboard.open-panel',
        titleKey: 'workbenchShell.ambient.dashboard',
        fallbackTitle: '打开项目状态看板',
        slashCommand: 'dashboard',
        keywords: ['dashboard', 'status', '状态', '指标'],
        execute: ({ host, projectId }) => { host.openPluginPanel({ pluginId: BUILTIN_PLUGIN_IDS.projectDashboard, projectId }) }
      }]
    },
    {
      manifest: {
        id: BUILTIN_PLUGIN_IDS.verifPosture,
        version: '2.0.0',
        origin: 'builtin',
        scope: 'project',
        capabilities: ['side-panel', 'inline-card', 'slash-command', 'command-palette'],
        titleKey: 'workbenchShell.ambient.posture',
        descriptionKey: 'pluginsUi.descriptions.verifPosture',
        icon: 'ShieldCheck',
        defaultEnabled: true,
        recommendedPhases: ['VERIF', 'QA'],
        handledEntityKinds: ['verif-blocker', 'verif-case'],
        order: 50
      },
      Panel: VerificationPosturePlugin,
      InlineCard: VerifPostureInlineCard,
      commands: [{
        id: 'verifPosture.open-panel',
        titleKey: 'workbenchShell.ambient.posture',
        fallbackTitle: '打开验证态势面板',
        slashCommand: 'posture',
        keywords: ['posture', 'coverage', '态势', '覆盖率'],
        execute: ({ host, projectId }) => { host.openPluginPanel({ pluginId: BUILTIN_PLUGIN_IDS.verifPosture, projectId }) }
      }]
    },
    {
      manifest: {
        id: BUILTIN_PLUGIN_IDS.designBrowser,
        version: '2.0.0',
        origin: 'builtin',
        scope: 'project',
        capabilities: ['side-panel', 'inline-card', 'slash-command', 'command-palette'],
        titleKey: 'workbenchShell.ambient.designBrowser',
        descriptionKey: 'pluginsUi.descriptions.designBrowser',
        icon: 'CircuitBoard',
        defaultEnabled: true,
        recommendedPhases: ['ARCH', 'RTL', 'VERIF'],
        handledEntityKinds: ['rtl-instance', 'rtl-signal'],
        order: 60
      },
      Panel: DesignBrowserPlugin,
      InlineCard: DesignBrowserInlineCard,
      commands: [{
        id: 'designBrowser.open-panel',
        titleKey: 'workbenchShell.ambient.designBrowser',
        fallbackTitle: '打开 RTL Design Browser',
        slashCommand: 'browser',
        keywords: ['rtl', 'design', 'browser', '结构', '实例'],
        execute: ({ host, projectId }) => { host.openPluginPanel({ pluginId: BUILTIN_PLUGIN_IDS.designBrowser, projectId }) }
      }]
    },
    {
      manifest: {
        id: BUILTIN_PLUGIN_IDS.ipLibrary,
        version: '2.0.0',
        origin: 'builtin',
        scope: 'global',
        capabilities: ['side-panel', 'asset-provider'],
        titleKey: 'workbenchShell.rail.assetIp',
        descriptionKey: 'pluginsUi.descriptions.ipLibrary',
        icon: 'Boxes',
        defaultEnabled: true,
        order: 100
      },
      Panel: IpLibraryPluginPanel
    },
    {
      manifest: {
        id: BUILTIN_PLUGIN_IDS.processLibraries,
        version: '2.0.0',
        origin: 'builtin',
        scope: 'global',
        capabilities: ['side-panel', 'asset-provider'],
        titleKey: 'workbenchShell.rail.assetProcess',
        descriptionKey: 'pluginsUi.descriptions.processLibraries',
        icon: 'Factory',
        defaultEnabled: true,
        order: 110
      },
      Panel: ProcessLibrariesPluginPanel
    },
    {
      manifest: {
        id: BUILTIN_PLUGIN_IDS.knowledge,
        version: '2.0.0',
        origin: 'builtin',
        scope: 'global',
        capabilities: ['side-panel', 'asset-provider'],
        titleKey: 'workbenchShell.rail.assetKnowledge',
        descriptionKey: 'pluginsUi.descriptions.knowledge',
        icon: 'BookOpen',
        defaultEnabled: true,
        order: 120
      },
      Panel: KnowledgePluginPanel
    },
    {
      manifest: {
        id: BUILTIN_PLUGIN_IDS.scripts,
        version: '2.0.0',
        origin: 'builtin',
        scope: 'global',
        capabilities: ['side-panel', 'asset-provider'],
        titleKey: 'workbenchShell.rail.assetScripts',
        descriptionKey: 'pluginsUi.descriptions.scripts',
        icon: 'ScrollText',
        defaultEnabled: true,
        order: 130
      },
      Panel: ScriptsPluginPanel
    }
  ]
}

export function ensureBuiltinPlugins(): void {
  for (const plugin of createBuiltinPlugins()) {
    if (!pluginRegistry.has(plugin.manifest.id)) pluginRegistry.register(plugin)
  }
}
