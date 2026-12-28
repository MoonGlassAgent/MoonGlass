export interface ModelContextMetadata {
  contextWindow: number
  maxTokens: number
  source: string
  verified: boolean
}

/**
 * 模型上下文登记表（2026-09-11 按各厂商官方文档刷新，调研记录见 交流/交流_20260908.txt；
 * 2026-10-10 补充 claude 5.5 家族）。
 * verified=true 表示官方页面直接确认；false 为官方未公布输出上限或间接核实（取保守值）。
 * 注意：本文件与 resources/moonglass/pi-bridge/model-context.ts 是两份副本（桥接被复制到
 * userData 运行，禁止跨目录 import），修改必须两侧同步。
 * 聚合商（OpenRouter/Together/硅基流动等）的带供应商前缀 ID（如 anthropic/claude-sonnet-5.5）
 * 由 resolveModelContext 剥离前缀并归一版本点写法后匹配，无需在本表重复登记。
 */
const rules: Array<{ pattern: RegExp; value: ModelContextMetadata }> = [
  // DeepSeek：2026-09 官方 API 事实主力仅 deepseek-flash（V4.1-Flash，1M/384K）；
  // v4-pro 自 2026-09-14 路由至 Flash，v4-flash 旧名临时路由至 V4.1-Flash，规格一致
  { pattern: /^deepseek-(?:flash|v4(?:\.\d+)?-(?:flash|pro)(?:-vision-exp)?)$/i, value: { contextWindow: 1_048_576, maxTokens: 393_216, source: 'DeepSeek 官方', verified: true } },
  // OpenAI：2026-11 最新 6.2 家族与 6.1 Terra 均为 1.05M/128K
  { pattern: /^(?:gpt-6\.2-(?:astra|sol)(?:-pro)?|gpt-6\.1-terra(?:-pro)?|gpt-6-luna|gpt-6-astra)$/i, value: { contextWindow: 1_050_000, maxTokens: 128_000, source: 'OpenAI 官方（OpenRouter 目录核对）', verified: false } },
  { pattern: /^(?:gpt-5\.6-(?:sol|terra|luna)|gpt-5\.5|gpt-5\.4)$/i, value: { contextWindow: 1_050_000, maxTokens: 128_000, source: 'OpenAI 官方', verified: true } },
  { pattern: /^(?:gpt-5\.4-mini|gpt-5\.3-codex)$/i, value: { contextWindow: 400_000, maxTokens: 128_000, source: 'OpenAI 官方', verified: true } },
  // Anthropic：2026-11 最新 Fable 5.2 / Opus 5.5 / Sonnet 5.5 / Haiku 5.5 均为 1M/128K
  { pattern: /^claude-(?:fable-5-2|opus-5-5|sonnet-5-5|haiku-5-5)$/i, value: { contextWindow: 1_048_576, maxTokens: 128_000, source: 'Anthropic 官方（OpenRouter 目录核对）', verified: false } },
  { pattern: /^claude-(?:opus-5|sonnet-5|fable-5-1|fable-5)$/i, value: { contextWindow: 1_048_576, maxTokens: 128_000, source: 'Anthropic 官方', verified: true } },
  { pattern: /^claude-(?:opus-4-[678]|sonnet-4-6)$/i, value: { contextWindow: 1_048_576, maxTokens: 128_000, source: 'Anthropic 官方（输出上限页面口径曾不一致）', verified: false } },
  { pattern: /^claude-haiku-4-5/i, value: { contextWindow: 200_000, maxTokens: 64_000, source: 'Anthropic 官方', verified: true } },
  // Google：Gemini 4 系列与 3.x 均 1M；输出上限沿用 64K 保守口径
  { pattern: /^gemini-(?:4|3(?:\.|-))/i, value: { contextWindow: 1_048_576, maxTokens: 65_536, source: 'Google 官方（OpenRouter 目录核对）', verified: false } },
  { pattern: /^gemini-omni-/i, value: { contextWindow: 1_048_576, maxTokens: 65_536, source: 'Google 官方（OpenRouter 目录核对）', verified: false } },
  // xAI：输出上限官方未公布，取保守值；最新 4.7 / 4.6 / 4.5 同一口径
  { pattern: /^grok-4\.[567]$/i, value: { contextWindow: 500_000, maxTokens: 65_536, source: 'xAI 官方（OpenRouter 目录核对）', verified: false } },
  { pattern: /^grok-4\.3$/i, value: { contextWindow: 1_048_576, maxTokens: 65_536, source: 'xAI 官方（间接核实）', verified: false } },
  { pattern: /^grok-4\.20/i, value: { contextWindow: 2_097_152, maxTokens: 65_536, source: 'xAI 官方（间接核实）', verified: false } },
  { pattern: /^(?:grok-build|grok-code-fast)/i, value: { contextWindow: 262_144, maxTokens: 65_536, source: 'xAI 官方（间接核实）', verified: false } },
  // Mistral：Large 4 为 1M/256K；Medium 3.5 / Devstral 2 / Codestral 沿用 256K 保守口径
  { pattern: /^mistral-large-latest$/i, value: { contextWindow: 1_048_576, maxTokens: 262_144, source: 'Mistral 官方（OpenRouter 目录核对）', verified: false } },
  { pattern: /(?:mistral-medium-latest|devstral-latest|codestral-latest)$/i, value: { contextWindow: 262_144, maxTokens: 32_768, source: 'Mistral 官方（输出上限未公布）', verified: false } },
  // Moonshot：2026-11 最新 K3.1 Pro 为 1M/128K；K3 仍为 1M；K2.7-code 为 256K
  { pattern: /^kimi-k3\.1-pro(?:-highspeed)?$/i, value: { contextWindow: 1_048_576, maxTokens: 131_072, source: 'Moonshot 官方', verified: true } },
  { pattern: /^kimi-k3$/i, value: { contextWindow: 1_048_576, maxTokens: 131_072, source: 'Moonshot 官方', verified: true } },
  { pattern: /^kimi-for-coding(?:-highspeed)?$/i, value: { contextWindow: 1_048_576, maxTokens: 32_768, source: 'Moonshot 官方（Kimi Code 通道，输出上限未公布）', verified: false } },
  { pattern: /^k3(?:\.1-pro(?:-highspeed)?)?$/i, value: { contextWindow: 1_048_576, maxTokens: 32_768, source: 'Moonshot 官方（Kimi Code 通道，最高 1M 按档位解锁；输出上限未公布取保守值）', verified: true } },
  { pattern: /^(?:kimi-k2\.7-code(?:-highspeed)?|kimi-k2\.6|k3-256k)$/i, value: { contextWindow: 262_144, maxTokens: 32_768, source: 'Moonshot 官方（Kimi Code 通道输出上限未公布）', verified: false } },
  // 智谱：GLM-5.4 与 5.3 家族均 1M/128K
  { pattern: /glm-?5[._-]?[34](?:[._-]flashx?)?$/i, value: { contextWindow: 1_048_576, maxTokens: 131_072, source: '智谱官方', verified: true } },
  { pattern: /glm-5\.2$/i, value: { contextWindow: 1_048_576, maxTokens: 131_072, source: '智谱官方', verified: true } },
  { pattern: /^glm-5$/i, value: { contextWindow: 200_000, maxTokens: 131_072, source: '智谱官方', verified: true } },
  // MiniMax：M3.1 Flash 与 M3 为 1M；M2.7 系列 204.8K（输出上限官方未公布）
  { pattern: /^minimax-m3(?:\.1-flash)?$/i, value: { contextWindow: 1_000_000, maxTokens: 131_072, source: 'MiniMax 官方（输出上限未公布）', verified: false } },
  { pattern: /minimax-m2\.7(?:-highspeed)?$/i, value: { contextWindow: 204_800, maxTokens: 131_072, source: 'MiniMax 官方（输出上限未公布）', verified: false } },
  // 阿里云百炼：qwen4-max 为当前旗舰；3.8 flash / 3.7 plus 为 1M/128K
  { pattern: /^qwen4-max$/i, value: { contextWindow: 1_000_000, maxTokens: 131_072, source: '阿里云百炼官方', verified: true } },
  { pattern: /^qwen3\.8-(?:max|flash|omni-flash)$/i, value: { contextWindow: 1_000_000, maxTokens: 131_072, source: '阿里云百炼官方', verified: true } },
  { pattern: /qwen3\.7-(?:plus|max)$/i, value: { contextWindow: 1_000_000, maxTokens: 131_072, source: '阿里云百炼官方', verified: true } },
  { pattern: /^qwen3-coder-plus$/i, value: { contextWindow: 1_000_000, maxTokens: 65_536, source: '阿里云百炼官方', verified: true } },
  { pattern: /^qwen3-coder-next$/i, value: { contextWindow: 262_144, maxTokens: 65_536, source: '阿里云百炼官方', verified: true } },
  // Groq：gpt-oss-120b 规格出自官方 changelog；llama-3.3-70b 官方页未能直连，
  // 取第三方一致标注值
  { pattern: /^openai\/gpt-oss-120b$/i, value: { contextWindow: 131_072, maxTokens: 32_768, source: 'Groq 官方 changelog', verified: true } },
  { pattern: /^llama-3\.3-70b-versatile$/i, value: { contextWindow: 131_072, maxTokens: 32_768, source: '第三方一致标注（Groq 官方页未直连）', verified: false } }
]

