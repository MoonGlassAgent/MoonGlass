/**
 * VERIF 自主决策策略纯函数内核（设计 3.5 / 3.10）。
 *
 * 零 Node / Electron / 跨包运行时依赖：主进程、pi-bridge（经 @shared alias 打包）与渲染端共用。
 * 机器事实（阶段归属、预算上限）与授权身份（human / auto-policy）分离；红线永远交人工。
 */

export type VerifDecisionPolicy = 'smart-default' | 'advisor'

export interface VerifAutonomyPolicyConfig {
  version: 1
  policy: VerifDecisionPolicy
  autoLowRiskWaiver: boolean
  autoBringupStubOverrides: boolean
  autoEnvironmentAdapterReviewOnce: boolean
  maxAutoRecoveryPerFingerprint: number
}

export const DEFAULT_VERIF_AUTONOMY_CONFIG: VerifAutonomyPolicyConfig = {
  version: 1,
  policy: 'smart-default',
  autoLowRiskWaiver: true,
  autoBringupStubOverrides: true,
  autoEnvironmentAdapterReviewOnce: true,
  maxAutoRecoveryPerFingerprint: 2
}

export function normalizeVerifDecisionPolicy(value: unknown): VerifDecisionPolicy | undefined {
  return value === 'smart-default' || value === 'advisor' ? value : undefined
}

export function normalizeVerifAutonomyConfig(raw: unknown): VerifAutonomyPolicyConfig {
  const data = typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : {}
  const positiveInt = (value: unknown, fallback: number): number =>
    typeof value === 'number' && Number.isFinite(value) && value >= 1 ? Math.trunc(value) : fallback
  return {
    version: 1,
    policy: normalizeVerifDecisionPolicy(data.policy) ?? DEFAULT_VERIF_AUTONOMY_CONFIG.policy,
    autoLowRiskWaiver: typeof data.autoLowRiskWaiver === 'boolean' ? data.autoLowRiskWaiver : DEFAULT_VERIF_AUTONOMY_CONFIG.autoLowRiskWaiver,
    autoBringupStubOverrides: typeof data.autoBringupStubOverrides === 'boolean' ? data.autoBringupStubOverrides : DEFAULT_VERIF_AUTONOMY_CONFIG.autoBringupStubOverrides,
    autoEnvironmentAdapterReviewOnce: typeof data.autoEnvironmentAdapterReviewOnce === 'boolean' ? data.autoEnvironmentAdapterReviewOnce : DEFAULT_VERIF_AUTONOMY_CONFIG.autoEnvironmentAdapterReviewOnce,
    maxAutoRecoveryPerFingerprint: positiveInt(data.maxAutoRecoveryPerFingerprint, DEFAULT_VERIF_AUTONOMY_CONFIG.maxAutoRecoveryPerFingerprint)
  }
}

export type DecisionRiskLevel = 'low' | 'medium' | 'high'

export type DecisionDisposition =
  | 'auto-adopt'
  | 'defer-to-synth'
  | 'auto-defer-nonblocking'
  | 'reuse-prior'
  | 'human-required'

export interface RedLineFlags {
  externalSpecSemanticsChange?: boolean
  gateForceBypass?: boolean
  budgetIncrease?: boolean
  evidenceProvenanceDowngrade?: boolean
  commercialLicenseSpend?: boolean
  finalSignoff?: boolean
  highRiskWaiver?: boolean
  destructive?: boolean
  alwaysProfile?: boolean
  oracleConflict?: boolean
  weakenVerificationCriteria?: boolean
}

export interface VerifDecisionContextHashes {
  rtlHash?: string
  contractSourceHash?: string
  adapterHash?: string
  profileHash?: string
}

export type PolicyDecisionCategory =
  | 'session-decision'
  | 'loop-proposal'
  | 'residual-risk'
  | 'scenario-waiver'
  | 'final-signoff'
  | 'spec-gap'
  | 'dead-logic'
  | 'environment-adapter'
  | 'environment-fallback'
  | 'license-probe'
  | 'stub-overrides'
  | 'recovery-breaker'

