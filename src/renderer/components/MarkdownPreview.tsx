import { memo, useCallback, useLayoutEffect, useMemo, useRef } from 'react'
import DOMPurify from 'dompurify'
import { marked, Renderer, type Token, type Tokens, type TokensList } from 'marked'
import { FILE_REFERENCE_SOURCE, isFileReference } from '@shared/file-reference'
import { ENTITY_URI_SOURCE, isEntityUri, parseEntityUri } from '@shared/plugin-contract'
import { MermaidDiagram } from './MermaidDiagram'

export const OPEN_ENTITY_URI_EVENT = 'moonglass:open-entity-uri'

export function dispatchOpenEntityUri(uri: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<{ uri: string }>(OPEN_ENTITY_URI_EVENT, { detail: { uri } }))
  }
}

const REFERENCE_PATTERN = new RegExp(`(${ENTITY_URI_SOURCE}|${FILE_REFERENCE_SOURCE})`, 'g')
const ONLY_ENTITY_PATTERN = new RegExp(`(${ENTITY_URI_SOURCE})`, 'g')

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const ENTITY_ICON_SVG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'
const FILE_ICON_SVG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>'

const ENTITY_CHIP_CLASS = 'inline-flex max-w-full items-center gap-1 rounded-full border border-accent/30 bg-accent-soft px-2 py-0.5 align-baseline text-xs font-medium text-accent no-underline hover:border-accent hover:brightness-95 cursor-pointer'
const FILE_CHIP_CLASS = 'inline-flex max-w-full items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 align-baseline font-mono text-[11px] font-medium text-sky-700 no-underline hover:border-sky-400 hover:bg-sky-100 cursor-pointer'

function entityDisplayLabel(uri: string): string {
  return uri.startsWith('mg://') ? uri.slice('mg://'.length) : uri
}

class ReferenceRenderer extends Renderer {
  private linkDepth = 0

  constructor(private readonly linkFileReferences: boolean) {
    super()
  }

  override link(token: Tokens.Link): string {
    this.linkDepth += 1
    try {
      if (isEntityUri(token.href)) {
        const label = token.text?.trim() || entityDisplayLabel(token.href)
        return this.renderEntityLink(token.href, escapeHtml(label))
      }
      return super.link(token)
    } finally {
      this.linkDepth -= 1
    }
  }

  override codespan(token: Tokens.Codespan): string {
    if (this.linkDepth > 0) return super.codespan(token)
    if (isEntityUri(token.text)) return this.renderEntityLink(token.text, escapeHtml(entityDisplayLabel(token.text)))
    if (isFileReference(token.text)) return this.renderFileReference(token.text)
    return super.codespan(token)
  }

  override text(token: Tokens.Text | Tokens.Escape): string {
    if (this.linkDepth > 0 || ('tokens' in token && token.tokens) || ('escaped' in token && token.escaped)) {
      return super.text(token)
    }
    const hasEntity = token.text.includes('mg://')
    const mayHaveFile = this.linkFileReferences && (token.text.includes('/') || token.text.includes('\\'))
    if (!hasEntity && !mayHaveFile) return super.text(token)
    const pattern = this.linkFileReferences ? REFERENCE_PATTERN : ONLY_ENTITY_PATTERN
    return token.text.split(pattern).map((part) => {
      if (part.includes('mg://') && isEntityUri(part)) return this.renderEntityLink(part, escapeHtml(entityDisplayLabel(part)))
      if (this.linkFileReferences && (part.includes('/') || part.includes('\\')) && isFileReference(part)) {
        return this.renderFileReference(part)
      }
      return super.text({ ...token, raw: part, text: part })
    }).join('')
  }

  private renderEntityLink(uri: string, labelHtml: string): string {
    const parsed = parseEntityUri(uri)
    const kindAttr = parsed?.kind ?? ''
    return `<a href="${escapeHtml(uri)}" data-mg-entity="${escapeHtml(uri)}" data-mg-kind="${escapeHtml(kindAttr)}" class="${ENTITY_CHIP_CLASS}">${ENTITY_ICON_SVG}<span style="overflow:hidden;text-overflow:ellipsis">${labelHtml}</span></a>`
  }

