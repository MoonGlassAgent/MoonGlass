import { useCallback, useMemo } from 'react'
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
    const pattern = this.linkFileReferences ? REFERENCE_PATTERN : ONLY_ENTITY_PATTERN
    return token.text.split(pattern).map((part) => {
      if (isEntityUri(part)) return this.renderEntityLink(part, escapeHtml(entityDisplayLabel(part)))
      if (this.linkFileReferences && isFileReference(part)) {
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

type PreviewSegment =
  | { kind: 'html'; html: string }
  | { kind: 'mermaid'; code: string }

function parseMarkdownSegments(content: string, linkFileReferences: boolean): PreviewSegment[] {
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

export function MarkdownPreview({ content, linkFileReferences = false }: { content: string; linkFileReferences?: boolean }): React.JSX.Element {
  const segments = useMemo(() => parseMarkdownSegments(content, linkFileReferences), [content, linkFileReferences])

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

  return (
    <article
      className="markdown-preview h-full overflow-auto px-6 py-5 text-sm text-zinc-700"
      onClick={handleClick}
    >
      {segments.map((segment, index) =>
        segment.kind === 'mermaid' ? (
          <MermaidDiagram key={`mermaid-${index}`} code={segment.code} />
        ) : (
          <div key={`html-${index}`} dangerouslySetInnerHTML={{ __html: segment.html }} />
        )
      )}
    </article>
  )
}