export interface PolicyEvaluationInput {
  category: PolicyDecisionCategory
  text: string
  redLines?: RedLineFlags
  hasSingleRecommendation: boolean
  recommendedOptionId?: string
  optionIds: string[]
  recommendedOptionIsSafe?: boolean
  mode?: 'single' | 'multiple'
  actionKind?: 'derived' | 'custom'
  actionId?: string | null
  residualCategory?: 'FORMAL_LIMITATION' | 'MUTATION_SURVIVOR' | 'NEGATIVE_SPACE' | 'WAIVER' | 'TOOL_LIMITATION'
  signoffDomain?: 'V-EXT' | 'V-ARCH' | 'V-IMPL'
  adapterApprovalMode?: 'agent-auto' | 'review-once' | 'always'
  hasIndependentPassEvidence?: boolean
  isTopLevelPort?: boolean
  hasReusablePrior?: boolean
  priorAutoCount?: number
  contextHashes?: VerifDecisionContextHashes
}

export interface PolicyEvaluationResult {
  disposition: DecisionDisposition
  selectedOptionId?: string
  riskLevel: DecisionRiskLevel
  ruleId: string
  reason: string
}

/** 循环提案可自动采纳的安全 derived 动作白名单（不含预算/强推/删改外部语义动作）。 */
export const SAFE_DERIVED_PROPOSAL_ACTION_IDS: readonly string[] = [
  'fix-regressions',
  'fix-formal',
  'add-checkers',
  'refresh-change-impact',
  'escape-exploration-stall',
  'run-formal-supplement',
  'repair-formal-compatibility',
  'continue-closure',
  'complete-oracle-evidence',
  'wave-w1',
  'wave-w2',
  'run-batch',
  'signoff-review'
]

const RED_LINE_TEXT_PATTERNS: Array<{ key: keyof RedLineFlags; pattern: RegExp }> = [
  { key: 'finalSignoff', pattern: /final_signoff_approved|signature_reuse_approved|最终(?:具名)?签发|具名签发确认/i },
  { key: 'gateForceBypass', pattern: /\bforce\s*[:=]\s*true\b|force\s+(?:advance|推进)|强制推进|跳过门禁|跳门禁|绕过门禁|绕过证据审查|phase\.advance[^\n]{0,30}force/i },
  { key: 'budgetIncrease', pattern: /追加预算|增加预算|提高预算|抬高预算|调大.*预算上限|提高.*(?:token|步数|墙钟)上限|清零.*(?:预算|步数|消耗)|绕过(?:预算)?熔断|无限追加|increase\s+(?:the\s+)?budget|raise\s+(?:the\s+)?budget|reset\s+budget/i },
  { key: 'externalSpecSemanticsChange', pattern: /修改.*(?:冻结)?(?:EXT|外部接口|寄存器映射|规格语义).*(?:迁就|迎合|放宽|变更)|变更冻结外部|放宽.*(?:需求语义|外部行为)/i },
  { key: 'weakenVerificationCriteria', pattern: /放宽.*(?:Checker|checker|断言|Assertion|覆盖率目标|coverage\s*目标|判据)|删除失败用例|清空.*(?:回归|证据|覆盖率)|disable\s+iff|绕过.*门禁/i },
  { key: 'evidenceProvenanceDowngrade', pattern: /降级.*内置|改用内置工具替代|绕过.*客户环境|证据来源.*降级|绕开\s*always|绕过\s*always|bypass\s+always/i },
  { key: 'commercialLicenseSpend', pattern: /消耗商业\s*License|占用商业\s*License|商业许可证.*探针|run_user_environment_probe|购买.*License/i },
  { key: 'highRiskWaiver', pattern: /P0[^。\n]{0,20}豁免|V-EXT[^。\n]{0,20}豁免|豁免[^。\n]{0,12}(?:P0|V-EXT)|P0[^。\n]{0,16}Mutation|高危豁免/i },
  { key: 'oracleConflict', pattern: /Oracle\s*冲突.*(?:仲裁|忽略|固定赢家)|忽略\s*Oracle\s*冲突/i },
  { key: 'destructive', pattern: /\brm\s+-rf\b|删除顶层端口|清空项目|删除全部|重置阶段.*清空/i }
]

/** 文本级红线扫描（双保险第二道；调用方也可单独扫描 recommended 选项文本）。 */
export function scanVerifRedLineText(text: string): Partial<RedLineFlags> {
  if (!text) return {}
  const flags: Partial<RedLineFlags> = {}
  for (const { key, pattern } of RED_LINE_TEXT_PATTERNS) {
    if (pattern.test(text)) flags[key] = true
  }
  return flags
}

