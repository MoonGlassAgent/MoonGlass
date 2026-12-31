export interface AppBootstrapState {
  ready: boolean
  stage: string
  edaReady: boolean
  agentReady: boolean
  serviceReady?: Record<string, boolean>
  host?: 'electron' | 'dsh'
  error?: string
}
