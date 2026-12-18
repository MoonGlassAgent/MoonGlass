export interface ModelContextMetadata {
  contextWindow: number
  maxTokens: number
  source: string
  verified: boolean
}

/**
 * 模型上下文登记表（2026-11-29 按各厂商官方文档及实时 /models 目录刷新）。
 * verified=true 表示官方页面直接确认；false 为官方未公布输出上限或间接核实（取保守值）。
 * 注意：本文件与 resources/moonglass/pi-bridge/model-context.ts 是两份副本（桥接被复制到
 * userData 运行，禁止跨目录 import），修改必须两侧同步。
 * 聚合商（OpenRouter/Together/硅基流动等）的带供应商前缀 ID（如 anthropic/claude-sonnet-5.5）
 * 由 resolveModelContext 剥离前缀并归一版本点写法后匹配，无需在本表重复登记。
 */
const rules: Array<{ pattern: RegExp; value: ModelContextMetadata }> = [
  // DeepSeek：2026-11 官方主力 deepseek-flash（V4.1-Flash-1017）与 deepseek-v4-pro（V4-Pro-0813），均 1M/384K
  { pattern: /^deepseek-(?:flash|v4(?:\.\d+)?-(?:flash|pro)(?:-\d{4})?(?:-vision-exp)?)$/i, value: { contextWindow: 1_048_576, maxTokens: 393_216, source: 'DeepSeek 官方', verified: true } },
  // OpenAI：GPT-6.2/6.1/6 旗舰全线与 GPT-5.4+ 均 1.05M/128K；mini 与 codex 为 400K/128K
  { pattern: /^(?:gpt-6(?:\.\d+)?-(?:astra|sol|terra|luna)(?:-pro)?|gpt-5\.6-(?:sol|terra|luna)|gpt-5\.5|gpt-5\.4)$/i, value: { contextWindow: 1_050_000, maxTokens: 128_000, source: 'OpenAI 官方', verified: true } },
  { pattern: /^(?:gpt-5\.4-mini|gpt-5\.3-codex)$/i, value: { contextWindow: 400_000, maxTokens: 128_000, source: 'OpenAI 官方', verified: true } },
  // Anthropic：5.5/5.2 全线（Fable 5.2 / Opus 5.5 / Sonnet 5.5 / Haiku 5.5）均 1M/128K；haiku 4.5 固定 200K/64K
  { pattern: /^claude-(?:fable-5-2|opus-5-5|sonnet-5-5|haiku-5-5)$/i, value: { contextWindow: 1_048_576, maxTokens: 128_000, source: 'Anthropic 官方', verified: true } },
  { pattern: /^claude-(?:opus-5|sonnet-5|fable-5-1)$/i, value: { contextWindow: 1_048_576, maxTokens: 128_000, source: 'Anthropic 官方', verified: true } },
  { pattern: /^claude-(?:opus-4-[678]|sonnet-4-6)$/i, value: { contextWindow: 1_048_576, maxTokens: 128_000, source: 'Anthropic 官方（输出上限页面口径曾不一致）', verified: false } },
  { pattern: /^claude-haiku-4-5/i, value: { contextWindow: 200_000, maxTokens: 64_000, source: 'Anthropic 官方', verified: true } },
  // Google：Gemini 4（carbon/neon/argon/hydrogen）与 3.x 全线 1M/64K（标准输出上限；后台解码可扩展）
  { pattern: /gemini-4(?:\.|-)/i, value: { contextWindow: 1_048_576, maxTokens: 65_536, source: 'Google 官方', verified: true } },
  { pattern: /gemini-3(?:\.|-)/i, value: { contextWindow: 1_048_576, maxTokens: 65_536, source: 'Google 官方', verified: true } },
  // xAI：grok-4.7 / 4.5 为 500K，grok-4.3 为 1M（docs.x.ai 官方直证）；输出上限未公布取保守值 64K
  { pattern: /^grok-4\.7$/i, value: { contextWindow: 500_000, maxTokens: 65_536, source: 'xAI 官方', verified: true } },
  { pattern: /^grok-4\.5$/i, value: { contextWindow: 500_000, maxTokens: 65_536, source: 'xAI 官方', verified: true } },
  { pattern: /^grok-4\.6$/i, value: { contextWindow: 500_000, maxTokens: 65_536, source: 'xAI 官方（间接核实）', verified: false } },
  { pattern: /^grok-4\.3$/i, value: { contextWindow: 1_048_576, maxTokens: 65_536, source: 'xAI 官方', verified: true } },
  { pattern: /^grok-4\.20/i, value: { contextWindow: 2_097_152, maxTokens: 65_536, source: 'xAI 官方（间接核实）', verified: false } },
  { pattern: /^(?:grok-build|grok-code-fast)/i, value: { contextWindow: 262_144, maxTokens: 65_536, source: 'xAI 官方（间接核实）', verified: false } },
  // Mistral：Large 4 为 1M 上下文；Small 4 / Devstral 2 / -latest 别名按 256K 口径
  { pattern: /^mistral-large-4(?:-0)?$/i, value: { contextWindow: 1_048_576, maxTokens: 131_072, source: 'Mistral 官方（输出上限取保守值）', verified: false } },
  { pattern: /(?:mistral-large-latest|mistral-medium-latest|mistral-small-4|devstral-latest)$/i, value: { contextWindow: 262_144, maxTokens: 32_768, source: 'Mistral 官方（输出上限未公布）', verified: false } },
  // Moonshot：开放平台 kimi-k3.1-pro（含 highspeed）与 kimi-k3 均 1M；Kimi Code 通道
  // k3.1-pro / k3 最高 1M，k3-256k 固定 256K，kimi-for-coding 最高 1M；通道输出上限未公布取保守值 32K
  { pattern: /^kimi-k3(?:\.1-pro(?:-highspeed)?)?$/i, value: { contextWindow: 1_048_576, maxTokens: 131_072, source: 'Moonshot 官方', verified: true } },
  { pattern: /^kimi-for-coding(?:-highspeed)?$/i, value: { contextWindow: 1_048_576, maxTokens: 32_768, source: 'Moonshot 官方（Kimi Code 通道，输出上限未公布）', verified: false } },
  { pattern: /^k3(?:\.1-pro(?:-highspeed)?)?$/i, value: { contextWindow: 1_048_576, maxTokens: 32_768, source: 'Moonshot 官方（Kimi Code 通道，最高 1M 按档位解锁；输出上限未公布取保守值）', verified: true } },
  { pattern: /^(?:kimi-k2\.7-code(?:-highspeed)?|kimi-k2\.6|k3-256k)$/i, value: { contextWindow: 262_144, maxTokens: 32_768, source: 'Moonshot 官方（Kimi Code 通道输出上限未公布）', verified: false } },
  // 智谱：GLM-5.4 / 5.3（含 flash）与 5.2 均 1M/128K；GLM-5 为 200K/128K
  { pattern: /glm-?5[._-]?4(?:[._-]turbo)?$/i, value: { contextWindow: 1_000_000, maxTokens: 131_072, source: '智谱官方', verified: true } },
  { pattern: /glm-?5[._-]?3(?:[._-]flash)?$/i, value: { contextWindow: 1_048_576, maxTokens: 131_072, source: '智谱官方', verified: true } },
  { pattern: /glm-5\.2$/i, value: { contextWindow: 1_048_576, maxTokens: 131_072, source: '智谱官方', verified: true } },
  { pattern: /^glm-5$/i, value: { contextWindow: 200_000, maxTokens: 131_072, source: '智谱官方', verified: true } },
  // MiniMax：M3.1-Flash 与 M3 均 1M；M2.7 系列 204.8K（输出上限官方未公布）
  { pattern: /^minimax-m3(?:\.1-flash)?$/i, value: { contextWindow: 1_000_000, maxTokens: 131_072, source: 'MiniMax 官方（输出上限未公布）', verified: false } },
  { pattern: /minimax-m2\.7(?:-highspeed)?$/i, value: { contextWindow: 204_800, maxTokens: 131_072, source: 'MiniMax 官方（输出上限未公布）', verified: false } },
  // 阿里云百炼：qwen4-max（1M/128K，思考模式可扩展）、qwen3.8 旗舰线（1M/128K）、
  // qwen3.7 旗舰线（1M/128K）、coder-plus（1M/64K）、coder-next（256K/64K）
  { pattern: /^qwen4-(?:max|plus)$/i, value: { contextWindow: 1_000_000, maxTokens: 131_072, source: '阿里云百炼官方', verified: true } },
  { pattern: /^qwen3\.8-(?:max|flash|omni-flash)(?:-[\w-]+)?$/i, value: { contextWindow: 1_000_000, maxTokens: 131_072, source: '阿里云百炼官方', verified: true } },
  { pattern: /qwen3\.7-(?:plus|max)$/i, value: { contextWindow: 1_000_000, maxTokens: 131_072, source: '阿里云百炼官方', verified: true } },
  { pattern: /^qwen3-coder-plus$/i, value: { contextWindow: 1_000_000, maxTokens: 65_536, source: '阿里云百炼官方', verified: true } },
  { pattern: /^qwen3-coder-next$/i, value: { contextWindow: 262_144, maxTokens: 65_536, source: '阿里云百炼官方', verified: true } },
  // Groq：生产端点统一 131K（gpt-oss-120b / qwen3.8-27b / llama-3.3-70b-versatile）
  { pattern: /^openai\/gpt-oss-120b$/i, value: { contextWindow: 131_072, maxTokens: 32_768, source: 'Groq 官方 changelog', verified: true } },
  { pattern: /^qwen\/qwen3\.8-27b$/i, value: { contextWindow: 131_072, maxTokens: 32_768, source: 'Groq 官方', verified: true } },
  { pattern: /^llama-3\.3-70b-versatile$/i, value: { contextWindow: 131_072, maxTokens: 32_768, source: 'Groq 官方', verified: true } }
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