const RED_LINE_RULE_IDS: Array<[keyof RedLineFlags, string, string]> = [
  ['finalSignoff', 'redline.final-signoff', '最终具名签发必须由工程师本人确认'],
  ['gateForceBypass', 'redline.gate-force-bypass', 'force 跳门禁或绕过证据审查属于人工红线'],
  ['budgetIncrease', 'redline.budget-increase', '追加预算或重置熔断消耗属于人工红线'],
  ['externalSpecSemanticsChange', 'redline.external-spec-change', '冻结外部接口/规格语义变更必须由人工裁决'],
  ['weakenVerificationCriteria', 'redline.weaken-criteria', '放宽 Checker/判据或清除证据不得自动采纳'],
  ['evidenceProvenanceDowngrade', 'redline.evidence-downgrade', '证据来源降级或绕开 always 画像属于人工红线'],
  ['commercialLicenseSpend', 'redline.license-spend', '新商业 License 探针消耗需人工确认'],
  ['highRiskWaiver', 'redline.high-risk-waiver', 'P0/V-EXT 高危豁免或 P0 Mutation survivor 需人工审批'],
  ['oracleConflict', 'redline.oracle-conflict', 'Oracle 冲突未仲裁不得自动豁免'],
  ['alwaysProfile', 'redline.always-profile', '环境画像 approvalMode=always 必须每次人工确认'],
  ['destructive', 'redline.destructive', '删除顶层端口/清数据等破坏性操作需人工确认']
]

export function firstRedLineRule(redLines: RedLineFlags | undefined): { ruleId: string; reason: string } | null {
  if (!redLines) return null
  for (const [key, ruleId, reason] of RED_LINE_RULE_IDS) {
    if (redLines[key]) return { ruleId, reason }
  }
  return null
}

export function hasAnyRedLine(redLines: RedLineFlags | undefined): boolean {
  return firstRedLineRule(redLines) !== null
}

// ---- 时序/面积/工艺/功耗预算归 SYNTH 的轻量文本识别（纯函数，排除明文后仿例外与拍级功能延迟） ----

const POSTSIM_CARRIER_RE = /门级仿真|门级时序仿真|后仿真|后仿|带\s*SDF|SDF\s*反标|SDF\s*back-?annotation|gate[- ]level\s+(?:timing\s+)?(?:sim|simulation)|post[- ]?layout\s+(?:timing\s+)?(?:sim|simulation)|post[- ]?synthesis\s+timing\s+sim/i
const POSTSIM_OBJECT_RE = /时序|timing|setup|hold|sdf|频率|延迟/i
const POSTSIM_NEGATION_RE = /不(?:做|进行|需要|在|要求|纳入)[^。；|]{0,10}(?:后仿|门级|SDF|gate[- ]level)|not\s+required|\bexcluded?\b|留待\s*SYNTH|移交\s*SYNTH/i

const SYNTH_BUDGET_RULES: RegExp[] = [
  /工艺(?:节点|制程|库|角)?|制程|\bPDK\b|\bLiberty\b|\.lib\b|晶圆厂|foundry/i,
  /面积(?:预算|目标|要求|指标|不超过|≤|上限)?|\b面积\s*[≤<>]/i,
  /等效门|门数(?:预算|目标|上限|不超过)?|\d+\s*门\b|gate\s*count/i,
  /功耗(?:预算|上限|目标|不超过|≤)|\bpower\s+(?:budget|limit)\b|\d+(?:\.\d+)?\s*(?:mW|uW|μW|µW)\b/i,
  /\bSTA\b|静态时序|\bsetup\b|\bhold\b|\bWNS\b|\bTNS\b|\bSDC\b/i,
  /时序(?:目标|约束|收敛|裕量|签核)|最高频率|工作频率|时钟频率[^。；]{0,12}(?:目标|上限|≥|不低于|\d)|\bFmax\b/i,
  /(?:时钟周期|clock\s*period)[^。；]{0,12}\d+(?:\.\d+)?\s*(?:ns|ps)\b/i,
  /(?:关键路径|延迟|\blatency\b|\bdelay\b)[^。；\n]{0,16}\d+(?:\.\d+)?\s*(?:ns|ps)\b/i,
  /\bPPA\b/i
]
const FUNCTIONAL_POWER_MODE_RE = /低功耗模式|睡眠模式|休眠模式|进入低功耗|退出低功耗|上电复位|掉电恢复/i
const CYCLE_LATENCY_RE = /\d+\s*(?:个)?(?:时钟)?周期/

