import type { DesignInstance } from '@moonglass/design-browser-engine'
import { displayModuleName } from './module-name'

export const HIERARCHY_ROW_HEIGHT = 28
export const HIERARCHY_SEARCH_LIMIT = 100

export interface HierarchyNameIndex {
  nodes: DesignInstance[]
  nameLower: string[]
  moduleDisplay: string[]
  moduleLower: string[]
}

export interface HierarchyFlatRow {
  node: DesignInstance
  depth: number
  hasChildren: boolean
  expanded: boolean
}

/** 按 root 引用一次性预构建小写名称/模块索引，搜索击键不再重复分配小写字符串 */
export function buildHierarchyIndex(root: DesignInstance): HierarchyNameIndex {
  const nodes: DesignInstance[] = []
  const nameLower: string[] = []
  const moduleDisplay: string[] = []
  const moduleLower: string[] = []
  const visit = (node: DesignInstance): void => {
    nodes.push(node)
    nameLower.push(node.name.toLowerCase())
    const display = displayModuleName(node.module)
    moduleDisplay.push(display)
    moduleLower.push(display.toLowerCase())
    for (const child of node.children) visit(child)
  }
  visit(root)
  return { nodes, nameLower, moduleDisplay, moduleLower }
}

/** 基于预计算索引匹配（保持「前 100 条 + 精确总匹配数」语义） */
export function searchHierarchyIndex(
  index: HierarchyNameIndex,
  filter: string,
  limit = HIERARCHY_SEARCH_LIMIT
): { items: DesignInstance[]; total: number } | null {
  const needle = filter.trim().toLowerCase()
  if (!needle) return null
  const items: DesignInstance[] = []
  let total = 0
  for (let i = 0; i < index.nodes.length; i++) {
    if (index.nameLower[i]!.includes(needle) || index.moduleLower[i]!.includes(needle)) {
      total += 1
      if (items.length < limit) items.push(index.nodes[i]!)
    }
  }
  return { items, total }
}

/** 将当前展开集合对应的可见实例树扁平化为固定行高行数组 */
export function flattenVisibleHierarchy(root: DesignInstance, expandedPaths: ReadonlySet<string>): HierarchyFlatRow[] {
  const rows: HierarchyFlatRow[] = []
  const visit = (node: DesignInstance, depth: number): void => {
    const hasChildren = node.children.length > 0
    const expanded = expandedPaths.has(node.path)
    rows.push({ node, depth, hasChildren, expanded })
    if (hasChildren && expanded) {
      for (const child of node.children) visit(child, depth + 1)
    }
  }
  visit(root, 0)
  return rows
}

export interface HierarchyWindowSlice {
  start: number
  end: number
  topSpacer: number
  bottomSpacer: number
}

export function computeHierarchyWindow(
  total: number,
  scrollTop: number,
  viewportHeight: number,
  rowHeight = HIERARCHY_ROW_HEIGHT,
  overscan = 12
): HierarchyWindowSlice {
  if (total <= 0) return { start: 0, end: 0, topSpacer: 0, bottomSpacer: 0 }
  const height = viewportHeight > 0 ? viewportHeight : 560
  const top = Math.max(0, scrollTop)
  const start = Math.max(0, Math.floor(top / rowHeight) - overscan)
  const end = Math.min(total, Math.ceil((top + height) / rowHeight) + overscan)
  return { start, end, topSpacer: start * rowHeight, bottomSpacer: Math.max(0, (total - end) * rowHeight) }
}

/** 计算将目标行滚入视口所需的 scrollTop（center=true 时居中到目标偏移） */
export function resolveHierarchyRevealScroll(
  targetIndex: number,
  scrollTop: number,
  viewportHeight: number,
  rowHeight = HIERARCHY_ROW_HEIGHT,
  center = false
): number {
  if (targetIndex < 0) return scrollTop
  const height = viewportHeight > 0 ? viewportHeight : 560
  const rowTop = targetIndex * rowHeight
  if (center) return Math.max(0, rowTop - height / 2 + rowHeight / 2)
  if (rowTop < scrollTop) return rowTop
  if (rowTop + rowHeight > scrollTop + height) return Math.max(0, rowTop - height + rowHeight)
  return scrollTop
}
