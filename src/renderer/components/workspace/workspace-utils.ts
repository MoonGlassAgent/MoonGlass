import { type ChipProject, type Phase } from '@shared/types'
import { buildManagedChangeResponsePrompt } from '@moonglass/prompts'
export function artifactDriftAckKey(projectId: string, phase: Phase, completedAt: string): string {
  return `moonglass:artifact-drift-ack:${projectId}:${phase}:${completedAt}`
}

// ============================================================
// 可拖拽分隔条组件
// ============================================================

export function shouldOpenExternally(filePath: string): boolean {
  const ext = filePath.split('.').pop()?.toLowerCase() ?? ''
  return ['html', 'htm', 'xml', 'svg'].includes(ext)
}

export function parseFileLocation(reference: string): { path: string; line?: number; column?: number } {
  const normalized = reference.trim().replace(/^['"`]|['"`]$/g, '')
  const match = normalized.match(/^(.*?\.[a-zA-Z0-9_+-]+)(?::(\d+))?(?::(\d+))?$/)
  if (!match) return { path: normalized }
  return {
    path: match[1].replace(/\\/g, '/'),
    line: match[2] ? Number(match[2]) : undefined,
    column: match[3] ? Number(match[3]) : undefined
  }
}

export function buildChangeResponsePrompt(project: ChipProject, targetPhase: Phase): string {
  return buildManagedChangeResponsePrompt(project, targetPhase)
}