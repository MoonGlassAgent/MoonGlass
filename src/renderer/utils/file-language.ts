export const EDA_LOG_LANGUAGE_ID = 'eda-log'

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
