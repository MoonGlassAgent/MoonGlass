import type { Phase } from './types/moonglass'

export type AgentModelRole = Phase
  | 'ARCH_REVIEW'
  | 'RTL_REVIEW'
  | 'VERIF_PLANNING'
  | 'VERIF_W1'
  | 'VERIF_W2'
  | 'VERIF_W3'
  | 'VERIF_DIAGNOSTIC'
  | 'RTL_FIX'
  | 'MODULE_UT'

export interface ModelPolicySelection {
  providerId: string
  modelId: string
}

export interface ProjectModelPolicy {
  version: 1
  unifiedModel: ModelPolicySelection | null
  roles: Partial<Record<AgentModelRole, ModelPolicySelection>>
}

export const AGENT_MODEL_ROLES: readonly AgentModelRole[] = [
  'REQ_SPEC', 'ARCH', 'RTL', 'VERIF', 'QA', 'SYNTH',
  'ARCH_REVIEW', 'RTL_REVIEW', 'VERIF_PLANNING', 'VERIF_W1', 'VERIF_W2', 'VERIF_W3',
  'VERIF_DIAGNOSTIC', 'RTL_FIX', 'MODULE_UT'
] as const

const ROLE_SET = new Set<AgentModelRole>(AGENT_MODEL_ROLES)

function normalizeSelection(raw: unknown): ModelPolicySelection | null {
  if (raw === null || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  const providerId = typeof value.providerId === 'string' ? value.providerId.trim() : ''
  const modelId = typeof value.modelId === 'string' ? value.modelId.trim() : ''
  return providerId && modelId ? { providerId, modelId } : null
}

export function normalizeProjectModelPolicy(raw: unknown): ProjectModelPolicy {
  const value = raw !== null && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const roles: ProjectModelPolicy['roles'] = {}
  const rawRoles = value.roles !== null && typeof value.roles === 'object' ? value.roles as Record<string, unknown> : {}
  for (const [role, selection] of Object.entries(rawRoles)) {
    if (!ROLE_SET.has(role as AgentModelRole)) continue
    const normalized = normalizeSelection(selection)
    if (normalized) roles[role as AgentModelRole] = normalized
  }
  return { version: 1, unifiedModel: normalizeSelection(value.unifiedModel), roles }
}

export interface ModelPolicyProvider {
  id: string
  models: string[]
}

function usable(selection: ModelPolicySelection | null | undefined, providers: readonly ModelPolicyProvider[]): selection is ModelPolicySelection {
  return Boolean(selection && providers.some((provider) => provider.id === selection.providerId && provider.models.includes(selection.modelId)))
}

/** 角色覆盖 → 项目统一模型 → 会话现有选择 → 首个可用模型。 */
export function resolveProjectRoleModel(input: {
  policy: ProjectModelPolicy
  role: AgentModelRole
  providers: readonly ModelPolicyProvider[]
  fallback?: ModelPolicySelection | null
}): ModelPolicySelection | null {
  const roleSelection = input.policy.roles[input.role]
  if (usable(roleSelection, input.providers)) return roleSelection
  if (usable(input.policy.unifiedModel, input.providers)) return input.policy.unifiedModel
  if (usable(input.fallback, input.providers)) return input.fallback
  const provider = input.providers[0]
  return provider?.models[0] ? { providerId: provider.id, modelId: provider.models[0] } : null
}
