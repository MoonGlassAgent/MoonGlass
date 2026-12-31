import { memo, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import DOMPurify from 'dompurify'
import { Code2, Eye, Maximize2, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useTranslation } from '../i18n'

type MermaidModule = typeof import('mermaid')['default']

let mermaidPromise: Promise<MermaidModule> | null = null
let renderCounter = 0
let renderQueue: Promise<unknown> = Promise.resolve()

function loadMermaid(): Promise<MermaidModule> {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((mod) => mod.default)
  }
  return mermaidPromise
}

export class SvgLruCache {
  private readonly entries = new Map<string, { svg: string; weight: number }>()
  private weight = 0

  constructor(
    private readonly maxEntries = 50,
    private readonly maxWeight = 8 * 1024 * 1024
  ) {}

  get(key: string): string | undefined {
    const entry = this.entries.get(key)
    if (!entry) return undefined
    this.entries.delete(key)
    this.entries.set(key, entry)
    return entry.svg
  }

  set(key: string, svg: string): void {
    const weight = key.length + svg.length * 2
    if (weight > this.maxWeight) return
    const old = this.entries.get(key)
    if (old) {
      this.entries.delete(key)
      this.weight -= old.weight
    }
    this.entries.set(key, { svg, weight })
    this.weight += weight
    while (this.entries.size > this.maxEntries || this.weight > this.maxWeight) {
      const oldest = this.entries.keys().next().value as string | undefined
      if (!oldest) break
      this.weight -= this.entries.get(oldest)!.weight
      this.entries.delete(oldest)
    }
  }

  clear(): void {
    this.entries.clear()
    this.weight = 0
  }
}

const mermaidSvgCache = new SvgLruCache(50, 8 * 1024 * 1024)

function mermaidCacheKey(code: string, dark: boolean): string {
  return `${dark ? 'dark' : 'light'}\n${code}`
}

export function readCachedMermaidSvg(code: string, dark: boolean): string | undefined {
  return mermaidSvgCache.get(mermaidCacheKey(code, dark))
}

function rememberMermaidSvg(code: string, dark: boolean, svg: string): void {
  mermaidSvgCache.set(mermaidCacheKey(code, dark), svg)
}

function readIsDarkMode(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.colorMode === 'dark'
}

/**
 * 串行化 Mermaid 渲染队列，避免同一页面多个框图并发调用 initialize/render 时发生主题或 DOM 竞争。
 * 同时对输出 SVG 做 DOMPurify 清洗（保留 SVG 与 foreignObject 节点标签，剥离脚本与事件处理器）。
 */
function renderMermaidSvg(code: string, dark: boolean): Promise<string> {
  const job = renderQueue.then(async () => {
    const mermaid = await loadMermaid()
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: dark ? 'dark' : 'default',
      flowchart: {
        useMaxWidth: true,
        curve: 'basis'
      },
      fontFamily: "system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif"
    })
    const renderId = `mg-mermaid-${++renderCounter}`
    try {
      const { svg } = await mermaid.render(renderId, code)
      return DOMPurify.sanitize(svg, {
        USE_PROFILES: { svg: true, svgFilters: true, html: true },
        ADD_TAGS: ['foreignObject'],
        ADD_ATTR: ['dominant-baseline', 'text-anchor', 'marker-end', 'marker-start', 'xmlns:xlink']
      })
    } finally {
      // Mermaid 报错时可能在 body 下残留临时容器，渲染后统一清理
      if (typeof document !== 'undefined') {
        document.getElementById(`d${renderId}`)?.remove()
      }
    }
  })
  renderQueue = job.catch(() => undefined)
  return job
}

