/**
 * 路由定义（TanStack Router，代码式路由）
 * Stage 3：根壳统一为 WorkbenchShell；项目/欢迎/通用助手在壳内切换，旧专业页路由重定向到右侧插件画布。
 */

import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent
} from '@tanstack/react-router'
import { WorkbenchShell } from './layouts/WorkbenchShell'
import { ConversationStage } from './components/shell/ConversationStage'

const DesignBrowserPage = lazyRouteComponent(() => import('./pages/DesignBrowserPage'), 'DesignBrowserPage')
const VerificationPosturePage = lazyRouteComponent(() => import('./pages/VerificationPosturePage'), 'VerificationPosturePage')
const ProjectDashboardPage = lazyRouteComponent(() => import('./pages/ProjectDashboardPage'), 'ProjectDashboardPage')
const BoardPage = lazyRouteComponent(() => import('./pages/BoardPage'), 'BoardPage')
const IpLibraryPage = lazyRouteComponent(() => import('./pages/IpLibraryPage'), 'IpLibraryPage')
const ProcessLibrariesPage = lazyRouteComponent(() => import('./pages/ProcessLibrariesPage'), 'ProcessLibrariesPage')
const ScriptsPage = lazyRouteComponent(() => import('./pages/ScriptsPage'), 'ScriptsPage')
const KnowledgePage = lazyRouteComponent(() => import('./pages/KnowledgePage'), 'KnowledgePage')
const SettingsPage = lazyRouteComponent(() => import('./pages/SettingsPage'), 'SettingsPage')
const InformationPage = lazyRouteComponent(() => import('./pages/InformationPage'), 'InformationPage')

const rootRoute = createRootRoute({
  component: WorkbenchShell
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: ConversationStage
})

const projectsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/projects',
  component: ConversationStage
})

const workspaceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/workspace/$projectId',
  component: ConversationStage
})

const designBrowserRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/design-browser/$projectId',
  component: DesignBrowserPage
})

const verificationPostureRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/verification-posture/$projectId',
  component: VerificationPosturePage
})

const projectDashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/project-dashboard/$projectId',
  component: ProjectDashboardPage
})

const boardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/board/$projectId',
  component: BoardPage
})

const ipLibraryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ip-library',
  component: IpLibraryPage
})

const processLibrariesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/process-libraries',
  component: ProcessLibrariesPage
})

const scriptsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/scripts',
  component: ScriptsPage
})

const knowledgeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/knowledge',
  component: KnowledgePage
})

const piChatRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/pi-chat',
  component: ConversationStage
})

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  component: SettingsPage
})

const informationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/information',
  component: InformationPage
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  projectsRoute,
  workspaceRoute,
  designBrowserRoute,
  verificationPostureRoute,
  projectDashboardRoute,
  boardRoute,
  ipLibraryRoute,
  processLibrariesRoute,
  scriptsRoute,
  knowledgeRoute,
  piChatRoute,
  settingsRoute,
  informationRoute
])

export const router = createRouter({ routeTree, history: createHashHistory() })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
