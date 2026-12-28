import { type Phase, type VerifRunLoopLedger, type VerifRunLoopState } from '@shared/types'
import { type RootCauseRecordView, type RtlFixAuditView, type RtlFixInProgressView, type RtlFixOutcomeView, type UtSessionsView, type VerifBatchLoopView, type VerifRunDecisionEntryView } from '../../components/verif-run'
import { type MessageKey } from '../../i18n'

export const MIN_SIDEBAR = 140
export const MAX_SIDEBAR = 400

export interface ManagedStep {
  phase: Phase
  status: 'running' | 'completed' | 'completed_with_risk' | 'failed'
  detail: string
}

/** 验证运行页签数据（方案 C + 外层循环批 4）：批次循环/修复判定/修复窗口/根因链/
 *  外层循环账本/决策账本六份落盘 JSON 的归一化视图 */
export interface VerifRunData {
  batchLoop: VerifBatchLoopView | null
  fixOutcomes: RtlFixOutcomeView[]
  fixInProgress: RtlFixInProgressView | null
  rootCauses: RootCauseRecordView[]
  runLoop: VerifRunLoopLedger | null
  decisions: VerifRunDecisionEntryView[]
  /** 修复窗口审计（按 rootCauseId 索引，供修复类型首屏展示） */
  fixAudits: Record<string, RtlFixAuditView | null>
  /** 模块 UT 会话账本（ut-sessions.json；null=无账本） */
  ut: UtSessionsView | null
}

/** 手动/自动互斥（§7.2 方向盘唯一）：这些状态表示循环持有方向盘，手动动作需先弹确认并暂停循环 */
export const RUN_LOOP_ACTIVE_STATES: readonly VerifRunLoopState[] = ['planning', 'running', 'judging', 'repairing', 'signoff-review', 'gate-check']
/** 波段步骤条术语悬浮：W0-W3 名称 → glossary 一句话解释（旧线性步骤不标注） */
export const WAVE_GLOSSARY_KEYS: Record<string, MessageKey> = {
  W0: 'verification.glossary.wave',
  W1: 'verification.glossary.w1',
  W2: 'verification.glossary.w2',
  W3: 'verification.glossary.w3'
}

export type MainTab = 'chat' | string

export interface OpenFile {
  path: string
  content: string
  truncated: boolean
  line?: number
  column?: number
  revealKey?: number
}