export const MermaidDiagram = memo(function MermaidDiagram({ code }: { code: string }): React.JSX.Element {
  const { t } = useTranslation()
  const [dark, setDark] = useState<boolean>(() => readIsDarkMode())
  const [svg, setSvg] = useState<string | null>(() => readCachedMermaidSvg(code, readIsDarkMode()) ?? null)
  const [error, setError] = useState<string | null>(null)
  const [showSource, setShowSource] = useState(false)
  const [scale, setScale] = useState(1)
  const [fullscreen, setFullscreen] = useState(false)

  // 监听明暗主题切换，自动重绘框图配色
  useEffect(() => {
    const sync = (): void => setDark(readIsDarkMode())
    window.addEventListener('moonglass-color-mode-change', sync)
    window.addEventListener('moonglass-system-color-change', sync)
    return () => {
      window.removeEventListener('moonglass-color-mode-change', sync)
      window.removeEventListener('moonglass-system-color-change', sync)
    }
  }, [])

  // 全屏模态按 ESC 退出
  useEffect(() => {
    if (!fullscreen) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setFullscreen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreen])

  useEffect(() => {
    const cached = readCachedMermaidSvg(code, dark)
    if (cached !== undefined) {
      setError(null)
      setSvg(cached)
      return
    }
    let cancelled = false
    setError(null)
    void renderMermaidSvg(code, dark)
      .then((rendered) => {
        if (cancelled) return
        rememberMermaidSvg(code, dark, rendered)
        setSvg(rendered)
      })
      .catch((err) => {
        if (cancelled) return
        setSvg(null)
        setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [code, dark])

  const zoomOut = (): void => setScale((v) => Math.max(0.5, Number((v - 0.15).toFixed(2))))
  const zoomIn = (): void => setScale((v) => Math.min(2.5, Number((v + 0.15).toFixed(2))))
  const zoomReset = (): void => setScale(1)

  const renderSvgCanvas = (currentScale: number, fillHeight = false): React.JSX.Element => (
    <div className={`markdown-mermaid-canvas overflow-auto p-4${fillHeight ? ' markdown-mermaid-canvas-fill-height h-full' : ''}`}>
      <div
        className="markdown-mermaid-svg inline-block min-w-full origin-top-left transition-transform"
        style={
          fillHeight
            ? { height: `${currentScale * 100}%` }
            : currentScale === 1
              ? undefined
              : { transform: `scale(${currentScale})` }
        }
        dangerouslySetInnerHTML={{ __html: svg ?? '' }}
      />
    </div>
  )

  return (
    <div className="markdown-mermaid my-3 overflow-hidden rounded-md border border-line bg-surface">
      <div className="markdown-mermaid-toolbar flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-muted px-3 py-1.5 text-xs text-muted">
        <span className="font-medium text-fg">{t('components.mermaid.badge')}</span>
        <div className="flex items-center gap-1">
          {!showSource && svg && (
            <>
              <button
                type="button"
                onClick={zoomOut}
                title={t('components.mermaid.zoomOut')}
                className="rounded px-1.5 py-1 hover:bg-surface hover:text-fg"
              >
                <ZoomOut size={13} />
              </button>
              <button
                type="button"
                onClick={zoomReset}
                title={t('components.mermaid.zoomReset')}
                className="rounded px-1.5 py-0.5 font-mono text-[11px] hover:bg-surface hover:text-fg"
              >
                {Math.round(scale * 100)}%
              </button>
              <button
                type="button"
                onClick={zoomIn}
                title={t('components.mermaid.zoomIn')}
                className="rounded px-1.5 py-1 hover:bg-surface hover:text-fg"
              >
                <ZoomIn size={13} />
              </button>
              <button
                type="button"
                onClick={() => setFullscreen(true)}
                title={t('components.mermaid.expand')}
                className="rounded px-1.5 py-1 hover:bg-surface hover:text-fg"
              >
                <Maximize2 size={13} />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowSource((v) => !v)}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 hover:bg-surface hover:text-fg"
          >
            {showSource ? <Eye size={12} /> : <Code2 size={12} />}
            <span>{t(showSource ? 'components.mermaid.showDiagram' : 'components.mermaid.showSource')}</span>
          </button>
        </div>
      </div>

      {showSource ? (
        <pre className="!my-0 !rounded-none !border-0"><code className="language-mermaid">{code}</code></pre>
      ) : error ? (
        <div className="space-y-2 p-3">
          <p className="!my-0 rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
            {t('components.mermaid.renderError', { reason: error })}
          </p>
          <pre className="!my-0"><code className="language-mermaid">{code}</code></pre>
        </div>
      ) : svg ? (
        renderSvgCanvas(scale)
      ) : (
        <div className="px-4 py-6 text-center text-xs text-muted">
          {t('components.mermaid.loading')}
        </div>
      )}

      {fullscreen && svg && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('components.mermaid.badge')}
          className="fixed inset-0 z-[260] flex flex-col bg-black/65 p-4 backdrop-blur-[1px]"
          onClick={(event) => {
            if (event.target === event.currentTarget) setFullscreen(false)
          }}
        >
          <div className="mx-auto flex h-full w-full max-w-[96vw] flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line bg-surface-muted px-4 py-2 text-xs text-muted">
              <span className="font-semibold text-fg">{t('components.mermaid.badge')}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={zoomOut}
                  title={t('components.mermaid.zoomOut')}
                  className="rounded px-2 py-1 hover:bg-surface hover:text-fg"
                >
                  <ZoomOut size={14} />
                </button>
                <button
                  type="button"
                  onClick={zoomReset}
                  title={t('components.mermaid.zoomReset')}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-xs hover:bg-surface hover:text-fg"
                >
                  <RotateCcw size={12} />
                  {Math.round(scale * 100)}%
                </button>
                <button
                  type="button"
                  onClick={zoomIn}
                  title={t('components.mermaid.zoomIn')}
                  className="rounded px-2 py-1 hover:bg-surface hover:text-fg"
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreen(false)}
                  title={t('components.mermaid.closeFullscreen')}
                  className="ml-2 rounded px-2 py-1 hover:bg-surface hover:text-fg"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden bg-surface">
              {renderSvgCanvas(scale, true)}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
})
