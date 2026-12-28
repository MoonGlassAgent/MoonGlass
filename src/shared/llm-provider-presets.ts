/**
 * 预置 LLM Provider 清单
 *
 * 主进程首次启动时以此为种子写入 userData/moonglass/llm-providers.json，
 * 渲染端仅通过 llm.list() 获取（用户改动优先，未自定义的内置清单按产品最新目录刷新）。
 * baseUrl / models 均为默认值，用户可在设置页修改。
 *
 * 2026-11-24 刷新来源：
 * - 官方文档可直连：DeepSeek、Moonshot/Kimi、智谱、MiniMax、阿里云百炼；
 * - 官方目录不可直连的海外 Provider：按 OpenRouter 公开 /models 目录（2026-11-24 拉取）核对主流型号；
 * - Groq、Together、硅基流动：官方目录当前不可达，保留已登记清单，不凭推测补模型。
 */

import type { LlmProviderConfig } from './types'

export const LLM_PROVIDER_PRESETS: readonly LlmProviderConfig[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    models: ['gpt-6.2-astra', 'gpt-6.2-astra-pro', 'gpt-6.2-sol', 'gpt-6.2-sol-pro', 'gpt-6.1-terra', 'gpt-6-luna'],
    enabled: false,
    builtin: true
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    apiKey: '',
    models: ['claude-fable-5-2', 'claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'],
    enabled: false,
    builtin: true
  },
  {
    id: 'google-gemini',
    name: 'Google Gemini',
    protocol: 'openai-compatible',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    apiKey: '',
    models: ['gemini-4-neon', 'gemini-4-hydrogen', 'gemini-4-carbon', 'gemini-4-argon', 'gemini-omni-1.2-flash'],
    enabled: false,
    builtin: true
  },
  {
    id: 'xai',
    name: 'xAI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.x.ai/v1',
    apiKey: '',
    models: ['grok-4.7', 'grok-4.6', 'grok-4.5'],
    enabled: false,
    builtin: true
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.mistral.ai/v1',
    apiKey: '',
    // -latest 当前指向 Large 4 / Medium 3.5 / Devstral 2；Codestral 为编码专用线
    models: ['mistral-large-latest', 'devstral-latest', 'mistral-medium-latest', 'codestral-latest'],
    enabled: false,
    builtin: true
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    protocol: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: '',
    models: ['openai/gpt-6.2-astra', 'anthropic/claude-opus-5.5', 'google/gemini-4-neon', 'x-ai/grok-4.7', 'qwen/qwen4-max'],
    enabled: false,
    builtin: true
  },
  {
    id: 'groq',
    name: 'Groq',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.groq.com/openai/v1',
    apiKey: '',
    // 官方目录 2026-11-24 不可达：保留已登记模型，待目录恢复后刷新
    models: ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile'],
    enabled: false,
    builtin: true
  },
  {
    id: 'together',
    name: 'Together AI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.together.xyz/v1',
    apiKey: '',
    // 官方目录 2026-11-24 不可达：保留已登记模型，待目录恢复后刷新
    models: ['deepseek-ai/DeepSeek-V4-Pro', 'moonshotai/Kimi-K2.6', 'MiniMaxAI/MiniMax-M2.7', 'Qwen/Qwen3.7-Max', 'zai-org/GLM-5.1', 'openai/gpt-oss-120b'],
    enabled: false,
    builtin: true
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com',
    apiKey: '',
    // 官方 2026-11-24：deepseek-flash（V4.1-Flash）与 deepseek-v4-pro 双主力；旧 flash/pro 别名仅兼容
    models: ['deepseek-flash', 'deepseek-v4-pro'],
    enabled: false,
    builtin: true
  },
  {
    id: 'moonshot',
    name: 'Moonshot',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.moonshot.cn/v1',
    apiKey: '',
    models: ['kimi-k3.1-pro', 'kimi-k3.1-pro-highspeed', 'kimi-k3', 'kimi-k2.7-code', 'kimi-k2.7-code-highspeed'],
    enabled: false,
    builtin: true
  },
  {
    id: 'kimi-code',
    name: 'Kimi Code',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.kimi.com/coding/v1',
    apiKey: '',
    models: ['k3.1-pro', 'k3.1-pro-highspeed', 'k3', 'k3-256k', 'kimi-for-coding', 'kimi-for-coding-highspeed'],
    enabled: false,
    builtin: true
  },
  {
    id: 'glm',
    name: 'GLM 智谱',
    protocol: 'openai-compatible',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    apiKey: '',
    models: ['glm-5.4', 'glm-5.3', 'glm-5.3-flash', 'glm-5.3-flashx'],
    enabled: false,
    builtin: true
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.minimaxi.com/v1',
    apiKey: '',
    models: ['MiniMax-M3.1-Flash', 'MiniMax-M3', 'MiniMax-M2.7'],
    enabled: false,
    builtin: true
  },
  {
    id: 'bailian',
    name: '阿里云百炼',
    protocol: 'openai-compatible',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: '',
    models: ['qwen4-max', 'qwen3.8-flash', 'qwen3.8-omni-flash', 'qwen3.7-plus', 'qwen3-coder-next'],
    enabled: false,
    builtin: true
  },
  {
    id: 'siliconflow',
    name: '硅基流动',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.siliconflow.cn/v1',
    apiKey: '',
    // 官方目录 2026-11-24 不可达：保留已登记模型，待目录恢复后刷新
    models: ['deepseek-ai/DeepSeek-V4-Flash', 'moonshotai/Kimi-K2.6', 'Qwen/Qwen3.5-397B-A17B', 'zai-org/GLM-5', 'MiniMaxAI/MiniMax-M2.7'],
    enabled: false,
    builtin: true
  },
  {
    id: 'opencode',
    name: 'OpenCode Go',
    protocol: 'openai-compatible',
    baseUrl: 'https://opencode.ai/zen/go/v1',
    apiKey: '',
    // 产品口径：OpenCode Go 仅保留 deepseek-v4.1-flash，避免多模型目录干扰路由与默认选择
    models: ['deepseek-v4.1-flash'],
    // OpenCode Go 自 2026-09-06 起每个 API 请求必须携带 x-opencode-session 会话头
    // （每会话一个固定 ID，用于路由/prompt-cache 亲和；缺失报 400 MissingSessionID）。
    // {{sessionId}} 占位符在注入 pi 时按会话文件短哈希替换。
    headers: { 'x-opencode-session': '{{sessionId}}' },
    enabled: false,
    builtin: true
  }
]
