export const BUILTIN_PLUGIN_IDS = {
  files: 'builtin.files',
  designBrowser: 'builtin.design-browser',
  verifPosture: 'builtin.verif-posture',
  flowBoard: 'builtin.flow-board',
  projectDashboard: 'builtin.project-dashboard',
  verifRun: 'builtin.verif-run',
  ipLibrary: 'builtin.ip-library',
  processLibraries: 'builtin.process-libraries',
  knowledge: 'builtin.knowledge',
  scripts: 'builtin.scripts'
} as const

export type BuiltinPluginId = (typeof BUILTIN_PLUGIN_IDS)[keyof typeof BUILTIN_PLUGIN_IDS]

export const PROJECT_BUILTIN_PLUGIN_IDS: readonly BuiltinPluginId[] = [
  BUILTIN_PLUGIN_IDS.files,
  BUILTIN_PLUGIN_IDS.verifRun,
  BUILTIN_PLUGIN_IDS.flowBoard,
  BUILTIN_PLUGIN_IDS.projectDashboard,
  BUILTIN_PLUGIN_IDS.verifPosture,
  BUILTIN_PLUGIN_IDS.designBrowser
]

export const GLOBAL_ASSET_PLUGIN_IDS: readonly BuiltinPluginId[] = [
  BUILTIN_PLUGIN_IDS.ipLibrary,
  BUILTIN_PLUGIN_IDS.processLibraries,
  BUILTIN_PLUGIN_IDS.knowledge,
  BUILTIN_PLUGIN_IDS.scripts
]

export const SHELL_PLUGIN_IDS = {
  files: BUILTIN_PLUGIN_IDS.files,
  verifRun: BUILTIN_PLUGIN_IDS.verifRun,
  flowBoard: BUILTIN_PLUGIN_IDS.flowBoard,
  projectDashboard: BUILTIN_PLUGIN_IDS.projectDashboard,
  verifPosture: BUILTIN_PLUGIN_IDS.verifPosture,
  designBrowser: BUILTIN_PLUGIN_IDS.designBrowser
} as const

export const SHELL_PLUGIN_ID_SET: ReadonlySet<string> = new Set(PROJECT_BUILTIN_PLUGIN_IDS)

export const PROJECT_LEGACY_PLUGIN_ROUTES: Readonly<Record<string, BuiltinPluginId>> = {
  '/board/$projectId': BUILTIN_PLUGIN_IDS.flowBoard,
  '/project-dashboard/$projectId': BUILTIN_PLUGIN_IDS.projectDashboard,
  '/verification-posture/$projectId': BUILTIN_PLUGIN_IDS.verifPosture,
  '/design-browser/$projectId': BUILTIN_PLUGIN_IDS.designBrowser
}

export const GLOBAL_LEGACY_PLUGIN_ROUTES: Readonly<Record<string, BuiltinPluginId>> = {
  '/ip-library': BUILTIN_PLUGIN_IDS.ipLibrary,
  '/process-libraries': BUILTIN_PLUGIN_IDS.processLibraries,
  '/knowledge': BUILTIN_PLUGIN_IDS.knowledge,
  '/scripts': BUILTIN_PLUGIN_IDS.scripts
}
