export type ProjectModelRole =
  | 'REQ_SPEC' | 'ARCH' | 'RTL' | 'VERIF' | 'QA' | 'SYNTH'
  | 'ARCH_REVIEW' | 'RTL_REVIEW'
  | 'VERIF_PLANNING' | 'VERIF_W1' | 'VERIF_W2' | 'VERIF_W3'
  | 'VERIF_DIAGNOSTIC' | 'RTL_FIX' | 'MODULE_UT'

export interface ModelSelection {
  providerId: string
  modelId: string
}

export interface ProjectModelPolicy {
  version: 1
  assignments: Partial<Record<ProjectModelRole, ModelSelection>>
}

export const PROJECT_MODEL_ROLE_ORDER: readonly ProjectModelRole[] = [
  'REQ_SPEC', 'ARCH', 'RTL', 'VERIF', 'QA', 'SYNTH',
  'ARCH_REVIEW', 'RTL_REVIEW',
  'VERIF_PLANNING', 'VERIF_W1', 'VERIF_W2', 'VERIF_W3',
  'VERIF_DIAGNOSTIC', 'RTL_FIX', 'MODULE_UT'
]

export function emptyProjectModelPolicy(): ProjectModelPolicy {
  return { version: 1, assignments: {} }
}