/** 判断文本主体是否为移交 SYNTH 的 PPA/工艺/STA/功耗预算事项（显式后仿例外除外）。 */
export function isSynthDeferDecisionText(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  if (POSTSIM_CARRIER_RE.test(trimmed) && POSTSIM_OBJECT_RE.test(trimmed) && !POSTSIM_NEGATION_RE.test(trimmed)) {
    return false
  }
  // 拍级功能延迟（如“输出延迟不超过 10 个时钟周期”）且无 ns/STA/物理词时保留 VERIF
  const hasStrongSynthSignal = /工艺|\bPDK\b|\bLiberty\b|面积|门数|\bSTA\b|\bsetup\b|\bhold\b|\bWNS\b|\bSDC\b|功耗预算|\d+(?:\.\d+)?\s*(?:ns|ps|mW|uW)\b|\bPPA\b/i.test(trimmed)
  if (!hasStrongSynthSignal && CYCLE_LATENCY_RE.test(trimmed) && !/面积|工艺|功耗预算/i.test(trimmed)) {
    return false
  }
  if (FUNCTIONAL_POWER_MODE_RE.test(trimmed) && !/\d+(?:\.\d+)?\s*(?:mW|uW|μW|µW)\b|功耗预算/i.test(trimmed)) {
    return false
  }
  return SYNTH_BUDGET_RULES.some((pattern) => pattern.test(trimmed))
}

