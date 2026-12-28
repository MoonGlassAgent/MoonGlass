export interface AppBootstrapState {
  ready: boolean
  stage: string
  edaReady: boolean
  agentReady: boolean
  host?: 'electron' | 'dsh'
  error?: string
}
