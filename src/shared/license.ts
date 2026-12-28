export const TRIAL_DURATION_DAYS = 45

export type CommercialLicensePlan = 'professional' | 'team' | 'enterprise'

export interface CommercialLicensePayload {
  licenseId: string
  product: 'moonglass-linux'
  plan: CommercialLicensePlan
  licensee: string
  seats: number
  issuedAt: string
  expiresAt: string
  installId?: string
}

export interface SignedCommercialLicense {
  format: 'moonglass-ed25519'
  version: 1
  payload: CommercialLicensePayload
  signature: string
}

export interface TrialGrantPayload {
  product: 'moonglass-linux'
  installId: string
  machineIdHash: string
  firstStartedAt: string
  trialExpiresAt: string
}

export interface SignedTrialGrant {
  format: 'moonglass-ed25519-trial'
  version: 1
  payload: TrialGrantPayload
  signature: string
}

export type LicenseAccessState = 'trial' | 'licensed' | 'expired' | 'clock-rollback' | 'invalid' | 'registration-required'

export interface LicenseStatus {
  canUse: boolean
  state: LicenseAccessState
  plan: 'trial' | CommercialLicensePlan
  installId: string
  trialStartedAt: string
  trialExpiresAt: string
  daysRemaining: number
  onlineActivationAvailable: boolean
  trialProtection: 'local' | 'server'
  licenseId?: string
  licensee?: string
  seats?: number
  licenseExpiresAt?: string
  detail?: string
}
