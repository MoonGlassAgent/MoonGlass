import { createElement, lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { PHASE_ORDER, type Phase } from '@shared/types'
import { t } from '../../i18n'
import type { PluginPanelProps, RegisteredUiPlugin } from '../types'
import { pluginRegistry } from '../registry'
import { DesignBrowserInlineCard, FlowBoardInlineCard, VerifPostureInlineCard } from './inlineCards'

const LazyFilesPanel = lazy(() => import('./FilesPlugin').then((module) => ({ default: module.FilesPluginPanel })))
const LazyVerifRunPanel = lazy(() => import('./VerifRunPlugin').then((module) => ({ default: module.VerifRunPluginPanel })))
const LazyFlowBoardPanel = lazy(() => import('./FlowBoardPlugin').then((module) => ({ default: module.FlowBoardPlugin })))
const LazyProjectDashboardPanel = lazy(() => import('./ProjectDashboardPlugin').then((module) => ({ default: module.ProjectDashboardPlugin })))
const LazyVerificationPosturePanel = lazy(() => import('./VerificationPosturePlugin').then((module) => ({ default: module.VerificationPosturePlugin })))
const LazyDesignBrowserPanel = lazy(() => import('./DesignBrowserPlugin').then((module) => ({ default: module.DesignBrowserPlugin })))
const LazyIpLibraryPanel = lazy(() => import('./GlobalAssetPlugins').then((module) => ({ default: module.IpLibraryPluginPanel })))
const LazyProcessLibrariesPanel = lazy(() => import('./GlobalAssetPlugins').then((module) => ({ default: module.ProcessLibrariesPluginPanel })))
const LazyKnowledgePanel = lazy(() => import('./GlobalAssetPlugins').then((module) => ({ default: module.KnowledgePluginPanel })))
const LazyScriptsPanel = lazy(() => import('./GlobalAssetPlugins').then((module) => ({ default: module.ScriptsPluginPanel })))

function withPanelSuspense(component: LazyExoticComponent<ComponentType<PluginPanelProps>>): ComponentType<PluginPanelProps> {
  return function BuiltinPanelBoundary(props: PluginPanelProps): React.JSX.Element {
    return createElement(
      Suspense,
      { fallback: createElement('div', { className: 'flex h-full items-center justify-center p-6 text-xs text-muted' }, t('common.loading')) },
      createElement(component, props)
    )
  }
}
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
      Panel: withPanelSuspense(LazyFilesPanel),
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
      Panel: withPanelSuspense(LazyVerifRunPanel),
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
      Panel: withPanelSuspense(LazyFlowBoardPanel),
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
      Panel: withPanelSuspense(LazyProjectDashboardPanel),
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
      Panel: withPanelSuspense(LazyVerificationPosturePanel),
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
      Panel: withPanelSuspense(LazyDesignBrowserPanel),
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
      Panel: withPanelSuspense(LazyIpLibraryPanel)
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
      Panel: withPanelSuspense(LazyProcessLibrariesPanel)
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
      Panel: withPanelSuspense(LazyKnowledgePanel)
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
      Panel: withPanelSuspense(LazyScriptsPanel)
    }
  ]
}

export function ensureBuiltinPlugins(): void {
  for (const plugin of createBuiltinPlugins()) {
    if (!pluginRegistry.has(plugin.manifest.id)) pluginRegistry.register(plugin)
  }
}
