/**
 * MoonGlass 工作流包（WorkflowPack）三端共享契约与内置定义
 */

import { PHASE_ORDER, type GateRule, type Phase } from './types'
import { isValidPluginId, type PluginLicenseTier } from './plugin-contract'

export const BUILTIN_WORKFLOW_PACK_IDS = {
  ipFast: 'builtin.workflow-ip-fast',
  asic6Phase: 'builtin.workflow-asic-6phase',
  uvmVerif: 'builtin.workflow-uvm-verif',
  fpgaPrototype: 'builtin.workflow-fpga-prototype'
} as const

/** 新项目默认工作流包：前段融合设计（需求+架构+RTL+自测）→ 独立深度验证 → 综合交付 */
export const DEFAULT_WORKFLOW_PACK_ID = BUILTIN_WORKFLOW_PACK_IDS.ipFast

/** 历史无 workflowPackId 项目的兼容回退工作流包（完整六阶段） */
export const LEGACY_WORKFLOW_PACK_ID = BUILTIN_WORKFLOW_PACK_IDS.asic6Phase

export type WorkflowSessionScope = 'per-phase' | 'shared-design'

/** 融合设计会话共享的阶段集合（进入 VERIF/QA/SYNTH 仍保持独立会话） */
export const SHARED_DESIGN_PHASES: readonly Phase[] = ['REQ_SPEC', 'ARCH', 'RTL'] as const

export interface WorkflowPackDefinition {
  id: string
  version: string
  origin: 'builtin' | 'external'
  nameKey: string
  fallbackName?: string
  descriptionKey?: string
  fallbackDescription?: string
  licenseTier?: PluginLicenseTier
  phases: readonly Phase[]
  initialPhase: Phase
  defaultSkippedPhases?: readonly Phase[]
  /** 会话域策略：per-phase 按阶段隔离；shared-design 使 REQ_SPEC/ARCH/RTL 共享同一设计会话，进入 VERIF 仍强制独立 */
  sessionScope?: WorkflowSessionScope
  /** 是否允许在设计/RTL 阶段直接运行轻量冒烟仿真与快速综合摸底（不计入正式 VERIF 签核账本） */
  allowDesignBringupSim?: boolean
  /** 若可从快速模式一键升格为正式交付/签核模式，指向目标工作流包 ID */
  promotableToPackId?: string
  gateRules: readonly GateRule[]
  recommendedPluginsByPhase?: Partial<Record<Phase, string[]>>
  promptOverlay?: Partial<Record<Phase | 'global', string>>
}

/** 融合快速 IP 开发门禁规则表：松在过程、严在出口（冻结进独立 VERIF + 独立 VERIF 签核） */
export const BUILTIN_IP_FAST_GATE_RULES: readonly GateRule[] = [
  {
    from: 'RTL',
    to: 'VERIF',
    precondition: 'RTL 可编译且 Lint 零 Error、可综合、接口契约已冻结为可消费规格，准备移交独立验证会话',
    autoChecks: [
      'verible-lint-zero-error',
      'port-consistency',
      'yosys-synthesizable',
      'design-contract-frozen',
      'design-bringup-smoke'
    ]
  },
  {
    from: 'VERIF',
    to: 'SYNTH',
    precondition: '独立验证仿真通过、覆盖率达标、Scenario 闭环、无活跃行为替身且独立证据审查通过',
    autoChecks: [
      'line-coverage-gte-90',
      'branch-coverage-gte-85',
      'func-coverage-gte-80',
      'sim-passed',
      'no-active-stub-overrides',
      'verification-scenario-closure',
      'verification-evidence-review'
    ]
  }
] as const

/** 一键升格正式交付时增量审计的签核检查项（硬事实 + 交付级过程审计） */
export const PROMOTE_SIGNOFF_AUDIT_CHECK_IDS: readonly string[] = [
  'requirements-usable',
  'module-spec-usable',
  'interface-spec-usable',
  'rtm-complete',
  'verible-zero-error',
  'yosys-synthesizable',
  'cdc-passed',
  'sim-passed',
  'line-coverage-gte-90',
  'branch-coverage-gte-85',
  'func-coverage-gte-80',
  'no-active-stub-overrides',
  'verification-scenario-closure',
  'verification-evidence-review',
  'qa-spec-implementation-reviewed',
  'qa-verification-completeness',
  'qa-code-review-done',
  'qa-reset-review-documented',
  'qa-dead-logic-adjudicated'
] as const

