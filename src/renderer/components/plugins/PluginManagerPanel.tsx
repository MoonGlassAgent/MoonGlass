import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, FolderInput, Lock, RotateCcw, Trash2 } from 'lucide-react'
import { PHASE_ORDER, type Phase } from '@shared/types'
import { DEFAULT_WORKFLOW_PACK_ID, createBuiltinWorkflowPacks, type WorkflowPackDefinition } from '@shared/workflow-pack'
import type {
  ExternalPluginRecord,
  ExternalPluginRuntimeStatus,
  MoonGlassPluginManifest,
  PluginLicenseTier
} from '@shared/plugin-contract'
import { phaseLabel, useTranslation, type MessageKey } from '../../i18n'
import { usePluginConfigStore, isPluginEnabled, resolveStagePresetPluginIds, sortPluginsByConfig } from '../../store/pluginConfigStore'
import { pluginRegistry } from '../../plugins/registry'
import { PluginIcon } from '../../plugins/pluginIcon'
import { resolvePluginTitle } from '../shell/shell-utils'

function resolveDescription(manifest: MoonGlassPluginManifest): string | undefined {
  if (!manifest.descriptionKey) return manifest.fallbackDescription
  const resolved = resolvePluginTitle(manifest.descriptionKey, manifest.fallbackDescription)
  return resolved === manifest.descriptionKey ? manifest.fallbackDescription : resolved
}

const EXTERNAL_STATUS_KEYS: Record<ExternalPluginRuntimeStatus, MessageKey> = {
  idle: 'pluginsUi.externalStatus.idle',
  running: 'pluginsUi.externalStatus.running',
  error: 'pluginsUi.externalStatus.error',
  disabled: 'pluginsUi.externalStatus.disabled',
  'license-blocked': 'pluginsUi.externalStatus.license-blocked'
}

const EXTERNAL_STATUS_DOT_CLASS: Record<ExternalPluginRuntimeStatus, string> = {
  idle: 'bg-sky-500',
  running: 'bg-emerald-500',
  error: 'bg-red-500',
  disabled: 'bg-zinc-400',
  'license-blocked': 'bg-amber-500'
}

const EXTERNAL_TIER_KEYS: Record<PluginLicenseTier, MessageKey> = {
  community: 'pluginsUi.licenseTier.community',
  pro: 'pluginsUi.licenseTier.pro',
  enterprise: 'pluginsUi.licenseTier.enterprise'
}

