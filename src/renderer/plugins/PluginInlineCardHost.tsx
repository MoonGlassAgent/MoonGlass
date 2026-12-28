import { useCallback, useContext, useMemo, useSyncExternalStore } from 'react'
import { ExternalLink, LayoutPanelTop } from 'lucide-react'
import { parseEntityUri, type PluginUiPresentEvent } from '@shared/plugin-contract'
import { useTranslation } from '../i18n'
import { createNoopPluginHostBridge, type PluginHostBridge } from './hostBridge'
import { pluginRegistry } from './registry'
import { isPluginEnabled, usePluginConfigStore } from '../store/pluginConfigStore'
import { WorkbenchShellContext } from '../components/shell/workbenchShellContext'

export interface PluginInlineCardHostProps {
  event: PluginUiPresentEvent
  host?: PluginHostBridge
}

/** 从 PluginUiPresentEvent 提取右侧画布定位参数（合并精简 cardPayload 中的字符串定位字段） */
export function buildPresentPanelParams(event: PluginUiPresentEvent): Record<string, unknown> {
  const params: Record<string, unknown> = {}
  if (event.cardPayload) {
    for (const key of ['path', 'taskId', 'instancePath', 'signalName', 'blockerId', 'caseId', 'tab']) {
      const value = event.cardPayload[key]
      if (typeof value === 'string' && value.trim()) params[key] = value
    }
  }
  if (event.entityUri) {
    params.entityUri = event.entityUri
    const parsed = parseEntityUri(event.entityUri)
    if (parsed) {
      if (parsed.kind === 'board-task') params.taskId = parsed.path
      if (parsed.kind === 'rtl-instance') params.instancePath = parsed.path
      if (parsed.kind === 'verif-blocker') params.blockerId = parsed.path
      if (parsed.kind === 'verif-case') params.caseId = parsed.path
    }
  }
  params.revealNonce = event.timestamp
  return params
}

export function PluginInlineCardHost({ event, host: hostProp }: PluginInlineCardHostProps): React.JSX.Element {
  const { t } = useTranslation()
  const shell = useContext(WorkbenchShellContext)
  const fallbackHost = useMemo(() => createNoopPluginHostBridge(), [])
  const host = hostProp ?? shell?.hostBridge ?? fallbackHost
  const pluginConfig = usePluginConfigStore((state) => state.config)
  const registryVersion = useSyncExternalStore(
    useCallback((listener) => pluginRegistry.subscribe(listener), []),
    useCallback(() => pluginRegistry.getVersion(), [])
  )
  void registryVersion

  const plugin = pluginRegistry.get(event.pluginId)
  const enabled = plugin ? isPluginEnabled(plugin.manifest, pluginConfig) : false
  const InlineCard = enabled ? plugin?.InlineCard : undefined
  const title = plugin
    ? (plugin.manifest.fallbackTitle ?? plugin.manifest.titleKey)
    : event.pluginId
  const canOpenPanel = Boolean(plugin?.Panel && enabled)
  const panelParams = buildPresentPanelParams(event)

  const openPanel = (): void => {
    if (!canOpenPanel) return
    if (event.entityUri && host.openEntityUri(event.entityUri)) return
    host.openPluginPanel({
      pluginId: event.pluginId,
      projectId: plugin?.manifest.scope === 'global' ? null : event.projectId,
      params: panelParams
    })
  }

  return (
    <section
      data-plugin-inline-card={event.pluginId}
      className="w-full max-w-2xl self-start rounded-xl border border-line bg-surface p-3 shadow-sm"
    >
      {InlineCard ? (
        <InlineCard
          cardType={event.cardType}
          payload={event.cardPayload ?? {}}
          projectId={event.projectId || null}
          entityUri={event.entityUri}
          host={host}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <LayoutPanelTop size={15} className="text-accent" />
          <span className="font-medium text-fg">{title}</span>
          <span className="text-muted">{t('stage4.inlineCard.fallbackSummary')}</span>
        </div>
      )}
      {canOpenPanel && !InlineCard && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={openPanel}
            className="inline-flex items-center gap-1 rounded-lg bg-accent-solid px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
          >
            <ExternalLink size={12} />
            {t('stage4.inlineCard.openPanel')}
          </button>
        </div>
      )}
    </section>
  )
}