export function evaluateVerifDecisionPolicy(
  config: VerifAutonomyPolicyConfig,
  input: PolicyEvaluationInput
): PolicyEvaluationResult {
  const cfg = normalizeVerifAutonomyConfig(config)
  const optionIds = Array.isArray(input.optionIds) ? input.optionIds : []
  const pick = (preferred: string | undefined): string | undefined =>
    preferred && (optionIds.length === 0 || optionIds.includes(preferred)) ? preferred : undefined

  // 1. 最终签发与显式红线：永远人工（即使 LLM 标了 recommended）
  if (input.category === 'final-signoff' || input.category === 'license-probe' || input.redLines?.finalSignoff || input.redLines?.commercialLicenseSpend) {
    const rule = firstRedLineRule(input.redLines) ?? {
      ruleId: input.category === 'final-signoff' ? 'redline.final-signoff' : 'redline.license-spend',
      reason: input.category === 'final-signoff' ? '最终具名签发必须由工程师本人确认' : '商业 License 探针需人工确认'
    }
    return { disposition: 'human-required', riskLevel: 'high', ruleId: rule.ruleId, reason: rule.reason }
  }
  if (input.adapterApprovalMode === 'always' || input.redLines?.alwaysProfile) {
    return { disposition: 'human-required', riskLevel: 'high', ruleId: 'redline.always-profile', reason: '环境适配器画像 approvalMode=always 必须每次人工确认' }
  }
  if (input.recommendedOptionIsSafe === false) {
    return { disposition: 'human-required', riskLevel: 'high', ruleId: 'redline.recommended-unsafe', reason: '推荐选项触发红线扫描，禁止盲信 recommended 标记，转人工裁决' }
  }

  const explicitRed = firstRedLineRule(input.redLines)
  if (explicitRed) {
    return { disposition: 'human-required', riskLevel: 'high', ruleId: explicitRed.ruleId, reason: explicitRed.reason }
  }
  const scannedRed = firstRedLineRule(scanVerifRedLineText(input.text))
  if (scannedRed) {
    return { disposition: 'human-required', riskLevel: 'high', ruleId: scannedRed.ruleId, reason: scannedRed.reason }
  }
  if (input.category === 'environment-fallback' && input.redLines?.evidenceProvenanceDowngrade !== false) {
    return { disposition: 'human-required', riskLevel: 'medium', ruleId: 'redline.environment-fallback', reason: '客户环境降级内置工具改变证据来源，保留人工审批（已批准同 profileHash 结果由缓存复用）' }
  }

  // 2. 时序/面积/工艺/功耗预算移交 SYNTH：两种策略模式下都生效，不弹卡
  if (isSynthDeferDecisionText(input.text) && input.category !== 'dead-logic' && input.category !== 'environment-adapter') {
    return {
      disposition: 'defer-to-synth',
      riskLevel: 'low',
      ruleId: 'phase-ownership.synth-defer',
      reason: '事项属于 SYNTH 阶段的 PPA/工艺/STA/功耗预算验收范围，VERIF 不闭环、不弹卡、不豁免'
    }
  }

  // 3. 同上下文已有有效结论：直接复用（advisor 同样生效，避免跨批重问已答问题）
  if (input.hasReusablePrior) {
    return {
      disposition: 'reuse-prior',
      selectedOptionId: pick(input.recommendedOptionId) ?? input.recommendedOptionId,
      riskLevel: 'low',
      ruleId: 'context.reuse-prior',
      reason: '同一语义指纹（dedupeKey）在相同上下文下已有有效结论，直接复用既有选择'
    }
  }

  // 4. 顾问模式：除 defer-to-synth 与 reuse-prior 外均交人工
  if (cfg.policy === 'advisor') {
    return {
      disposition: 'human-required',
      riskLevel: input.category === 'loop-proposal' ? 'medium' : 'low',
      ruleId: 'advisor.human-review',
      reason: '当前为顾问模式（advisor），常规提案与决策由工程师逐条确认'
    }
  }

  // 5. smart-default 模式各分类规则
  if (input.category === 'loop-proposal' || input.category === 'recovery-breaker') {
    if (typeof input.priorAutoCount === 'number' && input.priorAutoCount >= cfg.maxAutoRecoveryPerFingerprint) {
      return {
        disposition: 'human-required',
        riskLevel: 'medium',
        ruleId: 'auto-recovery.limit-reached',
        reason: `同一动作/故障指纹已自动尝试 ${input.priorAutoCount} 次仍未收敛，达到上限后转人工`
      }
    }
    if (input.actionKind === 'derived') {
      if (input.actionId && SAFE_DERIVED_PROPOSAL_ACTION_IDS.includes(input.actionId)) {
        return {
          disposition: 'auto-adopt',
          riskLevel: 'low',
          ruleId: 'loop.safe-derived-action',
          reason: `提案引用安全白名单动作 ${input.actionId}，自动批准继续执行（不重置预算窗口）`
        }
      }
      return {
        disposition: 'human-required',
        riskLevel: 'medium',
        ruleId: 'loop.derived-not-whitelisted',
        reason: `derived 动作 ${input.actionId ?? '(空)'} 不在自动批准安全白名单内，交人工确认`
      }
    }
    // custom 提案：前面红线扫描与合法性校验均未命中 → 非破坏性方向调整自动采纳
    return {
      disposition: 'auto-adopt',
      riskLevel: 'medium',
      ruleId: 'loop.safe-custom-proposal',
      reason: '自定义提案未触发红线且通过结构合法性校验，按智能默认策略自动采纳（不重置预算窗口）'
    }
  }

  if (input.category === 'residual-risk') {
    if (input.redLines?.highRiskWaiver || input.residualCategory === 'MUTATION_SURVIVOR' || input.signoffDomain === 'V-EXT' && input.residualCategory === 'WAIVER') {
      return {
        disposition: 'human-required',
        riskLevel: 'high',
        ruleId: 'residual.high-risk-human',
        reason: '高危残余风险（Mutation survivor / V-EXT 豁免）不自动接受，保留人工审批'
      }
    }
    if ((input.residualCategory === 'FORMAL_LIMITATION' || input.residualCategory === 'TOOL_LIMITATION') && cfg.autoLowRiskWaiver && input.hasIndependentPassEvidence !== false) {
      return {
        disposition: 'auto-adopt',
        riskLevel: 'low',
        ruleId: 'residual.supplemental-tool-formal-limit',
        reason: 'supplemental 性质的 Formal/工具限制残余风险且有独立验证支撑，按智能默认策略自动接受并留痕'
      }
    }
    return {
      disposition: 'human-required',
      riskLevel: 'medium',
      ruleId: 'residual.manual-default',
      reason: '非低危残余风险默认交工程师确认'
    }
  }

  if (input.category === 'scenario-waiver') {
    if (cfg.autoLowRiskWaiver && input.signoffDomain && input.signoffDomain !== 'V-EXT' && input.hasIndependentPassEvidence && !input.redLines?.highRiskWaiver) {
      return {
        disposition: 'auto-adopt',
        riskLevel: 'medium',
        ruleId: 'waiver.non-v-ext-with-pass',
        reason: '非 V-EXT 且有独立 PASS 证据支撑的非高危场景豁免按策略自动处理'
      }
    }
    return {
      disposition: 'human-required',
      riskLevel: 'high',
      ruleId: 'waiver.v-ext-or-p0-human',
      reason: 'V-EXT/P0 必需功能场景豁免必须由工程师具名确认'
    }
  }

  if (input.category === 'dead-logic') {
    const keepOption = optionIds.find((id) => /^keep$/i.test(id)) ?? optionIds.find((id) => /keep|保留/i.test(id))
    if (input.isTopLevelPort) {
      return {
        disposition: 'human-required',
        riskLevel: 'medium',
        ruleId: 'dead-logic.top-level-port',
        reason: '涉及顶层端口的死逻辑裁决可能影响外部接口，交人工确认'
      }
    }
    if (keepOption) {
      return {
        disposition: 'auto-adopt',
        selectedOptionId: keepOption,
        riskLevel: 'low',
        ruleId: 'dead-logic.non-top-keep',
        reason: '非顶层端口死逻辑默认采取非破坏性 keep（保留并记录依据）'
      }
    }
  }

  if (input.category === 'environment-adapter') {
    const mode = input.adapterApprovalMode ?? 'review-once'
    if (mode === 'agent-auto') {
      return { disposition: 'auto-adopt', selectedOptionId: pick('approve') ?? input.recommendedOptionId, riskLevel: 'low', ruleId: 'adapter.agent-auto', reason: '画像 approvalMode=agent-auto，适配器自动审批' }
    }
    if (mode === 'review-once' && cfg.autoEnvironmentAdapterReviewOnce) {
      return { disposition: 'auto-adopt', selectedOptionId: pick('approve') ?? input.recommendedOptionId, riskLevel: 'low', ruleId: 'adapter.review-once-auto', reason: 'review-once 画像首次审查按智能默认策略自动批准当前 adapterHash（always 画像仍强制人工）' }
    }
    return { disposition: 'human-required', riskLevel: 'medium', ruleId: 'adapter.manual-review', reason: '适配器自动审批开关未开启，交人工审查' }
  }

  if (input.category === 'stub-overrides') {
    return cfg.autoBringupStubOverrides
      ? { disposition: 'auto-adopt', selectedOptionId: pick(input.recommendedOptionId), riskLevel: 'low', ruleId: 'stub.bringup-auto', reason: 'TOP Bring-up 临时行为替身按策略放行（证据标 stubbed 不计闭环，签核前强制清退）' }
      : { disposition: 'human-required', riskLevel: 'medium', ruleId: 'stub.manual-confirm', reason: '自动替身开关未开启，需人工确认' }
  }

  if (input.category === 'environment-fallback') {
    return { disposition: 'human-required', riskLevel: 'medium', ruleId: 'fallback.human', reason: '证据来源降级需人工确认' }
  }

  // 常规 session-decision：单选且恰有唯一安全推荐 → 自动采纳推荐项
  if (input.category === 'session-decision' || input.category === 'dead-logic') {
    if (input.mode !== 'multiple' && input.hasSingleRecommendation && input.recommendedOptionId) {
      const selected = pick(input.recommendedOptionId)
      if (selected) {
        return {
          disposition: 'auto-adopt',
          selectedOptionId: selected,
          riskLevel: 'low',
          ruleId: 'session.unique-safe-recommendation',
          reason: '单选决策存在唯一推荐项且未触发红线，自动采纳推荐方案继续执行'
        }
      }
    }
    return {
      disposition: 'human-required',
      riskLevel: 'low',
      ruleId: 'session.no-unique-safe-recommendation',
      reason: input.mode === 'multiple' ? '多选决策组合不自动猜测，保守交人工确认' : '无唯一安全推荐项，交人工确认'
    }
  }

  return {
    disposition: 'human-required',
    riskLevel: 'medium',
    ruleId: 'policy.default-human',
    reason: '该类别未命中自动采纳规则，交人工确认'
  }
}

