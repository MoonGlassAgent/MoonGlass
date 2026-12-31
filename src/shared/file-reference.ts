/** 会话文本中的项目文件引用，支持 Windows / POSIX 绝对路径与项目相对路径。 */
const WINDOWS_ABSOLUTE = String.raw`[A-Za-z]:[\\/](?:[^\r\n"'<>|?*:\\/]+[\\/])*[^\r\n"'<>|?*:\\/]+\.[a-zA-Z0-9_+-]+(?::\d+)?(?::\d+)?`
// POSIX 绝对路径：以 / 开头，段内字符集与 Windows 分支一致（同样排除 :，
// 保证行:列后缀 :42:7 解析无歧义；反斜杠在 POSIX 下非分隔符，统一排除）。
const POSIX_ABSOLUTE = String.raw`/(?:[^\r\n"'\x60<>|?*:\\/]+/)*[^\r\n"'\x60<>|?*:\\/]+\.[a-zA-Z0-9_+-]+(?::\d+)?(?::\d+)?`
const PROJECT_RELATIVE = String.raw`(?:[\w.@+()-]+[\\/])+[\w.@+()-]+\.[a-zA-Z0-9_+-]+(?::\d+)?(?::\d+)?`

// 分支顺序即优先级：POSIX_ABSOLUTE 必须先于 PROJECT_RELATIVE，
// 否则 /home/u/x.v 会被相对分支吃掉开头的 /（从 home 开始匹配）。
export const FILE_REFERENCE_SOURCE = `(?:${WINDOWS_ABSOLUTE}|${POSIX_ABSOLUTE}|${PROJECT_RELATIVE})`

const FILE_REFERENCE_EXACT = new RegExp(`^${FILE_REFERENCE_SOURCE}$`)
const FILE_REFERENCE_SEARCH = new RegExp(FILE_REFERENCE_SOURCE)

export function isFileReference(value: string): boolean {
  if (!value || !value.includes('.') || (!value.includes('/') && !value.includes('\\'))) return false
  return FILE_REFERENCE_EXACT.test(value)
}

export function extractFileReference(value: string): string | null {
  if (!value || !value.includes('.') || (!value.includes('/') && !value.includes('\\'))) return null
  return value.match(FILE_REFERENCE_SEARCH)?.[0] ?? null
}