export function PluginManagerPanel(): React.JSX.Element {
  const { t } = useTranslation()
  const config = usePluginConfigStore((state) => state.config)
  const error = usePluginConfigStore((state) => state.error)
  const setEnabled = usePluginConfigStore((state) => state.setEnabled)
  const updateOrder = usePluginConfigStore((state) => state.updateOrder)
  const setStagePreset = usePluginConfigStore((state) => state.setStagePreset)
  const [workflowPacks, setWorkflowPacks] = useState<WorkflowPackDefinition[]>(() => createBuiltinWorkflowPacks())
  const [workflowPackError, setWorkflowPackError] = useState<string | null>(null)
  const [externalRecords, setExternalRecords] = useState<ExternalPluginRecord[]>([])
  const [externalError, setExternalError] = useState<string | null>(null)
  const [externalBusy, setExternalBusy] = useState<string | null>(null)
  const [expandedLogs, setExpandedLogs] = useState<Record<string, string[]>>({})
  const [confirmUninstallId, setConfirmUninstallId] = useState<string | null>(null)
  const registryVersion = useSyncExternalStore(
    useCallback((listener: () => void) => pluginRegistry.subscribe(listener), []),
    useCallback(() => pluginRegistry.getVersion(), [])
  )

  const projectPlugins = useMemo(() => {
    void registryVersion
    return sortPluginsByConfig(pluginRegistry.listByScope('project'), config)
  }, [config, registryVersion])
  const globalPlugins = useMemo(() => {
    void registryVersion
    return sortPluginsByConfig(pluginRegistry.listByScope('global'), config)
  }, [config, registryVersion])

  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.moonglass?.plugin : undefined
    if (!api || typeof api.listWorkflowPacks !== 'function') return
    let active = true
    void api.listWorkflowPacks().then((packs) => {
      if (active && Array.isArray(packs)) setWorkflowPacks(packs)
    }).catch((reason: unknown) => {
      if (active) setWorkflowPackError(reason instanceof Error ? reason.message : String(reason))
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.moonglass?.plugin : undefined
    if (!api || typeof api.listExternal !== 'function') return undefined
    let active = true
    void api.listExternal().then((records) => {
      if (active) setExternalRecords(records)
    }).catch((reason: unknown) => {
      if (active) setExternalError(reason instanceof Error ? reason.message : String(reason))
    })
    const off = api.onExternalChanged((records) => {
      if (active) setExternalRecords(records)
    })
    return () => {
      active = false
      off()
    }
  }, [])

  const importExternalPlugin = async (): Promise<void> => {
    const api = window.moonglass?.plugin
    if (!api || externalBusy) return
    setExternalBusy('import')
    setExternalError(null)
    try {
      const dir = await api.chooseInstallDir()
      if (!dir) return
      await api.installFromDir(dir)
      setExternalRecords(await api.listExternal())
    } catch (reason) {
      setExternalError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setExternalBusy(null)
    }
  }

  const toggleExternalEnabled = async (record: ExternalPluginRecord): Promise<void> => {
    const id = record.manifest.id
    setExternalBusy(id)
    try {
      await setEnabled(id, !record.enabled)
      setExternalRecords(await window.moonglass.plugin.listExternal())
    } finally {
      setExternalBusy(null)
    }
  }

  const toggleExternalLogs = async (id: string): Promise<void> => {
    if (Object.prototype.hasOwnProperty.call(expandedLogs, id)) {
      setExpandedLogs((current) => {
        const next = { ...current }
        delete next[id]
        return next
      })
      return
    }
    try {
      const logs = await window.moonglass.plugin.getLogs(id)
      setExpandedLogs((current) => ({ ...current, [id]: logs }))
    } catch (reason) {
      setExternalError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  const uninstallExternalPlugin = async (id: string): Promise<void> => {
    if (confirmUninstallId !== id) {
      setConfirmUninstallId(id)
      return
    }
    setExternalBusy(id)
    try {
      await window.moonglass.plugin.uninstall(id)
      setConfirmUninstallId(null)
      setExternalRecords(await window.moonglass.plugin.listExternal())
    } catch (reason) {
      setExternalError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setExternalBusy(null)
    }
  }

  const moveProjectPlugin = (pluginId: string, direction: -1 | 1): void => {
    const ids = projectPlugins.map((plugin) => plugin.manifest.id)
    const index = ids.indexOf(pluginId)
    const target = index + direction
    if (index < 0 || target < 0 || target >= ids.length) return
    const next = [...ids]
    ;[next[index], next[target]] = [next[target], next[index]]
    void updateOrder(next)
  }

  const togglePresetPlugin = (phase: Phase, pluginId: string): void => {
    const current = resolveStagePresetPluginIds(phase, projectPlugins, config)
    const next = current.includes(pluginId)
      ? current.filter((id) => id !== pluginId)
      : [...current, pluginId]
    void setStagePreset(phase, next)
  }

  const renderPluginRow = (plugin: (typeof projectPlugins)[number]): React.JSX.Element => {
    const manifest = plugin.manifest
    const core = manifest.removable === false
    const enabled = isPluginEnabled(manifest, config)
    const sortIndex = projectPlugins.findIndex((item) => item.manifest.id === manifest.id)
    const label = resolvePluginTitle(manifest.titleKey, manifest.fallbackTitle)
    return (
      <div key={manifest.id} className="rounded-xl border border-line bg-canvas p-3" data-testid={`plugin-row-${manifest.id}`}>
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <PluginIcon name={manifest.icon} size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold text-fg">{label}</h4>
              <span className="font-mono text-[10px] text-faint">{manifest.id}</span>
            </div>
            <p className="mt-1 text-xs leading-5 text-muted">{resolveDescription(manifest)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
              {manifest.capabilities.map((capability) => (
                <span key={capability} className="rounded bg-surface px-1.5 py-0.5 font-mono text-muted ring-1 ring-line">
                  {t(`pluginsUi.capabilities.${capability}`)}
                </span>
              ))}
              {manifest.recommendedPhases && (
                <span className="text-faint">
                  {t('pluginsUi.recommendedPhases')}: {manifest.recommendedPhases.map((phase) => phaseLabel(phase)).join(' · ')}
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {manifest.scope === 'project' && (
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={sortIndex <= 0}
                  onClick={() => moveProjectPlugin(manifest.id, -1)}
                  title={t('pluginsUi.moveUp')}
                  aria-label={`${t('pluginsUi.moveUp')} ${label}`}
                  className="flex size-7 items-center justify-center rounded-lg border border-line text-muted hover:bg-hover disabled:opacity-30"
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  disabled={sortIndex < 0 || sortIndex >= projectPlugins.length - 1}
                  onClick={() => moveProjectPlugin(manifest.id, 1)}
                  title={t('pluginsUi.moveDown')}
                  aria-label={`${t('pluginsUi.moveDown')} ${label}`}
                  className="flex size-7 items-center justify-center rounded-lg border border-line text-muted hover:bg-hover disabled:opacity-30"
                >
                  <ArrowDown size={13} />
                </button>
              </div>
            )}
            {core ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-1 text-[11px] text-muted ring-1 ring-line">
                <Lock size={11} />
                {t('pluginsUi.coreRequired')}
              </span>
            ) : (
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label={`${t('pluginsUi.enabled')} ${label}`}
                onClick={() => void setEnabled(manifest.id, !enabled)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${enabled ? 'bg-accent' : 'bg-line-strong'}`}
              >
                <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform ${enabled ? 'left-[22px]' : 'left-0.5'}`} />
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 text-fg" data-testid="plugin-manager-panel">
      {error && <p className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>}

      <section className="space-y-2.5">
        <div>
          <h3 className="text-sm font-semibold text-fg">{t('pluginsUi.projectGroup')}</h3>
          <p className="text-xs text-muted">{t('pluginsUi.orderHint')}</p>
        </div>
        {projectPlugins.map(renderPluginRow)}
      </section>

      <section className="space-y-2.5">
        <h3 className="text-sm font-semibold text-fg">{t('pluginsUi.globalGroup')}</h3>
        {globalPlugins.map(renderPluginRow)}
      </section>

      <section className="space-y-2.5" data-testid="workflow-packs-section">
        <div>
          <h3 className="text-sm font-semibold text-fg">{t('pluginsUi.workflowPacksGroup')}</h3>
          <p className="text-xs text-muted">{t('pluginsUi.workflowPacksHint')}</p>
        </div>
        {workflowPackError && <p className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-xs text-danger">{workflowPackError}</p>}
        {workflowPacks.map((pack) => {
          const packDescription = pack.descriptionKey
            ? resolvePluginTitle(pack.descriptionKey, pack.fallbackDescription)
            : pack.fallbackDescription
          return (
            <div key={pack.id} className="rounded-xl border border-line bg-canvas p-3" data-testid={`workflow-pack-card-${pack.id}`}>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-semibold text-fg">{resolvePluginTitle(pack.nameKey, pack.fallbackName)}</h4>
                <span className="font-mono text-[10px] text-faint">{pack.id}</span>
                <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted ring-1 ring-line">v{pack.version}</span>
                {pack.id === DEFAULT_WORKFLOW_PACK_ID && (
                  <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent">{t('pluginsUi.workflowPackDefaultTag')}</span>
                )}
              </div>
              {packDescription && <p className="mt-1 text-xs leading-5 text-muted">{packDescription}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
                <span>{t('pluginsUi.workflowPackPhases')}: <span className="font-mono text-fg-secondary">{pack.phases.join(' → ')}</span></span>
                <span>{t('pluginsUi.workflowPackInitialPhase')}: <span className="font-mono text-fg-secondary">{pack.initialPhase}</span></span>
                <span>{t('pluginsUi.workflowPackGateCount', { count: pack.gateRules.length })}</span>
              </div>
            </div>
          )
        })}
      </section>

      <section className="space-y-2.5" data-testid="external-plugins-section">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-fg">{t('pluginsUi.externalGroup')}</h3>
            <p className="text-xs text-muted">{t('pluginsUi.externalHint')}</p>
          </div>
          <button
            type="button"
            disabled={externalBusy !== null}
            onClick={() => void importExternalPlugin()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            <FolderInput size={14} />
            {externalBusy === 'import' ? t('pluginsUi.importing') : t('pluginsUi.importFromDirectory')}
          </button>
        </div>
        {externalError && <p className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-xs text-danger">{externalError}</p>}
        {externalRecords.length === 0 && !externalError && (
          <p className="rounded-xl border border-dashed border-line bg-canvas px-3 py-4 text-center text-xs text-muted">
            {t('pluginsUi.noExternalPlugins')}
          </p>
        )}
        {externalRecords.map((record) => {
          const id = record.manifest.id
          const tier = record.manifest.licenseTier ?? 'community'
          const logs = expandedLogs[id]
          return (
            <div key={id} className="rounded-xl border border-line bg-canvas p-3" data-testid={`external-plugin-${id}`}>
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <PluginIcon name={record.manifest.contributes.sidePanel?.icon ?? 'Puzzle'} size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-semibold text-fg">{record.manifest.name}</h4>
                    <span className="font-mono text-[10px] text-faint">{id}</span>
                    <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted ring-1 ring-line">
                      v{record.manifest.version}
                    </span>
                    <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent">
                      {t(EXTERNAL_TIER_KEYS[tier])}
                    </span>
                  </div>
                  {record.manifest.description && <p className="mt-1 text-xs leading-5 text-muted">{record.manifest.description}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className={`size-2 rounded-full ${EXTERNAL_STATUS_DOT_CLASS[record.status]}`} />
                      {t(EXTERNAL_STATUS_KEYS[record.status])}
                    </span>
                    <span>{t('pluginsUi.mcpToolsCount', { count: record.mcpTools.length })}</span>
                  </div>
                  {record.lastError && <p className="mt-1.5 break-words text-[11px] text-danger">{record.lastError}</p>}
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={record.enabled}
                    disabled={externalBusy === id}
                    aria-label={`${t('pluginsUi.enabled')} ${record.manifest.name}`}
                    onClick={() => void toggleExternalEnabled(record)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${record.enabled ? 'bg-accent' : 'bg-line-strong'} disabled:opacity-50`}
                  >
                    <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform ${record.enabled ? 'left-[22px]' : 'left-0.5'}`} />
                  </button>
                </div>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-line pt-2">
                <button
                  type="button"
                  onClick={() => void toggleExternalLogs(id)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted hover:bg-hover"
                >
                  {logs ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                  {logs ? t('pluginsUi.hideLogs') : t('pluginsUi.showLogs')}
                </button>
                <div className="ml-auto flex items-center gap-1.5">
                  {confirmUninstallId === id && (
                    <button
                      type="button"
                      disabled={externalBusy === id}
                      onClick={() => setConfirmUninstallId(null)}
                      className="rounded-md border border-line px-2 py-1 text-xs text-muted hover:bg-hover"
                    >
                      {t('pluginsUi.cancel')}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={externalBusy === id}
                    onClick={() => void uninstallExternalPlugin(id)}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs ${
                      confirmUninstallId === id
                        ? 'bg-danger text-white'
                        : 'text-danger hover:bg-danger-soft'
                    }`}
                  >
                    <Trash2 size={12} />
                    {confirmUninstallId === id ? t('pluginsUi.confirmUninstall') : t('pluginsUi.uninstall')}
                  </button>
                </div>
              </div>
              {logs && (
                <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-surface p-2 font-mono text-[11px] leading-4 text-muted ring-1 ring-line">
                  {logs.length > 0 ? logs.join('\n') : t('pluginsUi.noLogs')}
                </pre>
              )}
            </div>
          )
        })}
      </section>

      <section className="space-y-3 rounded-xl border border-line bg-canvas p-3">
        <div>
          <h3 className="text-sm font-semibold text-fg">{t('pluginsUi.stagePresetsTitle')}</h3>
          <p className="text-xs text-muted">{t('pluginsUi.stagePresetsHint')}</p>
        </div>
        <div className="space-y-2.5">
          {PHASE_ORDER.map((phase) => {
            const presetIds = resolveStagePresetPluginIds(phase, projectPlugins, config)
            const customized = Boolean(config.stagePresets[phase])
            return (
              <div key={phase} className="rounded-lg border border-line bg-surface p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-fg">
                    {phaseLabel(phase)}
                    <span className="ml-2 font-normal text-faint">
                      {customized ? t('pluginsUi.customPreset') : t('pluginsUi.defaultPreset')}
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={!customized}
                    onClick={() => void setStagePreset(phase, null)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-accent hover:bg-accent-soft disabled:opacity-35"
                  >
                    <RotateCcw size={11} />
                    {t('pluginsUi.resetDefault')}
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {projectPlugins.map((plugin) => {
                    const pluginEnabled = isPluginEnabled(plugin.manifest, config)
                    const checked = pluginEnabled && presetIds.includes(plugin.manifest.id)
                    return (
                      <label
                        key={plugin.manifest.id}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs ${
                          !pluginEnabled
                            ? 'cursor-not-allowed border-line text-faint opacity-45'
                            : checked
                              ? 'cursor-pointer border-accent-border bg-accent-soft text-accent'
                              : 'cursor-pointer border-line text-muted hover:bg-hover'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={!pluginEnabled}
                          checked={checked}
                          onChange={() => togglePresetPlugin(phase, plugin.manifest.id)}
                          className="accent-[var(--mg-accent)]"
                        />
                        {resolvePluginTitle(plugin.manifest.titleKey, plugin.manifest.fallbackTitle)}
                      </label>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
