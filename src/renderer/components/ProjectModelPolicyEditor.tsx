import { AGENT_MODEL_ROLES, type AgentModelRole, type ModelPolicySelection, type ProjectModelPolicy } from '@shared/model-policy'
import type { LlmProviderConfig } from '@shared/types'
import { useTranslation, type MessageKey } from '../i18n'

function encode(selection: ModelPolicySelection | null | undefined): string {
  return selection ? `${selection.providerId}/${selection.modelId}` : ''
}

function decode(value: string): ModelPolicySelection | null {
  const separator = value.indexOf('/')
  return separator > 0 ? { providerId: value.slice(0, separator), modelId: value.slice(separator + 1) } : null
}

export function ProjectModelPolicyEditor({ policy, providers, onChange }: {
  policy: ProjectModelPolicy
  providers: LlmProviderConfig[]
  onChange: (policy: ProjectModelPolicy) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const options = providers.flatMap((provider) => provider.models.map((modelId) => ({ value: `${provider.id}/${modelId}`, label: `${provider.name} / ${modelId}` })))
  const setUnified = (value: string): void => onChange({ ...policy, unifiedModel: decode(value) })
  const setRole = (role: AgentModelRole, value: string): void => {
    const roles = { ...policy.roles }
    const selection = decode(value)
    if (selection) roles[role] = selection
    else delete roles[role]
    onChange({ ...policy, roles })
  }

  return <div className="mt-4 rounded-md border border-zinc-200 bg-zinc-50 p-3">
    <h3 className="text-xs font-semibold text-zinc-800">{t('projects.modelPolicy.title')}</h3>
    <p className="mt-1 text-[11px] leading-5 text-zinc-500">{t('projects.modelPolicy.hint')}</p>
    <label className="mt-3 block text-xs font-medium text-zinc-600">{t('projects.modelPolicy.unified')}</label>
    <select value={encode(policy.unifiedModel)} onChange={(event) => setUnified(event.target.value)} className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-xs">
      <option value="">{t('projects.modelPolicy.inheritSession')}</option>
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
      {AGENT_MODEL_ROLES.map((role) => <label key={role} className="block text-[11px] font-medium text-zinc-600">
        {t(`projects.modelPolicy.roles.${role}` as MessageKey)}
        <select value={encode(policy.roles[role])} onChange={(event) => setRole(role, event.target.value)} className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-[11px] font-normal">
          <option value="">{t('projects.modelPolicy.inheritUnified')}</option>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>)}
    </div>
  </div>
}