  private renderFileReference(path: string): string {
    this.linkDepth += 1
    try {
      return `<a href="${escapeHtml(path)}" data-file-ref="${escapeHtml(path)}" class="${FILE_CHIP_CLASS}">${FILE_ICON_SVG}<span>${escapeHtml(path)}</span></a>`
    } finally {
      this.linkDepth -= 1
    }
  }
}

function renderHtml(tokens: Token[], linkFileReferences: boolean): string {
  const renderer = new ReferenceRenderer(linkFileReferences)
  const html = marked.parser(tokens, { renderer })
  return DOMPurify.sanitize(html, {
    ADD_ATTR: ['data-mg-entity', 'data-mg-kind', 'data-file-ref'],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel|mg):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i
  })
}

export type PreviewSegment =
  | { kind: 'html'; html: string }
  | { kind: 'mermaid'; code: string }

const CHUNK_TARGET_CHARS = 3072
const CHUNK_MIN_CONTENT_CHARS = 4000
const REFERENCE_DEFINITION_PATTERN = /^ {0,3}\[[^\]]+\]:\s*\S/m
const LIST_ITEM_PATTERN = /^(?:[-*+]|\d{1,9}[.)])(?:\s|$)/

interface ChunkRange {
  start: number
  end: number
}

function computeChunkRanges(text: string, targetChars: number, offsetBase = 0): ChunkRange[] {
  const lines = text.split('\n')
  const lineStarts = new Array<number>(lines.length)
  let pos = 0
  for (let i = 0; i < lines.length; i++) {
    lineStarts[i] = pos
    pos += lines[i].length + 1
  }
  const ranges: ChunkRange[] = []
  let chunkStart = 0
  let currentChars = 0
  let openFence: string | null = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const fence = isFenceBoundary(line)
    if (fence) {
      if (!openFence) openFence = fence
      else if (fence[0] === openFence[0] && fence.length >= openFence.length && line.trim() === fence) openFence = null
    }
    currentChars += line.length + 1
    if (openFence || currentChars < targetChars || line.trim() !== '' || i + 1 >= lines.length) continue
    const nextLine = lines[i + 1]
    if (!nextLine || !/^\S/.test(nextLine) || LIST_ITEM_PATTERN.test(nextLine) || /^(?:-{3,}|={3,})\s*$/.test(nextLine)) continue
    const end = lineStarts[i + 1]
    ranges.push({ start: offsetBase + chunkStart, end: offsetBase + end })
    chunkStart = end
    currentChars = 0
  }
  ranges.push({ start: offsetBase + chunkStart, end: offsetBase + text.length })
  return ranges
}