// 兼容回退（2026-10-13 用户拍板）：未登记型号按现代主流假设 1M 上下文/64K 输出——
// 模型发展趋势下用户不会选用太弱的模型；代价是自部署小上下文模型会被高估
// （超限时报 API 错误而非提前压缩），登记表覆盖的型号不受影响
export const FALLBACK_MODEL_CONTEXT: ModelContextMetadata = {
  contextWindow: 1_048_576,
  maxTokens: 65_536,
  source: 'MoonGlass 兼容回退值（1M/64K 主流假设）',
  verified: false
}

export function resolveModelContext(modelId: string): ModelContextMetadata | null {
  const trimmed = modelId.trim()
  // 聚合商前缀剥离（anthropic/claude-sonnet-5.5 → claude-sonnet-5.5）：实测 OpenRouter
  // 渠道 ID 带供应商前缀导致全部落空回退 128K/8K。注意顺序：先试原样（openai/gpt-oss-120b
  // 这类 Groq 登记条目自带斜杠），再试剥离，最后试版本点写法归一（5.5 → 5-5）。
  const unprefixed = trimmed.includes('/') ? trimmed.slice(trimmed.lastIndexOf('/') + 1) : trimmed
  const dashed = unprefixed.replace(/(\d)\.(\d)/g, '$1-$2')
  for (const candidate of [trimmed, unprefixed, dashed]) {
    const hit = rules.find((rule) => rule.pattern.test(candidate))
    if (hit) return hit.value
  }
  return null
}
