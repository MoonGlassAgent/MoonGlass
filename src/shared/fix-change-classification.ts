export type FixChangeKind = 'rtl' | 'mixed' | 'non-rtl' | 'none' | 'unknown'
export type FixChangeCategory = 'verification' | 'toolchain' | 'documentation' | 'constraints' | 'other'

export interface FixChangeDiff {
  changed: string[]
  created: string[]
  deleted: string[]
}

export interface FixChangeClassification {
  kind: FixChangeKind
  categories: FixChangeCategory[]
}

function countChanges(diff: FixChangeDiff): number {
  return diff.changed.length + diff.created.length + diff.deleted.length
}

export function classifyFixChange(rtlDiff: FixChangeDiff, workspaceDiff?: FixChangeDiff): FixChangeClassification {
  if (!workspaceDiff) return { kind: 'unknown', categories: [] }
  const rtlChanges = countChanges(rtlDiff) > 0
  const otherChanges = countChanges(workspaceDiff) > 0
  const categories = new Set<FixChangeCategory>()
  for (const path of [...workspaceDiff.changed, ...workspaceDiff.created, ...workspaceDiff.deleted]) {
    const normalized = path.replaceAll('\\', '/')
    if (normalized.startsWith('verification/') || normalized.startsWith('tb/')) categories.add('verification')
    else if (normalized.startsWith('scripts/') || normalized.startsWith('imp/') || normalized.startsWith('asic-tools-env/')) categories.add('toolchain')
    else if (normalized.startsWith('docs/')) categories.add('documentation')
    else if (normalized.startsWith('constraints/')) categories.add('constraints')
    else categories.add('other')
  }
  return {
    kind: rtlChanges && otherChanges ? 'mixed' : rtlChanges ? 'rtl' : otherChanges ? 'non-rtl' : 'none',
    categories: [...categories]
  }
}