const IP_FAST_GLOBAL_OVERLAY = [
  '当前项目运行在【IP 融合快速设计模式】（Design & Bring-up → Independent VERIF → SYNTH）：',
  '- 原则：松在过程、严在出口。需求澄清、架构/接口定义、RTL 编码、局部 Lint、冒烟仿真与快速综合摸底在当前连续设计会话内一气呵成，不拆碎为多段交接文档。',
  '- 人机断点最小化：仅在遇到影响外部可见行为的关键规格歧义，或准备冻结接口并移交独立 VERIF 之前请求工程师拍板；其余实现与调试细节自主推进。',
  '- 自主调度子 Agent：你拥有通用子 Agent 工具（scout 只读调研 / worker 通用执行 / reviewer 静态审查 / rtl-module-worker 重型模块），支持并行扇出与多轮续聊纠偏；何时拆分子任务完全由你自行判断，保持主会话上下文聚焦于全局架构与验收。'
].join('\n')

const IP_FAST_RTL_OVERLAY = [
  '【融合设计实现与自测阶段（Design & Bring-up）】',
  '1. 快速收敛外部契约：只需在工作区维护紧凑的活设计契约（如 docs/02_requirements/design_spec.md 或标准规格/接口文件），明确外部功能、端口、寄存器与关键时序/异常语义，即可直接进入 RTL 实现，无需提前铺齐 8 份冗长前置文档或做静态双审。',
  '2. 写代码与自测紧闭环：编写 RTL 并维护 rtl/design.json 与 rtl/filelist.f；你可以直接调用 run_verible_lint、check_synthesizability、run_simulation（bringup 冒烟仿真，结果落盘在 verification/results/bringup/，不污染正式 VERIF 签核账本）以及 run_logic_synthesis 快速摸底面积与时序，发现问题当场秒改。',
  '3. 冻结交接独立验证：当 RTL 冒烟跑通、接口稳定准备移交独立 VERIF 时，调用 crystallize_design_contract 一次性将最终定型的设计提炼并对齐为标准规格/接口契约（生成 contract-registry.json），随后向工程师汇总端口/功能摘要、冒烟结果与面积摸底，经拍板后进入独立 VERIF 会话。'
].join('\n')

/** 默认 6 阶段数字 IC 门禁规则表（与历史 GATE_RULES 完全一致） */
export const DEFAULT_ASIC_GATE_RULES: readonly GateRule[] = [
  { from: 'REQ_SPEC', to: 'ARCH', precondition: '需求、模块规格、接口规格与追溯矩阵可用于架构设计', autoChecks: ['requirements-usable', 'module-spec-usable', 'interface-spec-usable', 'rtm-complete', 'contract-layering'] },
  { from: 'ARCH', to: 'RTL', precondition: '总体架构和接口可用；复杂度超阈值时微架构文档必选；建议完成独立架构一致性 review（软告警不阻断）', autoChecks: ['block-diagram-parsable', 'interface-signals-nonempty', 'module-partition-sane', 'clock-reset-defined', 'arch-consistency-review', 'external-executable-binding'] },
  { from: 'RTL', to: 'VERIF', precondition: '可编译 RTL + 端口提取通过；建议完成独立语义一致性 review（软告警不阻断）', autoChecks: ['verible-lint-zero-error', 'port-consistency', 'rtl-semantic-review'] },
  { from: 'VERIF', to: 'QA', precondition: '覆盖率、Scenario 闭环与独立证据审查报告', autoChecks: ['line-coverage-gte-90', 'branch-coverage-gte-85', 'func-coverage-gte-80', 'sim-passed', 'no-active-stub-overrides', 'verification-scenario-closure', 'verification-evidence-review'] },
  { from: 'QA', to: 'SYNTH', precondition: 'Lint/CDC/代码审查通过，语义实现与验证完备性已终审，覆盖率无退化', autoChecks: ['verible-zero-error', 'yosys-synthesizable', 'cdc-passed', 'line-coverage-gte-90', 'branch-coverage-gte-85', 'func-coverage-gte-80', 'no-active-stub-overrides', 'qa-spec-implementation-reviewed', 'qa-verification-completeness', 'qa-code-review-done', 'qa-reset-review-documented', 'qa-dead-logic-adjudicated'] }
] as const