function isFenceBoundary(line: string): string | null {
  const match = /^ {0,3}(`{3,}|~{3,})/.exec(line)
  return match ? match[1] : null
}

export function splitMarkdownChunks(content: string, targetChars = CHUNK_TARGET_CHARS): string[] {
  if (content.length < CHUNK_MIN_CONTENT_CHARS || REFERENCE_DEFINITION_PATTERN.test(content)) return [content]
  return computeChunkRanges(content, targetChars).map((range) => content.slice(range.start, range.end))
}

export function renderMarkdownSegmentsDirect(content: string, linkFileReferences: boolean): PreviewSegment[] {
  const tokens = marked.lexer(content)
  const hasMermaid = tokens.some(
    (token): token is Tokens.Code =>
      token.type === 'code' && typeof token.lang === 'string' && token.lang.trim().toLowerCase() === 'mermaid'
  )
  if (!hasMermaid) {
    return [{ kind: 'html', html: renderHtml(tokens, linkFileReferences) }]
  }

  const segments: PreviewSegment[] = []
  let buffer: Token[] = []
  const flushHtml = (): void => {
    if (buffer.length === 0) return
    const slice = Object.assign([...buffer], { links: tokens.links }) as TokensList
    segments.push({ kind: 'html', html: renderHtml(slice, linkFileReferences) })
    buffer = []
  }

  for (const token of tokens) {
    if (token.type === 'code' && typeof token.lang === 'string' && token.lang.trim().toLowerCase() === 'mermaid') {
      flushHtml()
      segments.push({ kind: 'mermaid', code: token.text })
    } else {
      buffer.push(token)
    }
  }
  flushHtml()
  return segments
}


const VOID_HTML_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'])
const HTML_TAG_RE = /<[^>]*>/g
const GROUP_TOKENS = 36
const GROUP_CACHE_MAX_ENTRIES = 2048
const GROUP_CACHE_MAX_WEIGHT = 8 * 1024 * 1024

/** 统计原始 HTML 标签开合深度：分组只在深度归零的顶层 token 边界切开，保证 DOMPurify 分段消毒等价。 */
function htmlTagDelta(raw: string): number {
  if (!raw.includes('<')) return 0
  let delta = 0
  HTML_TAG_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = HTML_TAG_RE.exec(raw)) !== null) {
    const tagToken = match[0]
    if (tagToken.startsWith('<!--') || tagToken.startsWith('<!')) continue
    const name = /^<\/?([a-zA-Z][a-zA-Z0-9:-]*)/.exec(tagToken)?.[1]?.toLowerCase()
    if (!name || VOID_HTML_TAGS.has(name)) continue
    if (tagToken.startsWith('</')) delta = Math.max(0, delta - 1)
    else if (!tagToken.endsWith('/>')) delta += 1
  }
  return delta
}

function isMermaidToken(token: Token): token is Tokens.Code {
  return token.type === 'code' && typeof token.lang === 'string' && token.lang.trim().toLowerCase() === 'mermaid'
}

const groupHtmlCache = new Map<string, { html: string; weight: number }>()
let groupCacheWeight = 0

function cachedGroupHtml(raw: string, tokens: Token[], linksKey: string, links: TokensList['links'], linkFileReferences: boolean): string {
  const key = `${linkFileReferences ? '1' : '0'}\n${linksKey}\n${raw}`
  const hit = groupHtmlCache.get(key)
  if (hit !== undefined) return hit.html
  const slice = Object.assign([...tokens], { links }) as TokensList
  const html = renderHtml(slice, linkFileReferences)
  const weight = key.length + html.length * 2
  if (weight <= GROUP_CACHE_MAX_WEIGHT) {
    groupHtmlCache.set(key, { html, weight })
    groupCacheWeight += weight
    while (groupHtmlCache.size > GROUP_CACHE_MAX_ENTRIES || groupCacheWeight > GROUP_CACHE_MAX_WEIGHT) {
      const oldestKey = groupHtmlCache.keys().next().value as string | undefined
      if (!oldestKey) break
      groupCacheWeight -= groupHtmlCache.get(oldestKey)!.weight
      groupHtmlCache.delete(oldestKey)
    }
  }
  return html
}

/**
 * 按顶层 token 固定数量（HTML 标签未闭合顺延）切分不可变块组：
 * 前缀块组 raw 不随末尾 token 追加而改变，跨 token 与重复段落共享同一份已消毒 HTML；
 * 链接定义映射纳入缓存 key，参考链接定义变化时自动重算对应组。所有内容立即完整渲染，无延迟占位。
 */
export function parseMarkdownSegments(content: string, linkFileReferences: boolean): PreviewSegment[] {
  if (!content) return []
  const tokens = marked.lexer(content)
  const links = tokens.links
  const linksKey = Object.keys(links).length ? JSON.stringify(links) : ''
  const segments: PreviewSegment[] = []
  let buf: Token[] = []
  let raw = ''
  let depth = 0
  const flushHtml = (): void => {
    if (buf.length === 0) return
    const html = cachedGroupHtml(raw, buf, linksKey, links, linkFileReferences)
    segments.push({ kind: 'html', html })
    buf = []
    raw = ''
  }
  for (const token of tokens) {
    if (isMermaidToken(token)) {
      flushHtml()
      segments.push({ kind: 'mermaid', code: token.text })
      continue
    }
    buf.push(token)
    raw += token.raw
    if (token.type === 'html' || token.type === 'paragraph') depth = Math.max(0, depth + htmlTagDelta(token.raw))
    if (buf.length >= GROUP_TOKENS && depth === 0) flushHtml()
  }
  flushHtml()
  return segments
}

/** 纯 HTML 快速路径：React 只挂载一个容器，已完成块组 DOM 永不重建，流式只更新变化的尾部组。 */
const PureMarkdownArticle = memo(function PureMarkdownArticle({ htmlList, onClick }: { htmlList: string[]; onClick: (event: React.MouseEvent<HTMLElement>) => void }): React.JSX.Element {
  const ref = useRef<HTMLElement>(null)
  const stateRef = useRef<{ nodes: HTMLDivElement[]; htmls: string[] } | null>(null)

  useLayoutEffect(() => {
    const article = ref.current
    if (!article) return
    const prev = stateRef.current
    if (!prev || article.children.length !== prev.nodes.length) {
      // 先在离屏容器解析整棵 HTML，再一次 replaceChildren 挂载，避免逐个挂载态 innerHTML 触发多次样式重算
      const staging = document.createElement('div')
      staging.innerHTML = htmlList.map((html) => `<div>${html}</div>`).join('')
      let nodes = Array.from(staging.children) as HTMLDivElement[]
      if (nodes.length !== htmlList.length) {
        staging.replaceChildren()
        nodes = htmlList.map((html) => {
          const div = document.createElement('div')
          div.innerHTML = html
          staging.appendChild(div)
          return div
        })
      }
      article.replaceChildren(...nodes)
      stateRef.current = { nodes, htmls: [...htmlList] }
      return
    }
    const prevHtmls = prev.htmls
    let common = 0
    while (common < prevHtmls.length && common < htmlList.length && prevHtmls[common] === htmlList[common]) common++
    for (let i = common; i < htmlList.length; i++) {
      const node = prev.nodes[i]
      if (node) {
        if (prevHtmls[i] !== htmlList[i]) node.innerHTML = htmlList[i]
      } else {
        const created = document.createElement('div')
        created.innerHTML = htmlList[i]
        prev.nodes.push(created)
        article.appendChild(created)
      }
    }
    while (prev.nodes.length > htmlList.length) prev.nodes.pop()!.remove()
    prev.htmls = [...htmlList]
  }, [htmlList])

  return (
    <article
      ref={ref}
      className="markdown-preview h-full overflow-auto px-6 py-5 text-sm text-zinc-700"
      onClick={onClick}
    />
  )
})

const HtmlBlock = memo(function HtmlBlock({ html }: { html: string }): React.JSX.Element {
  const inner = useMemo(() => ({ __html: html }), [html])
  return <div dangerouslySetInnerHTML={inner} />
})

export const MarkdownPreview = memo(function MarkdownPreview({ content, linkFileReferences = false }: { content: string; linkFileReferences?: boolean }): React.JSX.Element {
  const segments = useMemo(() => parseMarkdownSegments(content, linkFileReferences), [content, linkFileReferences])
  const hasMermaid = segments.some((segment) => segment.kind === 'mermaid')
  const htmlList = useMemo(
    () => segments.filter((segment): segment is { kind: 'html'; html: string } => segment.kind === 'html').map((segment) => segment.html),
    [segments]
  )

  // 链接点击拦截：mg:// 走实体联动；文件路径走工作区 openFile 链路；http(s) 放行给主进程 openExternal
  const handleClick = useCallback((event: React.MouseEvent<HTMLElement>): void => {
    const anchor = (event.target as HTMLElement).closest('a')
    if (!anchor) return
    const entityUri = anchor.getAttribute('data-mg-entity')
    const fileRef = anchor.getAttribute('data-file-ref')
    const href = anchor.getAttribute('href')
    if (entityUri || href?.startsWith('mg://')) {
      event.preventDefault()
      dispatchOpenEntityUri(entityUri ?? href ?? '')
      return
    }
    if (fileRef) {
      event.preventDefault()
      window.dispatchEvent(new CustomEvent('moonglass-open-project-file', { detail: { path: fileRef } }))
      return
    }
    if (!href || /^https?:/i.test(href) || href.startsWith('#')) return
    event.preventDefault()
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return
    try {
      const path = decodeURI(href.split('#')[0] ?? '')
      if (path) window.dispatchEvent(new CustomEvent('moonglass-open-project-file', { detail: { path } }))
    } catch {
      // href 含非法转义序列时 decodeURI 抛错，放弃本次跳转即可
    }
  }, [])

  if (!hasMermaid) return <PureMarkdownArticle htmlList={htmlList} onClick={handleClick} />
  return (
    <article
      className="markdown-preview h-full overflow-auto px-6 py-5 text-sm text-zinc-700"
      onClick={handleClick}
    >
      {segments.map((segment, index) =>
        segment.kind === 'mermaid' ? (
          <MermaidDiagram key={`mermaid-${index}`} code={segment.code} />
        ) : (
          <HtmlBlock key={`html-${index}`} html={segment.html} />
        )
      )}
    </article>
  )
})
