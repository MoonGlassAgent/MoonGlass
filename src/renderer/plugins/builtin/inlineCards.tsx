import { ArrowUpRight, CircuitBoard, Columns3, ShieldCheck } from 'lucide-react'
import { phaseLabel } from '../../i18n'
import { isValidPhase, parseEntityUri } from '@shared/plugin-contract'
import { useTranslation } from '../../i18n'
import type { PluginInlineCardProps } from '../types'
import { BUILTIN_PLUGIN_IDS } from './ids'

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function InlineCardShell({
  icon,
  title,
  buttonLabel,
  onOpen,
  children
}: {
  icon: React.ReactNode
  title: string
  buttonLabel: string
  onOpen: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div>
      <div className="flex items-center gap-2 text-xs font-semibold text-fg">
        <span className="text-accent">{icon}</span>
        <span>{title}</span>
      </div>
      <div className="mt-2 text-xs text-fg-secondary">{children}</div>
      <div className="mt-2.5 flex justify-end">
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent-solid px-2.5 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
        >
          <ArrowUpRight size={13} />
          {buttonLabel}
        </button>
      </div>
    </div>
  )
}

export function FlowBoardInlineCard({ payload, projectId, entityUri, host }: PluginInlineCardProps): React.JSX.Element {
  const { t } = useTranslation()
  const phaseRaw = str(payload.currentPhase) ?? str(payload.phase)
  const phaseLabelText = phaseRaw && isValidPhase(phaseRaw) ? phaseLabel(phaseRaw) : phaseRaw
  const completed = num(payload.completedPhases)
  const total = num(payload.totalPhases)
  const gatePassed = num(payload.gatePassed)
  const gateTotal = num(payload.gateTotal)
  const blocked = num(payload.blockedCount) ?? num(payload.blocked)
  const pending = num(payload.pendingCount) ?? num(payload.pending)
  const summary = str(payload.summary)
  const parsedUri = entityUri ? parseEntityUri(entityUri) : null
  const taskId = str(payload.taskId) ?? (parsedUri?.kind === 'board-task' ? parsedUri.path : undefined)

  return (
    <InlineCardShell
      icon={<Columns3 size={15} />}
      title={t('stage4.inlineCard.flowTitle')}
      buttonLabel={t('stage4.inlineCard.flowOpen')}
      onOpen={() => {
        if (entityUri && host.openEntityUri(entityUri)) return
        host.openPluginPanel({
          pluginId: BUILTIN_PLUGIN_IDS.flowBoard,
          projectId: projectId ?? undefined,
          params: { ...(taskId ? { taskId } : {}), revealNonce: Date.now() }
        })
      }}
    >
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {phaseLabelText && <span>{t('stage4.inlineCard.currentPhase')}: <strong className="text-fg">{phaseLabelText}</strong></span>}
        {completed !== undefined && <span>{t('stage4.inlineCard.completedPhases')}: <strong className="text-fg">{completed}{total !== undefined ? `/${total}` : ''}</strong></span>}
        {gatePassed !== undefined && <span>{t('stage4.inlineCard.gateProgress')}: <strong className="text-fg">{gatePassed}{gateTotal !== undefined ? `/${gateTotal}` : ''}</strong></span>}
        {blocked !== undefined && <span>{t('stage4.inlineCard.blockedTasks')}: <strong className={blocked > 0 ? 'text-danger' : 'text-fg'}>{blocked}</strong></span>}
        {pending !== undefined && <span>{t('stage4.inlineCard.pendingTasks')}: <strong className="text-fg">{pending}</strong></span>}
      </div>
      {summary && <p className="mt-1.5 text-[11px] text-muted">{summary}</p>}
    </InlineCardShell>
  )
}

