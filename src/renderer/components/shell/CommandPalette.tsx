import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { PHASE_ORDER } from '@shared/types'
import { phaseLabel, useTranslation } from '../../i18n'
import { useAppStore } from '../../store/appStore'
import { usePetStore } from '../../store/petStore'
import { isPluginEnabled, usePluginConfigStore } from '../../store/pluginConfigStore'
import { useWorkbenchLayoutStore } from '../../store/workbenchLayoutStore'
import { pluginRegistry } from '../../plugins/registry'
import { PluginIcon } from '../../plugins/pluginIcon'
import { LAST_PROJECT_STORAGE_KEY, resolvePluginTitle } from './shell-utils'
import { filterCommandItems } from './commandUtils'
import { useWorkbenchShell } from './workbenchShellContext'

type PaletteGroupKey = 'plugins' | 'pluginCommands' | 'project' | 'projects' | 'layout'

interface PaletteItem {
  id: string
  group: PaletteGroupKey
  title: string
  subtitle?: string
  keywords: string[]
  icon?: string
  run: () => void | Promise<void>
}

const GROUP_ORDER: readonly PaletteGroupKey[] = ['plugins', 'pluginCommands', 'project', 'projects', 'layout']

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }): React.JSX.Element | null {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const {
    workflow, activeProjectId, isDsh, hostBridge,
    openProject, openAssistant, openCreateProject, openPluginManager
  } = useWorkbenchShell()
  const projects = useAppStore((state) => state.projects)
  const petEnabled = usePetStore((state) => state.enabled)
  const togglePet = usePetStore((state) => state.toggle)
  const pluginConfig = usePluginConfigStore((state) => state.config)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const registryVersion = useSyncExternalStore(
    useCallback((listener: () => void) => pluginRegistry.subscribe(listener), []),
    useCallback(() => pluginRegistry.getVersion(), [])
  )

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
      window.setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [open])

  const items = useMemo<PaletteItem[]>(() => {
    void registryVersion
    const result: PaletteItem[] = []
    const currentProject = workflow.project

    for (const plugin of pluginRegistry.list()) {
      const { manifest } = plugin
      if (!isPluginEnabled(manifest, pluginConfig) || !manifest.capabilities.includes('side-panel') || !plugin.Panel) continue
      const name = resolvePluginTitle(manifest.titleKey, manifest.fallbackTitle)
      result.push({
        id: `plugin:${manifest.id}`,
        group: 'plugins',
        title: t('stage4.palette.openPlugin', { name }),
        subtitle: manifest.id,
        keywords: [manifest.id, name, manifest.scope, 'plugin', '插件'],
        icon: manifest.icon,
        run: () => {
          const targetProjectId = manifest.scope === 'global'
            ? null
            : (activeProjectId ?? currentProject?.id ?? localStorage.getItem(LAST_PROJECT_STORAGE_KEY))
          if (manifest.scope === 'project' && targetProjectId && targetProjectId !== activeProjectId) {
            openProject(targetProjectId)
          }
          hostBridge.openPluginPanel({
            pluginId: manifest.id,
            projectId: targetProjectId,
            maximized: manifest.scope === 'global'
          })
        }
      })
    }

    for (const { pluginId, command } of pluginRegistry.listCommands()) {
      const plugin = pluginRegistry.get(pluginId)
      if (!plugin || !isPluginEnabled(plugin.manifest, pluginConfig)) continue
      const title = command.titleKey ? resolvePluginTitle(command.titleKey, command.fallbackTitle) : command.fallbackTitle
      result.push({
        id: `plugin-cmd:${pluginId}:${command.id}`,
        group: 'pluginCommands',
        title,
        subtitle: command.slashCommand ? `/${command.slashCommand}` : pluginId,
        keywords: [...(command.keywords ?? []), command.id, pluginId, command.slashCommand ?? ''],
        icon: plugin.manifest.icon,
        run: () => command.execute({ projectId: activeProjectId, host: hostBridge })
      })
    }

    if (currentProject && activeProjectId) {
      const idx = PHASE_ORDER.indexOf(currentProject.currentPhase)
      const nextPhase = PHASE_ORDER[idx + 1]
      if (nextPhase) {
        result.push({
          id: 'project:advance',
          group: 'project',
          title: t('stage4.palette.advancePhase', { phase: `${nextPhase} · ${phaseLabel(nextPhase)}` }),
          keywords: ['advance', 'phase', '推进', '阶段'],
          run: () => workflow.handleAdvance(nextPhase)
        })
        result.push({
          id: 'project:gate-check',
          group: 'project',
          title: t('stage4.palette.gateCheck'),
          keywords: ['gate', 'check', '门禁', '检查'],
          run: () => workflow.handleRecheck()
        })
      }
      result.push({
        id: 'project:managed-run',
        group: 'project',
        title: t('stage4.palette.managedRun'),
        keywords: ['managed', 'auto', '托管'],
        run: () => { workflow.setManagedDialogOpen(true) }
      })
      result.push({
        id: 'project:change',
        group: 'project',
        title: t('stage4.palette.changeTransaction'),
        keywords: ['change', 'transaction', '变更'],
        run: () => { workflow.setChangeDialogOpen(true) }
      })
      result.push({
        id: 'project:checkpoint',
        group: 'project',
        title: t('stage4.palette.saveCheckpoint'),
        keywords: ['checkpoint', 'save', '检查点'],
        run: () => workflow.saveCheckpoint()
      })
    }

    for (const project of projects) {
      result.push({
        id: `project:switch:${project.id}`,
        group: 'projects',
        title: t('stage4.palette.switchProject', { name: project.name }),
        subtitle: `${project.id} · ${project.currentPhase}`,
        keywords: [project.name, project.id, phaseLabel(project.currentPhase)],
        run: () => { openProject(project.id) }
      })
    }
    result.push({
      id: 'project:new',
      group: 'projects',
      title: t('stage4.palette.newProject'),
      keywords: ['new', 'create', '新建', '创建'],
      run: () => openCreateProject('create')
    })
    result.push({
      id: 'project:import',
      group: 'projects',
      title: t('stage4.palette.importProject'),
      keywords: ['import', 'rtl', '导入'],
      run: () => openCreateProject('import')
    })
    if (!isDsh) {
      result.push({
        id: 'project:assistant',
        group: 'projects',
        title: t('stage4.palette.generalAssistant'),
        keywords: ['assistant', 'pi', '助手'],
        run: () => { openAssistant() }
      })
    }

    result.push({
      id: 'layout:toggle-left',
      group: 'layout',
      title: t('stage4.palette.toggleLeftRail'),
      keywords: ['sidebar', 'rail', 'left', '左栏', '折叠'],
      run: () => { useWorkbenchLayoutStore.getState().toggleLeftRail() }
    })
    result.push({
      id: 'layout:toggle-maximize',
      group: 'layout',
      title: t('stage4.palette.toggleMaximize'),
      keywords: ['maximize', 'split', 'canvas', '最大化', '分屏'],
      run: () => {
        const store = useWorkbenchLayoutStore.getState()
        if (store.rightCanvasMode === 'hidden') store.setRightCanvasMode('split')
        else store.toggleMaximize()
      }
    })
    result.push({
      id: 'layout:plugin-manager',
      group: 'layout',
      title: t('stage4.palette.openPluginManager'),
      keywords: ['plugin', 'manager', '插件管理'],
      run: () => { openPluginManager() }
    })
    if (!isDsh) {
      result.push({
        id: 'layout:toggle-pet',
        group: 'layout',
        title: petEnabled ? t('pet.toggle.hide') : t('pet.toggle.show'),
        keywords: ['pet', 'mascot', 'moonglass', '宠物', '桌宠', '开启', '关闭', '隐藏'],
        run: () => togglePet()
      })
    }
    result.push({
      id: 'layout:settings',
      group: 'layout',
      title: t('stage4.palette.openSettings'),
      keywords: ['settings', 'config', '设置', '偏好'],
      run: () => { void navigate({ to: '/settings' }) }
    })
    return result
  }, [registryVersion, pluginConfig, workflow, activeProjectId, projects, isDsh, petEnabled, togglePet, hostBridge, openProject, openAssistant, openCreateProject, openPluginManager, navigate, t])

  const filtered = useMemo(() => filterCommandItems(items, query), [items, query])

  const orderedFlat = useMemo(() => {
    const flat: PaletteItem[] = []
    for (const group of GROUP_ORDER) {
      const groupItems = filtered.filter((item) => item.group === group)
      flat.push(...groupItems)
    }
    return flat
  }, [filtered])

  useEffect(() => {
    if (activeIndex >= orderedFlat.length) setActiveIndex(Math.max(0, orderedFlat.length - 1))
  }, [orderedFlat.length, activeIndex])

  if (!open) return null

  const runItem = (item: PaletteItem | undefined): void => {
    if (!item) return
    onClose()
    void item.run()
  }

  const groupLabels: Record<PaletteGroupKey, string> = {
    plugins: t('stage4.palette.groups.plugins'),
    pluginCommands: t('stage4.palette.groups.pluginCommands'),
    project: t('stage4.palette.groups.project'),
    projects: t('stage4.palette.groups.projects'),
    layout: t('stage4.palette.groups.layout')
  }


  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-start justify-center bg-black/30 px-4 pt-[12vh] backdrop-blur-[1px]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t('stage4.palette.openTitle')}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <Search size={16} className="shrink-0 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActiveIndex(0) }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActiveIndex((current) => orderedFlat.length ? (current + 1) % orderedFlat.length : 0)
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((current) => orderedFlat.length ? (current - 1 + orderedFlat.length) % orderedFlat.length : 0)
              } else if (event.key === 'Enter') {
                event.preventDefault()
                runItem(orderedFlat[activeIndex])
              } else if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                onClose()
              }
            }}
            placeholder={t('stage4.palette.placeholder')}
            className="min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-faint"
          />
          <kbd className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-muted">Esc</kbd>
        </div>
        <div className="max-h-[55vh] overflow-y-auto p-2">
          {orderedFlat.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-muted">{t('stage4.palette.empty')}</p>
          ) : (
            GROUP_ORDER.map((group) => {
              const groupItems = orderedFlat.filter((item) => item.group === group)
              if (groupItems.length === 0) return null
              return (
                <div key={group} className="mb-1 last:mb-0">
                  <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-faint">{groupLabels[group]}</p>
                  {groupItems.map((item) => {
                    const index = orderedFlat.indexOf(item)
                    const active = index === activeIndex
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => runItem(item)}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                          active ? 'bg-accent-soft text-accent' : 'text-fg hover:bg-hover'
                        }`}
                      >
                        {item.icon && <PluginIcon name={item.icon} size={14} />}
                        <span className="min-w-0 flex-1 truncate font-medium">{item.title}</span>
                        {item.subtitle && <span className="max-w-40 truncate font-mono text-[10px] text-faint">{item.subtitle}</span>}
                      </button>
                    )
                  })}
                </div>
              )
            })
          )}
        </div>
      </section>
    </div>,
    document.body
  )
}
