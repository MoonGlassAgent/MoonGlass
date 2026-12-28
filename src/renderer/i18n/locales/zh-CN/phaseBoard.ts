/** 阶段看板（PhaseBoard）文案：阶段节点提示、推进/回退按钮、门禁检查结果面板 */

export const phaseBoard = {
  nodeTitle: '{phase} — {status}\n交付物: {count} 项\n双击进入阶段',
  backgroundRunningTitle: '{phase}阶段的 Agent 仍在后台运行，双击进入该阶段可查看进度',
  backgroundRunningAria: '{phase}后台运行中',
  changePendingAria: '{phase}有来自{source}的变更待响应',
  changePendingTitle: '来自{source}的变更待响应：{reason}',
  issuesAria: '{phase}有 {count} 项遗留问题',
  issuesTitle: '{phase}遗留问题（{count}）',
  issuesHint: '浮层内文字可选择；点击感叹号可保持显示。',
  fixInChat: '在会话中修复',
  resetArchiveTitle: '归档本阶段产物并重新开始',
  resetArchiveAria: '归档重做',
  resetPurgeTitle: '彻底清除本阶段产物（不自动重新开始）',
  resetPurgeAria: '彻底清除',
  advanceTo: '推进到 {phase} →',
  freezeToVerif: '冻结并移交独立验证 (VERIF) →',
  crystallizeContract: '整理并冻结设计契约',
  promoteToSignoff: '升格为正式交付模式',
  promoteConfirm: '将当前项目升格为【复杂子系统 / 合规六阶段】正式交付模式？\n\n所有已生成的 RTL、验证和综合产物都会完整保留，系统会自动保存快照并生成签核差距审计报告（docs/07_release/signoff_promotion_audit.md）。',
  promoteSuccess: '已升格为正式交付模式：已满足 {satisfied}/{total} 项，待补齐 {gaps} 项',
  promoteFailed: '升格为正式交付模式失败：{error}',
  designAndRtlLabel: '融合设计与自测',
  rollbackTo: '← 回退到 {phase}',
  fastTrackSynthesis: '跳过 VERIF/QA，快速评估面积',
  completeProject: '完成综合并结束项目',
  projectCompleted: '项目已完成',
  gateBlocked: '门禁未通过，已阻止推进。修复后请重试；也可再次点击“推进”按钮并确认强制推进。',
  gateForced: '门禁未完全通过，已由用户确认强制推进；以下问题保留为遗留事项（红色感叹号）。',
  gateAllowed: '已允许推进，以下问题已记录为遗留事项。',
  environmentPlan: {
    title: '{phase} 阶段 EDA 执行环境与证据',
    loadFailed: '环境路由加载失败：{message}',
    templateError: '已验证模板实例化失败：{message}',
    sourceCustomer: '客户环境：{name}',
    sourceBuiltin: '默认工具：{tool}',
    adapterNotCreated: '未生成适配器',
    adapterPending: '适配器待审批',
    adapterApproved: '适配器已固化',
    adapterStale: '证据过期需重跑',
    adapterFailed: '最近执行失败',
    normalized: '归一化摘要：fatal={fatal}，error={error}，warning={warning}',
    evidence: {
      fresh: '证据新鲜',
      stale: '证据过期',
      failed: '执行失败',
      missing: '尚未执行'
    },
    fallback: {
      'not-bound': '未绑定用户环境，使用默认工具。',
      'profile-missing': '绑定的画像不存在，使用默认工具。',
      'capability-unsupported': '画像未提供该能力，使用默认工具。',
      'builtin-only-capability': '该能力由 MoonGlass 默认工具兜底。'
    }
  }
}

export type PhaseBoardMessages = typeof phaseBoard