export function VerifPostureInlineCard({ payload, projectId, entityUri, host }: PluginInlineCardProps): React.JSX.Element {
  const { t } = useTranslation()
  const status = str(payload.signoffStatus) ?? str(payload.closureStatus) ?? str(payload.status)
  const coverage = str(payload.coverage) ?? str(payload.coveragePercent)
    ?? (num(payload.closurePercent) !== undefined ? `${Math.round(num(payload.closurePercent)!)}%` : undefined)
  const rawBlockers = payload.blockers ?? payload.topBlockers
  const blockers = Array.isArray(rawBlockers) ? rawBlockers.map((item) => typeof item === 'string' ? item : str((item as Record<string, unknown>)?.title)).filter((item): item is string => Boolean(item)).slice(0, 3) : []
  const summary = str(payload.summary) ?? str(payload.headline)

  return (
    <InlineCardShell
      icon={<ShieldCheck size={15} />}
      title={t('stage4.inlineCard.postureTitle')}
      buttonLabel={t('stage4.inlineCard.postureOpen')}
      onOpen={() => {
        if (entityUri && host.openEntityUri(entityUri)) return
        host.openPluginPanel({
          pluginId: BUILTIN_PLUGIN_IDS.verifPosture,
          projectId: projectId ?? undefined,
          params: { ...(str(payload.tab) ? { tab: str(payload.tab) } : {}) }
        })
      }}
    >
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {status && <span>{t('stage4.inlineCard.signoffStatus')}: <strong className="text-fg">{status}</strong></span>}
        {coverage && <span>{t('stage4.inlineCard.coverage')}: <strong className="text-fg">{coverage}</strong></span>}
      </div>
      {blockers.length > 0 && (
        <div className="mt-1.5">
          <span className="text-[11px] text-muted">{t('stage4.inlineCard.topBlockers')}:</span>
          <ul className="mt-0.5 list-inside list-disc space-y-0.5 text-[11px] text-fg-secondary">
            {blockers.map((item, index) => <li key={`${item}-${index}`} className="truncate">{item}</li>)}
          </ul>
        </div>
      )}
      {summary && <p className="mt-1.5 text-[11px] text-muted">{summary}</p>}
    </InlineCardShell>
  )
}

export function DesignBrowserInlineCard({ payload, projectId, entityUri, host }: PluginInlineCardProps): React.JSX.Element {
  const { t } = useTranslation()
  const parsedUri = entityUri ? parseEntityUri(entityUri) : null
  const moduleName = str(payload.moduleName) ?? str(payload.module)
  const instancePath = str(payload.instancePath) ?? str(payload.instance) ?? (parsedUri?.kind === 'rtl-instance' ? parsedUri.path : undefined)
  const signalName = str(payload.signalName) ?? str(payload.signal) ?? (parsedUri?.kind === 'rtl-signal' ? parsedUri.path : undefined)
  const summary = str(payload.summary)

  return (
    <InlineCardShell
      icon={<CircuitBoard size={15} />}
      title={t('stage4.inlineCard.designTitle')}
      buttonLabel={t('stage4.inlineCard.designOpen')}
      onOpen={() => {
        if (entityUri && host.openEntityUri(entityUri)) return
        host.openPluginPanel({
          pluginId: BUILTIN_PLUGIN_IDS.designBrowser,
          projectId: projectId ?? undefined,
          params: {
            ...(instancePath ? { instancePath } : {}),
            ...(signalName ? { signalName } : {}),
            revealNonce: Date.now()
          }
        })
      }}
    >
      <div className="space-y-1 font-mono text-[11px]">
        {moduleName && <div>{t('stage4.inlineCard.module')}: <strong className="text-fg">{moduleName}</strong></div>}
        {instancePath && <div className="break-all">{t('stage4.inlineCard.instance')}: <strong className="text-accent">{instancePath}</strong></div>}
        {signalName && <div className="break-all">{t('stage4.inlineCard.signal')}: <strong className="text-accent">{signalName}</strong></div>}
      </div>
      {summary && <p className="mt-1.5 font-sans text-[11px] text-muted">{summary}</p>}
    </InlineCardShell>
  )
}
