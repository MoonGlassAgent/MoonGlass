import type { Monaco } from '@monaco-editor/react'

export const EDA_LOG_LANGUAGE_ID = 'eda-log'
let registered = false

export function fileLanguage(filePath: string): string {
  const name = filePath.split(/[\\/]/).pop()?.toLowerCase() ?? ''
  const ext = name.split('.').pop() ?? ''
  if (/^(log|out|rpt)$/.test(ext) || name.includes('log')) return EDA_LOG_LANGUAGE_ID
  const map: Record<string, string> = {
    v: 'systemverilog', vh: 'systemverilog', sv: 'systemverilog', svh: 'systemverilog',
    c: 'cpp', cpp: 'cpp', h: 'cpp', hpp: 'cpp', py: 'python', pl: 'perl', pm: 'perl',
    tcl: 'tcl', sdc: 'tcl', js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript',
    json: 'json', yaml: 'yaml', yml: 'yaml', md: 'markdown', xml: 'xml', html: 'html', htm: 'html',
    css: 'css', scss: 'scss', sh: 'shell', bash: 'shell', zsh: 'shell', ps1: 'powershell',
    bat: 'bat', cmd: 'bat', ini: 'ini', cfg: 'ini', makefile: 'plaintext', mk: 'plaintext'
  }
  return name === 'makefile' ? 'plaintext' : map[ext] ?? 'plaintext'
}

const lightRules = [
  { token: 'error', foreground: 'dc2626', fontStyle: 'bold' },
  { token: 'warning', foreground: 'd97706', fontStyle: 'bold' },
  { token: 'success', foreground: '059669', fontStyle: 'bold' },
  { token: 'info', foreground: '2563eb' },
  { token: 'debug', foreground: '6b7280' },
  { token: 'rule', foreground: '7c3aed', fontStyle: 'bold' },
  { token: 'source', foreground: '0891b2' },
  { token: 'timestamp', foreground: '9ca3af' },
  { token: 'number', foreground: '059669' },
  { token: 'comment', foreground: '9ca3af', fontStyle: 'italic' }
]

const darkRules = lightRules.map((rule) => ({
  ...rule,
  foreground: rule.token === 'error' ? 'fca5a5'
    : rule.token === 'warning' ? 'fcd34d'
      : rule.token === 'success' || rule.token === 'number' ? '6ee7b7'
        : rule.token === 'info' ? '93c5fd'
          : rule.token === 'rule' ? 'd8b4fe'
            : rule.token === 'source' ? '67e8f9'
              : rule.foreground
}))

export function registerEdaLogLanguage(monaco: Monaco): void {
  if (registered) return
  registered = true
  monaco.languages.register({ id: EDA_LOG_LANGUAGE_ID, extensions: ['.log', '.out', '.rpt'] })
  monaco.languages.setMonarchTokensProvider(EDA_LOG_LANGUAGE_ID, {
    defaultToken: 'text',
    tokenizer: {
      root: [
        [/^\s*(?:%?(?:Fatal|Error)\b|Error-|FAIL(?:ED)?\b|.*\bKilled\b|.*\bSIGKILL\b|.*\bOOM\b)/i, 'error'],
        [/^\s*\[\d+\].*\b(?:Error|Fatal)\b/i, 'error'],
        [/^\s*(?:%?Warning\b|Warning-|WARNING\b|.*\bCaution\b)/i, 'warning'],
        [/^\s*\[\d+\].*\bWarning\b/i, 'warning'],
        [/\b(?:PASS(?:ED)?|SUCCESS(?:FUL)?|finished|completed|verified)\b/i, 'success'],
        [/^\s*(?:%?Info\b|INFO\b|Notice\b|NOTE\b)/i, 'info'],
        [/^\s*\[\d+\].*\bInfo\b/i, 'info'],
        [/^\s*(?:DEBUG|TRACE)\b/i, 'debug'],
        [/\b(?:STARC[\w.-]*|ELAB-\d+|LINT-\d+|SEC-\d+|DC-\d+|VCS-\d+)\b/, 'rule'],
        [/(?:[A-Za-z]:\\|\/)(?:[^\s:]+)(?::\d+)?/, 'source'],
        [/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\b/, 'timestamp'],
        [/\b\d{2}:\d{2}:\d{2}\b/, 'timestamp'],
        [/#.*$/, 'comment'],
        [/\/\/.*$/, 'comment'],
        [/\b\d+(?:\.\d+)?\b/, 'number']
      ]
    }
  })
  monaco.editor.defineTheme('moonglass-light', { base: 'vs', inherit: true, rules: lightRules, colors: {} })
  monaco.editor.defineTheme('moonglass-dark', { base: 'vs-dark', inherit: true, rules: darkRules, colors: {} })
}
