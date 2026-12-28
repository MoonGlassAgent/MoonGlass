import type { Phase } from './types/moonglass'

export type ChangeTransactionKind = 'requirement' | 'specification' | 'bug' | 'implicit'
export type ChangeImpactLevel = 'L0-non-functional' | 'L1-local' | 'L2-cross-phase'
export type ChangePhaseStepStatus = 'pending' | 'in-progress' | 'verified' | 'skipped'
export type ChangeTransactionStatus = 'open' | 'closed' | 'rolled-back'

export interface ChangePhaseStep {
  phase: Phase
  status: ChangePhaseStepStatus
  detail: string
  updatedAt: string
}

export interface ChangeTransactionStartInput {
  kind: Exclude<ChangeTransactionKind, 'implicit'>
  sourcePhase: Phase
  description: string
}

export interface ChangeTransaction {
  id: string
  projectId: string
  kind: ChangeTransactionKind
  origin: 'explicit' | 'implicit'
  sourcePhase: Phase
  description: string
  status: ChangeTransactionStatus
  impactLevel: ChangeImpactLevel
  /** 变更前自动保存的检查点引用（用于查看 diff 或一键回滚） */
  baselineCheckpointRef?: string
  /** 变更前 RTL 语义哈希（与新鲜度判定同一哈希空间） */
  baselineRtlHash?: string
  /** 变更前各 RTL 模块/文件的语义哈希表 */
  baselineModuleHashes?: Record<string, string>
  /** 显式发起时落盘的变更单 Markdown 相对路径 */
  changeRequestPath?: string
  /** 变更期间检测到改动的工程文件相对路径 */
  changedFiles: string[]
  /** 语义发生变化的 RTL 模块列表 */
  changedModules: string[]
  /** 扩散影响到的模块集合（直接改动模块 + 例化它们的父模块） */
  impactedModules: string[]
  /** 命中影响锥、需要定向回归的场景 ID */
  affectedScenarioIds: string[]
  /** 是否触及规格/架构/顶层端口等跨阶段边界 */
  crossPhaseBoundary: boolean
  /** 是否已由用户标记为非功能改动（豁免重跑） */
  waivedNonFunctional?: boolean
  /** 变更触发时是否自动暂停了运行中的 VERIF 循环 */
  autoPausedVerifLoop?: boolean
  /** 源阶段与受影响下游阶段的收口步骤 */
  steps: ChangePhaseStep[]
  createdAt: string
  updatedAt: string
  closedAt?: string
}

export interface ChangeTransactionEventPayload {
  projectId: string
  transaction: ChangeTransaction | null
}
