/**
 * 预置 LLM Provider 清单
 *
 * 主进程首次启动时以此为种子写入 userData/moonglass/llm-providers.json，
 * 渲染端仅通过 llm.list() 获取（用户改动优先，预置项只补充不覆盖）。
 * baseUrl / models 均为默认值，用户可在设置页修改。
 * 模型清单 2026-11-29 按各厂商官方文档及实时 /models 目录刷新。
 */

import type { LlmProviderConfig } from './types'

export const LLM_PROVIDER_PRESETS: readonly LlmProviderConfig[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    models: ['gpt-6.2-astra', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6-luna'],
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
    models: ['gemini-4-carbon', 'gemini-4-neon', 'gemini-4-argon', 'gemini-4-hydrogen'],
    enabled: false,
    builtin: true
  },
  {
    id: 'xai',
    name: 'xAI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.x.ai/v1',
    apiKey: '',
    models: ['grok-4.7', 'grok-4.5', 'grok-4.3'],
    enabled: false,
    builtin: true
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.mistral.ai/v1',
    apiKey: '',
    // Mistral Large 4（1M）与 Small 4，保留 -latest 滚动别名与 Devstral 2
    models: ['mistral-large-4', 'mistral-large-latest', 'devstral-latest', 'mistral-small-4'],
    enabled: false,
    builtin: true
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    protocol: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: '',
    models: [
      'openai/gpt-6.2-astra',
      'anthropic/claude-fable-5.2',
      'anthropic/claude-opus-5.5',
      'anthropic/claude-sonnet-5.5',
      'google/gemini-4-carbon',
      'google/gemini-4-neon',
      'x-ai/grok-4.7'
    ],
    enabled: false,
    builtin: true
  },
  {
    id: 'groq',
    name: 'Groq',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.groq.com/openai/v1',
    apiKey: '',
    models: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'llama-3.3-70b-versatile'],
    enabled: false,
    builtin: true
  },
  {
    id: 'together',
    name: 'Together AI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.together.xyz/v1',
    apiKey: '',
    models: [
      'deepseek-ai/DeepSeek-V4.1-Flash',
      'moonshotai/Kimi-K3.1-Pro',
      'moonshotai/Kimi-K3',
      'zai-org/GLM-5.3',
      'MiniMaxAI/MiniMax-M3.1-Flash',
      'Qwen/Qwen3.7-Max',
      'openai/gpt-oss-120b'
    ],
    enabled: false,
    builtin: true
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com',
    apiKey: '',
    // 2026-11 官方：deepseek-flash（V4.1-Flash-1017，图文）与 deepseek-v4-pro（V4-Pro-0813，纯文本），均 1M/384K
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
    models: ['kimi-k3.1-pro', 'kimi-k3.1-pro-highspeed', 'kimi-k3'],
    enabled: false,
    builtin: true
  },
  {
    id: 'kimi-code',
    name: 'Kimi Code',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.kimi.com/coding/v1',
    apiKey: '',
    models: ['k3.1-pro', 'k3.1-pro-highspeed', 'k3', 'k3-256k', 'kimi-for-coding'],
    enabled: false,
    builtin: true
  },
  {
    id: 'glm',
    name: 'GLM 智谱',
    protocol: 'openai-compatible',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    apiKey: '',
    models: ['glm-5.4', 'glm-5.3', 'glm-5.3-flash', 'glm-5.2'],
    enabled: false,
    builtin: true
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.minimaxi.com/v1',
    apiKey: '',
    models: ['MiniMax-M3.1-Flash', 'MiniMax-M3'],
    enabled: false,
    builtin: true
  },
  {
    id: 'bailian',
    name: '阿里云百炼',
    protocol: 'openai-compatible',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: '',
    models: ['qwen4-max', 'qwen3.8-max', 'qwen3.8-flash', 'qwen3-coder-plus'],
    enabled: false,
    builtin: true
  },
  {
    id: 'siliconflow',
    name: '硅基流动',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.siliconflow.cn/v1',
    apiKey: '',
    models: [
      'deepseek-ai/DeepSeek-V4.1-Flash',
      'deepseek-ai/DeepSeek-V4-Pro',
      'moonshotai/Kimi-K3.1-Pro',
      'moonshotai/Kimi-K3',
      'zai-org/GLM-5.3',
      'MiniMaxAI/MiniMax-M3.1-Flash'
    ],
    enabled: false,
    builtin: true
  },
  {
    id: 'opencode',
    name: 'OpenCode Go',
    protocol: 'openai-compatible',
    baseUrl: 'https://opencode.ai/zen/go/v1',
    apiKey: '',
    // OpenCode Go（opencode.ai 订阅网关）模型目录 2026-11-29 实时拉自 /models，选取主力编码与推理模型
    models: [
      'kimi-k3.1-pro',
      'qwen4-max',
      'deepseek-v4.1-flash',
      'deepseek-v4-pro',
      'glm-5.3',
      'glm-5.3-flash',
      'minimax-m3.1-flash',
      'gpt-6-luna',
      'gemini-4-argon',
      'grok-4.7',
      'claude-haiku-5-5'
    ],
    // OpenCode Go 自 2026-09-06 起每个 API 请求必须携带 x-opencode-session 会话头
    // （每会话一个固定 ID，用于路由/prompt-cache 亲和；缺失报 400 MissingSessionID）。
    // {{sessionId}} 占位符在注入 pi 时按会话文件短哈希替换。
    headers: { 'x-opencode-session': '{{sessionId}}' },
    enabled: false,
    builtin: true
  }
]