const BUILTIN_UVM_GATE_RULES: readonly GateRule[] = [
  {
    from: 'VERIF',
    to: 'QA',
    precondition: '验证覆盖率达标、Scenario 闭环、仿真通过、无活跃行为替身且独立证据审查通过',
    autoChecks: [
      'line-coverage-gte-90',
      'branch-coverage-gte-85',
      'func-coverage-gte-80',
      'sim-passed',
      'no-active-stub-overrides',
      'verification-scenario-closure',
      'verification-evidence-review'
    ]
  }
]

const BUILTIN_FPGA_GATE_RULES: readonly GateRule[] = [
  DEFAULT_ASIC_GATE_RULES[0],
  DEFAULT_ASIC_GATE_RULES[1],
  {
    from: 'RTL',
    to: 'VERIF',
    precondition: 'RTL Lint 零 Error 且端口一致性通过即可进入原型验证',
    autoChecks: ['verible-lint-zero-error', 'port-consistency']
  },
  {
    from: 'VERIF',
    to: 'SYNTH',
    precondition: '原型验证基本回归通过且覆盖率无显著缺失，可进入 FPGA 综合实现',
    autoChecks: ['sim-passed', 'verible-zero-error', 'yosys-synthesizable', 'line-coverage-gte-90', 'no-active-stub-overrides']
  }
]

/** 构造 4 个官方内置工作流包的新副本，避免调用方修改共享引用 */
export function createBuiltinWorkflowPacks(): WorkflowPackDefinition[] {
  return [
    {
      id: BUILTIN_WORKFLOW_PACK_IDS.ipFast,
      version: '2.0.0',
      origin: 'builtin',
      nameKey: 'pluginsUi.workflowPackItems.ipFast.name',
      fallbackName: 'IP 融合快速设计（默认）',
      descriptionKey: 'pluginsUi.workflowPackItems.ipFast.description',
      fallbackDescription: '需求、架构、RTL 与冒烟自测在单会话内连续完成，冻结后移交独立验证会话并进入综合交付；可随时一键升格为正式交付签核模式。',
      licenseTier: 'community',
      phases: ['RTL', 'VERIF', 'SYNTH'],
      initialPhase: 'RTL',
      defaultSkippedPhases: ['REQ_SPEC', 'ARCH', 'QA'],
      sessionScope: 'shared-design',
      allowDesignBringupSim: true,
      promotableToPackId: BUILTIN_WORKFLOW_PACK_IDS.asic6Phase,
      gateRules: BUILTIN_IP_FAST_GATE_RULES.map((rule) => ({ ...rule, autoChecks: [...rule.autoChecks] })),
      recommendedPluginsByPhase: {
        RTL: ['builtin.design-browser', 'builtin.files'],
        VERIF: ['builtin.verif-posture', 'builtin.verif-run'],
        SYNTH: ['builtin.project-dashboard', 'builtin.files']
      },
      promptOverlay: {
        global: IP_FAST_GLOBAL_OVERLAY,
        RTL: IP_FAST_RTL_OVERLAY
      }
    },
    {
      id: BUILTIN_WORKFLOW_PACK_IDS.asic6Phase,
      version: '2.0.0',
      origin: 'builtin',
      nameKey: 'pluginsUi.workflowPackItems.asic6.name',
      fallbackName: '复杂子系统 / 合规六阶段流程',
      descriptionKey: 'pluginsUi.workflowPackItems.asic6.description',
      fallbackDescription: '面向复杂子系统或强合规流片交付，完整保留需求、架构、RTL、独立验证、QA 终审到综合收口全部六个阶段与严苛门禁。',
      licenseTier: 'community',
      phases: [...PHASE_ORDER],
      initialPhase: 'REQ_SPEC',
      sessionScope: 'per-phase',
      allowDesignBringupSim: false,
      gateRules: DEFAULT_ASIC_GATE_RULES.map((rule) => ({ ...rule, autoChecks: [...rule.autoChecks] })),
      recommendedPluginsByPhase: {
        REQ_SPEC: ['builtin.files', 'builtin.flow-board'],
        ARCH: ['builtin.design-browser', 'builtin.files'],
        RTL: ['builtin.design-browser', 'builtin.files'],
        VERIF: ['builtin.verif-posture', 'builtin.verif-run'],
        QA: ['builtin.verif-posture', 'builtin.flow-board'],
        SYNTH: ['builtin.project-dashboard', 'builtin.files']
      }
    },
    {
      id: BUILTIN_WORKFLOW_PACK_IDS.uvmVerif,
      version: '2.0.0',
      origin: 'builtin',
      nameKey: 'pluginsUi.workflowPackItems.uvmVerif.name',
      fallbackName: 'UVM 独立验证专项流程',
      descriptionKey: 'pluginsUi.workflowPackItems.uvmVerif.description',
      fallbackDescription: '面向独立 UVM 验证团队，聚焦覆盖率、Scenario 闭环、证据审查与验证完备性签核。',
      licenseTier: 'community',
      phases: ['VERIF', 'QA'],
      initialPhase: 'VERIF',
      defaultSkippedPhases: ['REQ_SPEC', 'ARCH', 'RTL', 'SYNTH'],
      sessionScope: 'per-phase',
      allowDesignBringupSim: false,
      gateRules: BUILTIN_UVM_GATE_RULES.map((rule) => ({ ...rule, autoChecks: [...rule.autoChecks] })),
      recommendedPluginsByPhase: {
        VERIF: ['builtin.verif-posture', 'builtin.verif-run'],
        QA: ['builtin.verif-posture', 'builtin.project-dashboard']
      }
    },
    {
      id: BUILTIN_WORKFLOW_PACK_IDS.fpgaPrototype,
      version: '2.0.0',
      origin: 'builtin',
      nameKey: 'pluginsUi.workflowPackItems.fpgaPrototype.name',
      fallbackName: 'FPGA 快速原型流程',
      descriptionKey: 'pluginsUi.workflowPackItems.fpgaPrototype.description',
      fallbackDescription: '跳过独立 QA 签核阶段，精简 RTL、原型验证与综合实现门禁，加速 FPGA 原型迭代。',
      licenseTier: 'community',
      phases: ['REQ_SPEC', 'ARCH', 'RTL', 'VERIF', 'SYNTH'],
      initialPhase: 'REQ_SPEC',
      defaultSkippedPhases: ['QA'],
      sessionScope: 'shared-design',
      allowDesignBringupSim: true,
      promotableToPackId: BUILTIN_WORKFLOW_PACK_IDS.asic6Phase,
      gateRules: BUILTIN_FPGA_GATE_RULES.map((rule) => ({ ...rule, autoChecks: [...rule.autoChecks] })),
      recommendedPluginsByPhase: {
        REQ_SPEC: ['builtin.files'],
        ARCH: ['builtin.design-browser'],
        RTL: ['builtin.design-browser', 'builtin.files'],
        VERIF: ['builtin.verif-run', 'builtin.verif-posture'],
        SYNTH: ['builtin.project-dashboard']
      }
    }
  ]
}

