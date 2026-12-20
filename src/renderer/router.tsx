/**
 * 路由定义（TanStack Router，代码式路由）
 */

import {
  createRootRoute,
  createRoute,
  createRouter,
  createHashHistory,
  lazyRouteComponent,
  redirect
} from '@tanstack/react-router'
import { AppLayout } from './layouts/AppLayout'
import { ProjectsPage } from './pages/ProjectsPage'

const WorkspacePage = lazyRouteComponent(() => import('./pages/WorkspacePage'), 'WorkspacePage')
const IntegrationProjectPage = lazyRouteComponent(() => import('./pages/IntegrationProjectPage'), 'IntegrationProjectPage')
const BoardPage = lazyRouteComponent(() => import('./pages/BoardPage'), 'BoardPage')
const ProjectDashboardPage = lazyRouteComponent(() => import('./pages/ProjectDashboardPage'), 'ProjectDashboardPage')
const DesignBrowserPage = lazyRouteComponent(() => import('./pages/DesignBrowserPage'), 'DesignBrowserPage')
const VerificationPosturePage = lazyRouteComponent(() => import('./pages/VerificationPosturePage'), 'VerificationPosturePage')
const IpLibraryPage = lazyRouteComponent(() => import('./pages/IpLibraryPage'), 'IpLibraryPage')
const ProcessLibrariesPage = lazyRouteComponent(() => import('./pages/ProcessLibrariesPage'), 'ProcessLibrariesPage')
const ScriptsPage = lazyRouteComponent(() => import('./pages/ScriptsPage'), 'ScriptsPage')
const KnowledgePage = lazyRouteComponent(() => import('./pages/KnowledgePage'), 'KnowledgePage')
const PiChatPage = lazyRouteComponent(() => import('./pages/PiChatPage'), 'PiChatPage')
const SettingsPage = lazyRouteComponent(() => import('./pages/SettingsPage'), 'SettingsPage')
const InformationPage = lazyRouteComponent(() => import('./pages/InformationPage'), 'InformationPage')

const rootRoute = createRootRoute({
  component: AppLayout
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/projects' })
  },
  component: () => null
})

const projectsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/projects',
  component: ProjectsPage
})

const workspaceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/workspace/$projectId',
  component: WorkspacePage
})

const integrationProjectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/integration/$projectId',
  component: IntegrationProjectPage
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

const boardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/board/$projectId',
  component: BoardPage
})

const projectDashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard/$projectId',
  component: ProjectDashboardPage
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
  component: PiChatPage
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
  integrationProjectRoute,
  boardRoute,
  projectDashboardRoute,
  designBrowserRoute,
  verificationPostureRoute,
  ipLibraryRoute,
  processLibrariesRoute,
  scriptsRoute,
  knowledgeRoute,
  piChatRoute,
  settingsRoute,
  informationRoute
])

// file:// 加载的 Electron 页面 pathname 是磁盘路径，browser history 无法匹配 '/' 等路由
// （表现为启动后 Not Found）；hash history 以 index.html#/projects 形式工作，与加载方式无关。
export const router = createRouter({ routeTree, history: createHashHistory() })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
