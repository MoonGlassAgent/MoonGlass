import { memo, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUp, CircuitBoard, Columns3, FileCode2, ImagePlus, ShieldAlert, Sparkles, Square, X } from 'lucide-react'
import type { ImageAttachment } from '@shared/types'
import { t } from '../../i18n'
import { useChatComposer } from './useChatComposer.ts'
import { chatInputDebug, installChatInputDebugObservers } from './chat-utils.ts'
import { createNoopPluginHostBridge, type ChatContextChip } from '../../plugins/hostBridge'
import { resolvePluginTitle } from '../shell/shell-utils'
import { appendUniqueContextChip, isChatContextChip, serializeChatContextChips } from '../../plugins/contextChipUtils'
import { pluginRegistry } from '../../plugins/registry'
import { isPluginEnabled, usePluginConfigStore } from '../../store/pluginConfigStore'
import { useChatStore } from '../../store/chatStore'
import { usePiChatStore } from '../../store/piChatStore'
import { useWorkbenchLayoutStore } from '../../store/workbenchLayoutStore'
import { WorkbenchShellContext } from '../shell/workbenchShellContext'
import { filterSlashCommands, getSlashCommandQuery } from '../shell/commandUtils'
import { toast } from '../../store/toastStore'
import { BUILTIN_PLUGIN_IDS } from '../../plugins/builtin/ids'

interface ChatComposerProps {
  history: string[]
  disabled: boolean
  aborting: boolean
  resetKey?: string
  onSend: (text: string, images?: ImageAttachment[]) => void
  onAbort: () => Promise<void>
  composerHeight: number | null
  setComposerHeight: React.Dispatch<React.SetStateAction<number | null>>
  controls?: React.ReactNode
  placeholder?: string
}

interface SlashItem {
  id: string
  name: string
  title: string
  keywords: string[]
  run: () => void | Promise<void>
}

function ChipKindIcon({ kind }: { kind: string }): React.JSX.Element {
  if (kind === 'file') return <FileCode2 size={11} />
  if (kind === 'rtl-instance' || kind === 'rtl-signal') return <CircuitBoard size={11} />
  if (kind === 'verif-blocker' || kind === 'verif-case') return <ShieldAlert size={11} />
  if (kind === 'board-task') return <Columns3 size={11} />
  return <Sparkles size={11} />
}