/** 判断阶段是否属于前段融合设计域（REQ_SPEC / ARCH / RTL） */
export function isSharedDesignPhase(phase: Phase): boolean {
  return SHARED_DESIGN_PHASES.includes(phase)
}

/** 判断工作流包是否启用前段融合设计（默认 IP 快速设计或开启 design bring-up 的包） */
export function isFastDesignPack(pack: Pick<WorkflowPackDefinition, 'id' | 'sessionScope' | 'allowDesignBringupSim'> | undefined): boolean {
  if (!pack) return false
  return pack.id === BUILTIN_WORKFLOW_PACK_IDS.ipFast || pack.allowDesignBringupSim === true
}

/** 获取当前工作流包中的下一目标阶段；若当前阶段不在包内则回退相邻 PHASE_ORDER */
export function nextPhaseInPack(currentPhase: Phase, pack?: Pick<WorkflowPackDefinition, 'phases'>): Phase | undefined {
  if (pack && pack.phases.length > 0) {
    const idx = pack.phases.indexOf(currentPhase)
    if (idx >= 0) return pack.phases[idx + 1]
    const orderIdx = PHASE_ORDER.indexOf(currentPhase)
    return pack.phases.find((phase) => PHASE_ORDER.indexOf(phase) > orderIdx)
  }
  return PHASE_ORDER[PHASE_ORDER.indexOf(currentPhase) + 1]
}