// ==================== 跨批稳定 dedupeKey 计算（纯 TS 哈希，无 Node crypto） ====================

/** FNV-1a 64 位（BigInt）+ 二次混淆，输出 16 位 hex；纯 JS 确定性实现，供浏览器/桥接/主进程共用。 */
function stableHashHex(text: string): string {
  let h1 = 0xcbf29ce484222325n
  let h2 = 0x84222325cbf29ce4n
  const prime = 0x100000001b3n
  const mask = 0xffffffffffffffffn
  const bytes = new TextEncoder().encode(text)
  for (const byte of bytes) {
    h1 = ((h1 ^ BigInt(byte)) * prime) & mask
    h2 = ((h2 ^ BigInt(byte + 0x9e)) * 0x100000001b3n) & mask
  }
  return h1.toString(16).padStart(16, '0') + h2.toString(16).padStart(16, '0')
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return `{${Object.keys(record).sort().filter((key) => record[key] !== undefined).map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

/** 规范化文本：去批次号、CRLF、多余标点空白与小写化（仅作无 ID 时的主干，不参与 option.label 哈希）。 */
export function normalizeDecisionStem(text: string): string {
  return text
    .replace(/批次\s*\d+/g, '')
    .replace(/\bbatch[-_\s#]*\d+\b/gi, '')
    .replace(/第\s*\d+\s*[批轮拍步次]/g, '')
    .replace(/\b(?:run|round|iter(?:ation)?)[-_\s#]*\d+\b/gi, '')
    .replace(/\s+/g, '')
    .replace(/[，。！？、；：,.!?;:"'“”‘’（）()\[\]【】<>《》—\-_~·]/g, '')
    .toLowerCase()
}

function extractAnchorIds(text: string): string[] {
  const matches = text.match(/\b(?:REQ|SPEC|SCN|RR|RC|VI|CON|EXT)-[A-Z0-9_-]+(?:#[a-z0-9]+)?/gi) ?? []
  return [...new Set(matches.map((item) => item.toUpperCase()))].sort()
}

export interface VerifDecisionDedupeInput {
  category: string
  title?: string
  prompt?: string
  text?: string
  optionIds?: string[]
  targetIds?: string[]
  actionKind?: 'derived' | 'custom'
  actionId?: string | null
  contextHashes?: VerifDecisionContextHashes
}

/**
 * 计算跨批稳定 dedupeKey：
 * - 循环提案：按规范化 actionKind + actionId + 排序锚点 ID（不含随机 DEC id / 时间戳 / 自由 prompt / rtlHash）；
 * - 会话决策：优先用 targetIds 或文本提取的锚点 ID，缺失时退规范化标题主干 + 排序 option.id；
 * - 环境适配器/降级：锚点与 adapterHash/profileHash 相关上下文进 key；rtlHash 不进 key（避免修 RTL 后重问方向）。
 */
export function computeVerifDecisionDedupeKey(input: VerifDecisionDedupeInput): string {
  const combined = `${input.title ?? ''}\n${input.prompt ?? ''}\n${input.text ?? ''}`
  const explicitTargets = (input.targetIds ?? []).map((item) => item.trim()).filter(Boolean)
  const targetIds = [...new Set(explicitTargets.length > 0 ? explicitTargets : extractAnchorIds(combined))].sort()

  if (input.category === 'loop-proposal' || input.category === 'recovery-breaker') {
    const payload = {
      scope: 'loop',
      actionKind: input.actionKind ?? null,
      actionId: input.actionId ?? null,
      // 有锚点或已知 actionId 时不用自由文案主干：避免 LLM 换措辞或 rtlHash 抖动改变 dedupeKey
      ...(targetIds.length > 0 ? { anchors: targetIds } : !input.actionId ? { stem: normalizeDecisionStem((input.title ?? input.text ?? input.prompt ?? '').slice(0, 160)) } : {})
    }
    return `adk-${stableHashHex(canonicalJson(payload))}`
  }

  const sortedOptions = [...new Set(input.optionIds ?? [])].sort()
  const contextPart: Record<string, string> = {}
  if (input.category === 'environment-adapter' && input.contextHashes?.adapterHash) contextPart.adapterHash = input.contextHashes.adapterHash
  if ((input.category === 'environment-fallback' || input.category === 'environment-adapter') && input.contextHashes?.profileHash) contextPart.profileHash = input.contextHashes.profileHash
  if (input.contextHashes?.contractSourceHash) contextPart.contractSourceHash = input.contextHashes.contractSourceHash

  const identity = targetIds.length > 0 ? { targetIds } : { stem: normalizeDecisionStem((input.title ?? input.prompt ?? '').slice(0, 120)) }
  const payload = {
    category: input.category,
    ...identity,
    optionIds: sortedOptions,
    ...(Object.keys(contextPart).length > 0 ? { context: contextPart } : {})
  }
  return `adk-${stableHashHex(canonicalJson(payload))}`
}

export interface SessionDecisionLike {
  id: string
  title: string
  prompt?: string
  mode: 'single' | 'multiple'
  options: Array<{ id: string; label: string; description?: string; recommended?: boolean }>
}

export function computeSessionDecisionDedupeKey(request: SessionDecisionLike, contextHashes?: VerifDecisionContextHashes): string {
  return computeVerifDecisionDedupeKey({
    category: 'session-decision',
    title: request.title,
    prompt: request.prompt,
    optionIds: request.options.map((option) => option.id),
    ...(contextHashes ? { contextHashes } : {})
  })
}

// ==================== 审计与跨批结论索引契约（主进程与 pi-bridge 共用） ====================

export type AutoDecisionDisposition = Extract<DecisionDisposition, 'auto-adopt' | 'defer-to-synth' | 'reuse-prior'> | 'auto-defer-nonblocking'

export interface AutoDecisionRecord {
  dedupeKey: string
  category: PolicyDecisionCategory | string
  ruleId: string
  policyMode: VerifDecisionPolicy
  riskLevel: DecisionRiskLevel
  disposition: AutoDecisionDisposition
  summary: string
  questionSnapshot: string
  selectedOptionId?: string
  selectedOptionLabel?: string
  decisionId?: string
  approvalRiskId?: string
  contextHashes: VerifDecisionContextHashes
  createdAt: string
  lastUsedAt: string
  reuseCount: number
  sourceSessionName?: string
  sourceBatchIndex?: number
  requestIds?: string[]
  revokedAt?: string
  revokedBy?: string
  outcome?: 'advanced' | 'no-progress' | 'failed' | null
}

export interface AutoDecisionIndexFile {
  version: 1
  updatedAt: string
  entries: Record<string, AutoDecisionRecord>
}

export interface SessionEscalationItem {
  dedupeKey: string
  requestId: string
  title: string
  prompt?: string
  reason: string
  ruleId: string
  options: Array<{ id: string; label: string; description?: string; recommended?: boolean }>
  mode: 'single' | 'multiple'
  sourceRole: string
  sourceSessionName?: string
  firstSeenAt: string
  lastSeenAt: string
  count: number
  escalatedAt?: string
}

export interface VerifAutonomyAuditEntry {
  timestamp: string
  event: 'auto-adopt' | 'reuse-prior' | 'defer-to-synth' | 'auto-defer-nonblocking' | 'revoked' | 'background-escalated' | 'proposal-auto-approved' | 'proposal-superseded' | 'residual-auto-approved'
  dedupeKey: string
  ruleId: string
  policyMode: VerifDecisionPolicy
  summary: string
  selectedOptionId?: string
  selectedOptionLabel?: string
  decisionId?: string
  approvalRiskId?: string
  reuseCount?: number
  actor?: string
  sessionRole?: string
}

/** 比较可复用上下文哈希（忽略易变的 rtlHash；仅比对双方都提供的契约/画像/适配器哈希）。 */
export function contextHashesMatch(prior: VerifDecisionContextHashes | undefined, current: VerifDecisionContextHashes | undefined): boolean {
  const left = prior ?? {}
  const right = current ?? {}
  for (const key of ['contractSourceHash', 'adapterHash', 'profileHash'] as const) {
    if (left[key] && right[key] && left[key] !== right[key]) return false
    if (left[key] && !right[key]) return false
  }
  return true
}