export const ChatComposer = memo(function ChatComposer({
  history, disabled, aborting, resetKey, onSend, onAbort, composerHeight, setComposerHeight, controls, placeholder
}: ChatComposerProps): React.JSX.Element {
  const shell = useContext(WorkbenchShellContext)
  const pluginConfig = usePluginConfigStore((state) => state.config)
  const [chips, setChips] = useState<ChatContextChip[]>([])
  const [slashDismissedFor, setSlashDismissedFor] = useState<string | null>(null)
  const [slashIndex, setSlashIndex] = useState(0)

  const composeText = useCallback((text: string) => serializeChatContextChips(chips, text), [chips])
  const onDidSend = useCallback(() => setChips([]), [])
  const {
    input, updateInput, images: pendingImages, setImages: setPendingImages, imageError,
    fileInputRef, textareaRef: composerRef, addImages: addImageFiles, handlePaste, handleKeyDown, handleSend
  } = useChatComposer({
    history,
    disabled,
    resetKey,
    imageErrorKey: 'chat.imageTooLarge',
    onSend,
    hasExtraContent: chips.length > 0,
    composeText,
    onDidSend
  })

  useEffect(() => {
    const element = composerRef.current
    if (!element) return
    return installChatInputDebugObservers(element) ?? undefined
  }, [composerRef])

  useEffect(() => {
    setChips([])
    setSlashDismissedFor(null)
  }, [resetKey])

  useEffect(() => {
    const onInjectContext = (event: Event): void => {
      const detail = (event as CustomEvent<ChatContextChip>).detail
      if (!isChatContextChip(detail)) return
      setChips((current) => appendUniqueContextChip(current, detail))
      window.setTimeout(() => composerRef.current?.focus(), 0)
    }
    window.addEventListener('moonglass:inject-chat-context', onInjectContext)
    return () => window.removeEventListener('moonglass:inject-chat-context', onInjectContext)
  }, [composerRef])

  const registryVersion = useSyncExternalStore(
    useCallback((listener: () => void) => pluginRegistry.subscribe(listener), []),
    useCallback(() => pluginRegistry.getVersion(), [])
  )

  const slashItems = useMemo<SlashItem[]>(() => {
    void registryVersion
    const result: SlashItem[] = []
    const seen = new Set<string>()
    const push = (item: SlashItem): void => {
      if (!item.name || seen.has(item.name)) return
      seen.add(item.name)
      result.push(item)
    }

    for (const { pluginId, command } of pluginRegistry.listCommands()) {
      const plugin = pluginRegistry.get(pluginId)
      if (!command.slashCommand || !plugin || !isPluginEnabled(plugin.manifest, pluginConfig)) continue
      push({
        id: `${pluginId}:${command.id}`,
        name: command.slashCommand,
        title: command.titleKey ? resolvePluginTitle(command.titleKey, command.fallbackTitle) : command.fallbackTitle,
        keywords: command.keywords ?? [],
        run: () => command.execute({ projectId: shell?.activeProjectId ?? null, host: shell?.hostBridge ?? fallbackNoopHost })
      })
    }

    const activeProjectId = shell?.activeProjectId ?? null
    const host = shell?.hostBridge ?? fallbackNoopHost
    const fallbackPanelShortcuts: Array<{ name: string; pluginId: string; titleKey: Parameters<typeof t>[0]; keywords: string[] }> = [
      { name: 'files', pluginId: BUILTIN_PLUGIN_IDS.files, titleKey: 'workbenchShell.ambient.files', keywords: ['文件', '代码', 'file'] },
      { name: 'board', pluginId: BUILTIN_PLUGIN_IDS.flowBoard, titleKey: 'workbenchShell.ambient.board', keywords: ['看板', '流程', 'board'] },
      { name: 'posture', pluginId: BUILTIN_PLUGIN_IDS.verifPosture, titleKey: 'workbenchShell.ambient.posture', keywords: ['态势', '覆盖率', 'posture'] },
      { name: 'browser', pluginId: BUILTIN_PLUGIN_IDS.designBrowser, titleKey: 'workbenchShell.ambient.designBrowser', keywords: ['rtl', '结构', '实例'] },
      { name: 'dashboard', pluginId: BUILTIN_PLUGIN_IDS.projectDashboard, titleKey: 'workbenchShell.ambient.dashboard', keywords: ['状态', '指标'] },
      { name: 'verify', pluginId: BUILTIN_PLUGIN_IDS.verifRun, titleKey: 'workbenchShell.ambient.verifRun', keywords: ['验证', '回归'] }
    ]
    for (const shortcut of fallbackPanelShortcuts) {
      const manifest = pluginRegistry.get(shortcut.pluginId)?.manifest
      if (manifest && !isPluginEnabled(manifest, pluginConfig)) continue
      push({
        id: `builtin-slash:${shortcut.name}`,
        name: shortcut.name,
        title: t(shortcut.titleKey),
        keywords: shortcut.keywords,
        run: () => { host.openPluginPanel({ pluginId: shortcut.pluginId, projectId: activeProjectId }) }
      })
    }

    push({
      id: 'builtin-slash:change',
      name: 'change',
      title: t('stage4.slash.change'),
      keywords: ['变更', 'transaction', 'cr'],
      run: () => {
        if (shell?.workflow.project && shell.activeProjectId) shell.workflow.setChangeDialogOpen(true)
        else toast.info(t('workbenchShell.shell.projectNotFound'))
      }
    })
    push({
      id: 'builtin-slash:checkpoint',
      name: 'checkpoint',
      title: t('stage4.slash.checkpoint'),
      keywords: ['检查点', '保存', 'save'],
      run: () => {
        if (shell?.workflow.project) void shell.workflow.saveCheckpoint()
        else toast.info(t('workbenchShell.shell.projectNotFound'))
      }
    })
    push({
      id: 'builtin-slash:compact',
      name: 'compact',
      title: t('stage4.slash.compact'),
      keywords: ['摘要', '压缩', 'context'],
      run: async () => {
        if (shell?.mode === 'assistant') {
          await usePiChatStore.getState().compact()
        } else if (shell?.activeProjectId) {
          await useChatStore.getState().compactSession(shell.activeProjectId)
        }
      }
    })
    return result
  }, [registryVersion, pluginConfig, shell?.hostBridge, shell?.activeProjectId, shell?.workflow, shell?.mode])

  const slashQueryActive = getSlashCommandQuery(input) !== null && input !== slashDismissedFor && !disabled
  const filteredSlash = useMemo(
    () => (slashQueryActive ? filterSlashCommands(slashItems, input) : []),
    [input, slashItems, slashQueryActive]
  )
  const slashOpen = filteredSlash.length > 0
  const activeSlashIndex = Math.min(slashIndex, Math.max(0, filteredSlash.length - 1))

  useEffect(() => {
    setSlashIndex(0)
  }, [input])

  const executeSlash = (item: SlashItem | undefined): void => {
    if (!item) return
    updateInput('')
    setSlashDismissedFor(null)
    setSlashIndex(0)
    void item.run()
  }

  const slashMenuPosition = useMemo(() => {
    if (!slashOpen || !composerRef.current || typeof window === 'undefined') return null
    const rect = composerRef.current.getBoundingClientRect()
    return {
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 420)),
      bottom: Math.max(8, window.innerHeight - rect.top + 6),
      width: Math.min(Math.max(rect.width, 320), 420)
    }
  }, [slashOpen, input, composerRef])

  return (
    <div className="chat-composer relative shrink-0 bg-transparent px-4 pb-3 pt-1 sm:px-6">
      <div
        role="separator"
        aria-orientation="horizontal"
        title={t('chat.composerResizeHint')}
        onMouseDown={(event) => {
          const startY = event.clientY
          const startH = composerHeight ?? composerRef.current?.offsetHeight ?? 52
          document.body.style.cursor = 'row-resize'
          document.body.style.userSelect = 'none'
          const onMove = (moveEvent: MouseEvent): void => {
            const next = Math.round(Math.min(Math.max(startH + (startY - moveEvent.clientY), 40), window.innerHeight * 0.55))
            setComposerHeight(next)
          }
          const onUp = (): void => {
            document.body.style.cursor = ''
            document.body.style.userSelect = ''
            document.removeEventListener('mousemove', onMove)
            document.removeEventListener('mouseup', onUp)
            setComposerHeight((current) => {
              if (current !== null) localStorage.setItem('moonglass:composer-height', String(current))
              return current
            })
          }
          document.addEventListener('mousemove', onMove)
          document.addEventListener('mouseup', onUp)
        }}
        onDoubleClick={() => {
          setComposerHeight(null)
          localStorage.removeItem('moonglass:composer-height')
        }}
        className="group absolute inset-x-4 -top-1 flex h-2 cursor-row-resize items-center justify-center"
      >
        <span className="h-1 w-10 rounded-full bg-line-strong opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
      <div className="mx-auto max-w-4xl rounded-2xl border border-line bg-surface p-2.5 shadow-sm transition-colors focus-within:border-accent">
        {chips.length > 0 && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5 px-1" aria-label={t('stage4.chips.barLabel')}>
            {chips.map((chip) => {
              const key = chip.entityUri ?? `${chip.kind}-${chip.label}`
              const shortLabel = chip.label.length > 36 ? `${chip.label.slice(0, 35)}…` : chip.label
              return (
                <span
                  key={key}
                  title={chip.entityUri ?? chip.snippet ?? chip.label}
                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-accent/30 bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent"
                >
                  <ChipKindIcon kind={chip.kind} />
                  <span className="max-w-52 truncate font-mono">{shortLabel}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setChips((current) => current.filter((entry) => entry !== chip))
                      composerRef.current?.focus()
                    }}
                    title={t('stage4.chips.remove', { label: chip.label })}
                    aria-label={t('stage4.chips.remove', { label: chip.label })}
                    className="ml-0.5 rounded-full p-0.5 text-accent/70 hover:bg-accent/15 hover:text-accent"
                  >
                    <X size={10} />
                  </button>
                </span>
              )
            })}
            {chips.length > 1 && (
              <button
                type="button"
                onClick={() => setChips([])}
                className="px-1 text-[11px] text-muted hover:text-danger"
              >
                {t('stage4.chips.clear')}
              </button>
            )}
          </div>
        )}
        {pendingImages.length > 0 && (
          <div className="mb-2 flex flex-wrap items-center gap-2 px-1">
            {pendingImages.map((image, index) => (
              <span key={index} className="relative inline-block">
                <img src={`data:${image.mimeType};base64,${image.data}`} alt={t('chat.imagePreviewAlt')} className="h-14 w-14 rounded-lg border border-line object-cover" />
                <button
                  type="button"
                  onClick={() => setPendingImages((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                  title={t('chat.removeImage')}
                  className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-zinc-700 text-[10px] leading-none text-white hover:bg-red-500"
                >×</button>
              </span>
            ))}
            <button type="button" onClick={() => setPendingImages([])} className="text-xs text-muted hover:text-danger">{t('chat.clearImages')}</button>
          </div>
        )}
        {imageError && <div className="mb-2 px-1 text-xs text-danger">{imageError}</div>}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => {
            const files = event.target.files
            if (files?.length) void addImageFiles(files)
            event.target.value = ''
          }}
        />
        <textarea
          ref={composerRef}
          value={input}
          onChange={(event) => {
            chatInputDebug('input', { len: event.target.value.length, disabled: event.target.disabled })
            updateInput(event.target.value)
            if (getSlashCommandQuery(event.target.value) !== null) setSlashDismissedFor(null)
          }}
          onCompositionStart={() => chatInputDebug('compositionstart')}
          onCompositionEnd={(event) => chatInputDebug('compositionend', { len: event.currentTarget.value.length })}
          onFocus={() => chatInputDebug('focus')}
          onBlur={() => chatInputDebug('blur', { activeElement: document.activeElement?.tagName ?? 'null' })}
          onPaste={handlePaste}
          onKeyDown={(event) => {
            chatInputDebug('keydown', { key: event.key, composing: event.nativeEvent.isComposing, disabled: event.currentTarget.disabled })
            if (slashOpen && !event.nativeEvent.isComposing) {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setSlashIndex((current) => (activeSlashIndex + 1) % filteredSlash.length)
                return
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                setSlashIndex((current) => (activeSlashIndex - 1 + filteredSlash.length) % filteredSlash.length)
                return
              }
              if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
                event.preventDefault()
                executeSlash(filteredSlash[activeSlashIndex])
                return
              }
              if (event.key === 'Escape') {
                event.preventDefault()
                setSlashDismissedFor(input)
                return
              }
            }
            handleKeyDown(event)
          }}
          rows={2}
          style={composerHeight !== null ? { height: composerHeight } : undefined}
          placeholder={placeholder ?? (disabled ? t('chat.inputPlaceholderStreaming') : t('chat.inputPlaceholder'))}
          disabled={disabled}
          className="block max-h-56 min-h-12 w-full resize-none bg-transparent px-2 py-1 text-sm leading-6 text-fg outline-none placeholder:text-faint disabled:cursor-not-allowed disabled:opacity-60"
        />
        <div className="mt-1.5 flex items-center gap-1.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            title={t('chat.attachImage')}
            aria-label={t('chat.attachImage')}
            className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-fg disabled:opacity-40"
          >
            <ImagePlus size={16} />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-1.5">{controls}</div>
          {disabled ? (
            <button
              type="button"
              onClick={() => void onAbort()}
              disabled={aborting}
              title={aborting ? t('chat.aborting') : t('chat.abort')}
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-danger-solid text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Square size={13} fill="currentColor" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSend}
              disabled={!input.trim() && pendingImages.length === 0 && chips.length === 0}
              title={t('chat.send')}
              aria-label={t('chat.send')}
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-solid text-white transition-opacity hover:opacity-90 disabled:opacity-30"
            >
              <ArrowUp size={17} strokeWidth={2.4} />
            </button>
          )}
        </div>
      </div>

      {slashOpen && slashMenuPosition && typeof document !== 'undefined' && createPortal(
        <div
          role="listbox"
          aria-label={t('stage4.slash.label')}
          style={slashMenuPosition}
          className="fixed z-[280] max-h-64 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-2xl"
        >
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-faint">{t('stage4.slash.label')}</div>
          {filteredSlash.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={index === activeSlashIndex}
              onMouseEnter={() => setSlashIndex(index)}
              onMouseDown={(event) => { event.preventDefault(); executeSlash(item) }}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                index === activeSlashIndex ? 'bg-accent-soft text-accent' : 'text-fg hover:bg-hover'
              }`}
            >
              <span className="font-mono font-semibold">/{item.name}</span>
              <span className="min-w-0 flex-1 truncate text-[11px] text-muted">{item.title}</span>
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  )
}, (previous, next) => (
  previous.disabled === next.disabled
  && previous.aborting === next.aborting
  && previous.resetKey === next.resetKey
  && previous.onSend === next.onSend
  && previous.onAbort === next.onAbort
  && previous.composerHeight === next.composerHeight
  && previous.setComposerHeight === next.setComposerHeight
  && previous.controls === next.controls
  && previous.placeholder === next.placeholder
  && previous.history.length === next.history.length
  && previous.history.every((item, index) => item === next.history[index])
))

const fallbackNoopHost = createNoopPluginHostBridge()
