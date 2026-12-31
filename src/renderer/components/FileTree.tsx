/**
 * 项目文件树
 *
 * 自动扫描项目工作目录（Agent 的产出位置），目录可折叠，
 * 双击文件以选项卡打开内容。Agent 运行结束或手动刷新时重新扫描。
 */

import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Activity, ChevronDown, ChevronRight, FileCode2, Folder, FolderOpen, RefreshCw } from 'lucide-react'
import type { FileTreeNode } from '@shared/types'
import { useTranslation } from '../i18n'

interface FileTreeProps {
  projectId: string
  /** 双击文件时回调（相对路径） */
  onOpenFile: (relPath: string) => void
  /** 递增时触发重新扫描（父组件用于联动 Agent 运行结束等时机） */
  refreshTick?: number
}

/** 单层目录首次最多挂载的子项数，超出部分随滚动哨兵或点击按钮续批 */
export const FILE_TREE_CHILD_BATCH = 100

export function fileTreeBatchCount(total: number, limit: number): number {
  return Math.min(total, Math.max(0, limit))
}

function sameFileTreeNode(a: FileTreeNode, b: FileTreeNode): boolean {
  if (a === b) return true
  if (a.path !== b.path || a.name !== b.name || a.type !== b.type) return false
  const ac = a.children
  const bc = b.children
  if (ac === bc) return true
  if (!ac || !bc || ac.length !== bc.length) return false
  for (let i = 0; i < ac.length; i++) {
    if (!sameFileTreeNode(ac[i], bc[i])) return false
  }
  return true
}

function TreeChildren({
  nodes,
  depth,
  onOpenFile
}: {
  nodes: FileTreeNode[]
  depth: number
  onOpenFile: (relPath: string) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [limit, setLimit] = useState(FILE_TREE_CHILD_BATCH)
  const sentinelRef = useRef<HTMLLIElement | null>(null)
  const count = fileTreeBatchCount(nodes.length, limit)
  const visible = nodes.slice(0, count)
  const hasMore = count < nodes.length

  useEffect(() => {
    if (!hasMore || typeof IntersectionObserver === 'undefined') return
    const target = sentinelRef.current
    if (!target) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setLimit((value) => value + FILE_TREE_CHILD_BATCH)
      }
    }, { rootMargin: '200px' })
    observer.observe(target)
    return () => observer.disconnect()
  }, [hasMore])

  return (
    <ul className="space-y-0.5">
      {visible.map((c) => (
        <TreeNode key={c.path} node={c} depth={depth} onOpenFile={onOpenFile} />
      ))}
      {hasMore && (
        <li ref={sentinelRef} className="py-0.5 pl-4">
          <button
            type="button"
            onClick={() => setLimit((value) => value + FILE_TREE_CHILD_BATCH)}
            className="rounded px-1 py-0.5 text-[11px] text-blue-600 hover:bg-zinc-100"
          >
            {t('common.loadMore', { count: nodes.length - count })}
          </button>
        </li>
      )}
    </ul>
  )
}

export function FileTree({ projectId, onOpenFile, refreshTick = 0 }: FileTreeProps): React.JSX.Element {
  const { t } = useTranslation()
  const [nodes, setNodes] = useState<FileTreeNode[]>([])
  const [loading, setLoading] = useState(false)

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setNodes(await window.moonglass.fs.tree(projectId))
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void reload()
  }, [reload, refreshTick])

  return (
    <div className="file-tree flex h-full flex-col">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-medium text-zinc-700">{t('components.fileTree.title')}</span>
        <button
          onClick={() => void reload()}
          title={t('components.fileTree.refresh')}
          className="file-tree-refresh flex h-7 w-7 items-center justify-center rounded text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {nodes.length === 0 ? (
          <p className="mt-2 text-xs text-zinc-400">
            {t('components.fileTree.empty')}
            <br />
            {t('components.fileTree.emptyHint')}
          </p>
        ) : (
          <ul className="space-y-0.5 text-xs">
            {nodes.map((n) => (
              <TreeNode key={n.path} node={n} depth={0} onOpenFile={onOpenFile} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

const TreeNode = memo(function TreeNode({
  node,
  depth,
  onOpenFile
}: {
  node: FileTreeNode
  depth: number
  onOpenFile: (relPath: string) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [open, setOpen] = useState(depth < 1)
  const indent = { paddingLeft: `${depth * 12 + 4}px` }

  if (node.type === 'dir') {
    return (
      <li>
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-zinc-600 hover:bg-zinc-100"
          style={indent}
        >
          {open ? (
            <ChevronDown size={13} className="shrink-0 text-zinc-400" />
          ) : (
            <ChevronRight size={13} className="shrink-0 text-zinc-400" />
          )}
          {open ? (
            <FolderOpen size={14} className="shrink-0 text-amber-600" />
          ) : (
            <Folder size={14} className="shrink-0 text-amber-600" />
          )}
          <span className="truncate">{node.name}</span>
        </button>
        {open && node.children && node.children.length > 0 && (
          <TreeChildren nodes={node.children} depth={depth + 1} onOpenFile={onOpenFile} />
        )}
      </li>
    )
  }

  return (
    <li>
      <div className="group flex w-full items-center rounded hover:bg-zinc-100">
        <button
          onClick={(event) => {
            if (event.detail >= 2) onOpenFile(node.path)
          }}
          title={t('components.fileTree.openHint', { path: node.path })}
          className="flex min-w-0 flex-1 items-center gap-1 px-1 py-0.5 text-left font-mono text-zinc-600"
          style={indent}
        >
          <span className="w-[13px] shrink-0" />
          <FileCode2 size={14} className="shrink-0 text-sky-600" />
          <span className="truncate">{node.name}</span>
        </button>
        {/\.(?:fst|vcd)$/i.test(node.name) && (
          <button
            type="button"
            onClick={() => onOpenFile(node.path)}
            title={t('components.fileTree.openWave')}
            className="mr-1 shrink-0 rounded p-0.5 text-emerald-600 opacity-70 hover:bg-emerald-50 hover:opacity-100"
          >
            <Activity size={14} />
          </button>
        )}
      </div>
    </li>
  )
}, (prev, next) =>
  prev.depth === next.depth && prev.onOpenFile === next.onOpenFile && sameFileTreeNode(prev.node, next.node)
)