/** 获取当前工作流包中的上一阶段；若当前阶段不在包内则回退相邻 PHASE_ORDER */
export function prevPhaseInPack(currentPhase: Phase, pack?: Pick<WorkflowPackDefinition, 'phases'>): Phase | undefined {
  if (pack && pack.phases.length > 0) {
    const idx = pack.phases.indexOf(currentPhase)
    if (idx > 0) return pack.phases[idx - 1]
    if (idx === 0) return undefined
    const orderIdx = PHASE_ORDER.indexOf(currentPhase)
    return [...pack.phases].reverse().find((phase) => PHASE_ORDER.indexOf(phase) < orderIdx)
  }
  return PHASE_ORDER[PHASE_ORDER.indexOf(currentPhase) - 1]
}

const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor'])
const LICENSE_TIERS: readonly PluginLicenseTier[] = ['community', 'pro', 'enterprise']
const PROMPT_OVERLAY_KEYS: readonly string[] = ['global', ...PHASE_ORDER]

function isStrictPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function hasOnlyOwnKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  if (Object.getOwnPropertySymbols(value).length > 0) return false
  for (const key of Object.getOwnPropertyNames(value)) {
    if (RESERVED_KEYS.has(key) || !allowed.includes(key)) return false
  }
  return true
}

function isShortText(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength && !/[\0\r\n]/.test(value)
}

function isValidPhaseSequence(value: unknown): value is Phase[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > PHASE_ORDER.length) return false
  let previousIndex = -1
  for (const item of value) {
    if (typeof item !== 'string' || !(PHASE_ORDER as readonly string[]).includes(item)) return false
    const index = PHASE_ORDER.indexOf(item as Phase)
    if (index <= previousIndex) return false
    previousIndex = index
  }
  return true
}

