import type { SpecGap } from '@moonglass/verification-intelligence-engine'

export function buildSpecGapClarificationPrompt(input: number | SpecGap[]): string {
  const gaps = typeof input === 'number' ? [] : input
  const count = typeof input === 'number' ? input : gaps.length
  const withoutRtl = gaps.filter((gap) => gap.category === 'SPEC_WITHOUT_RTL').length
  const temporal = gaps.filter((gap) => gap.category === 'TEMPORAL_UNDEFINED').length
  const breakdown = typeof input === 'number' ? '' : `（结构映射候选 ${withoutRtl} 项、时序语义候选 ${temporal} 项）`
  return `请发起规格缺口澄清活动，当前统一视图显示 ${count} 项活跃缺口${breakdown}。这些是待归因候选，不是已确认缺陷，禁止看到数量就批量回填规格。\n`
    + '1. 先拿现有 PASS 证据反证，再决定是否改规格。读取 verification/intelligence/spec-gap-register.json、scenario-registry.json、verification-state.json、posture-view.json、scenario_hits.json、requirement-model.json、各项 sources 指向的原始规格/设计文档与原始日志，逐项关联已有 V-EXT／V-ARCH 场景和证据。已有同语义 PASS 证据的，标为 NON_GAP 或结构映射问题，不修改规格、RTL 或 testcase。\n'
    + '2. SPEC_WITHOUT_RTL 只表示未找到结构映射，不等于未实现。先检查是否只是文本到 RTL 的映射失败、命名差异或观察点缺失；需要补映射或诊断证据时，不得伪造成 SPEC_DEFECT。\n'
    + '3. TEMPORAL_UNDEFINED 先把内部信号组合翻译成端口／总线事务／软件寄存器可观察的问题。仅当外部碰撞语义确实未定义时补 EXT；纯内部 FSM／寄存器／轮次控制风险转 V-ARCH，不得回填内部状态和实现细节。\n'
    + '4. 分类处置：已有 PASS 反证→NON_GAP；内部架构承诺未满足→ARCH_GAP；Checker／断言／观察点错误→VERIF_DEFECT；真实外部行为遗漏或冲突→SPEC_DEFECT；证据不足→EVIDENCE_INSUFFICIENT，不得强行选 RTL 错误。规格已通过验证的部分不得为迎合结构分析而修改。\n'
    + '5. 只有真实外部缺口才给出澄清文本，优先补一个可判定的反例场景：触发、观察点、通过标准和证据。需要产品或架构取舍时必须调用 request_user_decision，禁止擅自选择。\n'
    + '6. 经用户确认后才修改原始规格／设计文档和追踪关系。禁止手改 spec-gap-register.json、posture-view.json、scenario-registry.json 或删除缺口制造澄清假象；不得修改正确预期、RTL 或 testcase 来掩盖缺口。\n'
    + '7. 澄清后重建验证态势，报告每项分类、证据、处置和剩余风险。先给出首批高影响项的反证对账与处置方案，再持续推进。'
}