/** 白名单严格校验 WorkflowPack 定义；非法输入返回 null，通过则返回无共享引用的归一化副本 */
export function validateWorkflowPackDefinition(raw: unknown): WorkflowPackDefinition | null {
  if (!isStrictPlainObject(raw)) return null
  if (!hasOnlyOwnKeys(raw, [
    'id', 'version', 'origin', 'nameKey', 'fallbackName', 'descriptionKey', 'fallbackDescription',
    'licenseTier', 'phases', 'initialPhase', 'defaultSkippedPhases',
    'sessionScope', 'allowDesignBringupSim', 'promotableToPackId',
    'gateRules', 'recommendedPluginsByPhase', 'promptOverlay'
  ])) return null

  if (typeof raw.id !== 'string' || !isValidPluginId(raw.id)) return null
  if (typeof raw.version !== 'string' || !isShortText(raw.version, 64)) return null
  if (raw.origin !== 'builtin' && raw.origin !== 'external') return null
  if (!isShortText(raw.nameKey, 256)) return null
  if (raw.fallbackName !== undefined && !isShortText(raw.fallbackName, 256)) return null
  if (raw.descriptionKey !== undefined && !isShortText(raw.descriptionKey, 256)) return null
  if (raw.fallbackDescription !== undefined && (typeof raw.fallbackDescription !== 'string' || raw.fallbackDescription.length > 2048 || raw.fallbackDescription.includes('\0'))) return null
  if (raw.licenseTier !== undefined && !LICENSE_TIERS.includes(raw.licenseTier as PluginLicenseTier)) return null
  if (raw.sessionScope !== undefined && raw.sessionScope !== 'per-phase' && raw.sessionScope !== 'shared-design') return null
  if (raw.allowDesignBringupSim !== undefined && typeof raw.allowDesignBringupSim !== 'boolean') return null
  if (raw.promotableToPackId !== undefined && (typeof raw.promotableToPackId !== 'string' || !isValidPluginId(raw.promotableToPackId))) return null

  if (!isValidPhaseSequence(raw.phases)) return null
  const phases = raw.phases as Phase[]
  if (typeof raw.initialPhase !== 'string' || !(PHASE_ORDER as readonly string[]).includes(raw.initialPhase)) return null
  const initialPhase = raw.initialPhase as Phase
  if (!phases.includes(initialPhase)) return null

  let defaultSkippedPhases: Phase[] | undefined
  if (raw.defaultSkippedPhases !== undefined) {
    if (!Array.isArray(raw.defaultSkippedPhases) || raw.defaultSkippedPhases.length > PHASE_ORDER.length) return null
    defaultSkippedPhases = []
    for (const item of raw.defaultSkippedPhases) {
      if (typeof item !== 'string' || !(PHASE_ORDER as readonly string[]).includes(item)) return null
      const phase = item as Phase
      if (phase === initialPhase || defaultSkippedPhases.includes(phase)) return null
      defaultSkippedPhases.push(phase)
    }
  }

  if (!Array.isArray(raw.gateRules) || raw.gateRules.length > 64) return null
  const gateRules: GateRule[] = []
  for (const item of raw.gateRules) {
    if (!isStrictPlainObject(item) || !hasOnlyOwnKeys(item, ['from', 'to', 'precondition', 'autoChecks'])) return null
    if (typeof item.from !== 'string' || !(PHASE_ORDER as readonly string[]).includes(item.from)) return null
    if (typeof item.to !== 'string' || !(PHASE_ORDER as readonly string[]).includes(item.to)) return null
    if (PHASE_ORDER.indexOf(item.from as Phase) >= PHASE_ORDER.indexOf(item.to as Phase)) return null
    if (typeof item.precondition !== 'string' || item.precondition.length > 2048 || item.precondition.includes('\0')) return null
    if (!Array.isArray(item.autoChecks) || item.autoChecks.length > 256) return null
    const autoChecks: string[] = []
    for (const checkId of item.autoChecks) {
      if (typeof checkId !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(checkId)) return null
      autoChecks.push(checkId)
    }
    gateRules.push({ from: item.from as Phase, to: item.to as Phase, precondition: item.precondition, autoChecks })
  }

  let recommendedPluginsByPhase: Partial<Record<Phase, string[]>> | undefined
  if (raw.recommendedPluginsByPhase !== undefined) {
    if (!isStrictPlainObject(raw.recommendedPluginsByPhase)) return null
    const phaseKeys = Object.keys(raw.recommendedPluginsByPhase)
    if (!hasOnlyOwnKeys(raw.recommendedPluginsByPhase, PHASE_ORDER)) return null
    recommendedPluginsByPhase = {}
    for (const phase of phaseKeys) {
      const ids = raw.recommendedPluginsByPhase[phase]
      if (!Array.isArray(ids) || ids.length > 64) return null
      const normalizedIds: string[] = []
      for (const id of ids) {
        if (typeof id !== 'string' || !isValidPluginId(id)) return null
        if (!normalizedIds.includes(id)) normalizedIds.push(id)
      }
      recommendedPluginsByPhase[phase as Phase] = normalizedIds
    }
  }

  let promptOverlay: Partial<Record<Phase | 'global', string>> | undefined
  if (raw.promptOverlay !== undefined) {
    if (!isStrictPlainObject(raw.promptOverlay) || !hasOnlyOwnKeys(raw.promptOverlay, PROMPT_OVERLAY_KEYS)) return null
    promptOverlay = {}
    for (const key of Object.keys(raw.promptOverlay)) {
      const content = raw.promptOverlay[key]
      if (typeof content !== 'string' || content.length > 65536 || content.includes('\0')) return null
      promptOverlay[key as Phase | 'global'] = content
    }
  }

  return {
    id: raw.id,
    version: raw.version,
    origin: raw.origin,
    nameKey: raw.nameKey,
    ...(raw.fallbackName !== undefined ? { fallbackName: raw.fallbackName } : {}),
    ...(raw.descriptionKey !== undefined ? { descriptionKey: raw.descriptionKey } : {}),
    ...(raw.fallbackDescription !== undefined ? { fallbackDescription: raw.fallbackDescription } : {}),
    ...(raw.licenseTier !== undefined ? { licenseTier: raw.licenseTier as PluginLicenseTier } : {}),
    phases: [...phases],
    initialPhase,
    ...(defaultSkippedPhases !== undefined ? { defaultSkippedPhases } : {}),
    ...(raw.sessionScope !== undefined ? { sessionScope: raw.sessionScope as WorkflowSessionScope } : {}),
    ...(raw.allowDesignBringupSim !== undefined ? { allowDesignBringupSim: raw.allowDesignBringupSim as boolean } : {}),
    ...(raw.promotableToPackId !== undefined ? { promotableToPackId: raw.promotableToPackId as string } : {}),
    gateRules,
    ...(recommendedPluginsByPhase !== undefined ? { recommendedPluginsByPhase } : {}),
    ...(promptOverlay !== undefined ? { promptOverlay } : {})
  }
}
