/**
 * 验证态势页 2.0 顶层视图之外的两类下钻子视图：
 * - module：模块级验证策略与 UT 例外
 * - interaction：特征交互关系图
 */

import { useMemo, useState } from 'react'
import { Layers, Network, Search } from 'lucide-react'
import { useTranslation } from '../../i18n'
import type { PostureInteractionGraph, PostureStateSnapshot } from './types'

export function ModuleStrategyView({ state }: { state: PostureStateSnapshot | null }): React.JSX.Element {
  const { t } = useTranslation()
  const strategy = state?.moduleVerificationStrategy
  const modules = strategy?.modules ?? []
  const escalations = state?.utEscalations ?? []

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-line bg-surface p-4">
        <div className="flex items-center gap-2">
          <Layers size={16} className="text-accent" />
          <h2 className="text-sm font-semibold text-fg">{t('verification.posture.subViews.moduleTitle')}</h2>
        </div>
        <p className="mt-1 text-xs text-muted">{t('verification.posture.subViews.moduleDesc')}</p>

        {modules.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-line py-6 text-center text-xs text-muted">
            {t('verificationPosture.audit.noUtEscalations')}
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-line bg-surface-muted/60 text-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">{t('verification.posture.audit.moduleCol')}</th>
                  <th className="px-3 py-2 font-medium">{t('verification.posture.audit.tierCol')}</th>
                  <th className="px-3 py-2 font-medium">{t('verification.posture.audit.standaloneCol')}</th>
                  <th className="px-3 py-2 font-medium">{t('verification.posture.audit.checksCol')}</th>
                </tr>
              </thead>
              <tbody>
                {modules.map((mod) => (
                  <tr key={mod.module} className="border-t border-line">
                    <td className="px-3 py-2 font-mono font-semibold text-fg">{mod.module}</td>
                    <td className="px-3 py-2">
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-medium ${
                        mod.level === 'TOP_SIGNOFF'
                          ? 'bg-emerald-50 text-emerald-700'
                          : mod.level === 'UT_EXCEPTION'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-surface-muted text-fg-secondary'
                      }`}>
                        {mod.level}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-fg-secondary">{mod.standaloneTestbench ? 'YES' : 'NO'}</td>
                    <td className="px-3 py-2 text-muted">{mod.requiredChecks.join(', ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h3 className="text-sm font-semibold text-fg">
          {t('verificationPosture.audit.utEscalations', { count: escalations.length })}
        </h3>
        {escalations.length === 0 ? (
          <p className="mt-2 text-xs text-muted">{t('verificationPosture.audit.noUtEscalations')}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {escalations.map((item) => (
              <li key={item.id} className="rounded-lg border border-line bg-surface-muted/30 p-3 text-xs">
                <div className="flex items-center gap-2">
                  <strong className="font-mono text-fg">{item.module}</strong>
                  <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">{item.status}</span>
                  {item.rootCauseId && <span className="font-mono text-[10px] text-accent">{item.rootCauseId}</span>}
                </div>
                <p className="mt-1 text-fg-secondary">{item.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

const INTERACTION_PAGE_SIZE = 100

export function InteractionGraphView({
  graph,
  loading = false
}: {
  graph: PostureInteractionGraph | null
  loading?: boolean
}): React.JSX.Element {
  const { t } = useTranslation()
  const nodes = graph?.nodes ?? []
  const edges = graph?.edges ?? []

  const [query, setQuery] = useState('')
  const [nodeKind, setNodeKind] = useState<string>('ALL')
  const [edgeType, setEdgeType] = useState<string>('ALL')
  const [nodeLimit, setNodeLimit] = useState(INTERACTION_PAGE_SIZE)
  const [edgeLimit, setEdgeLimit] = useState(INTERACTION_PAGE_SIZE)

  // 统计各节点类型与关系边类型数量，便于大项目按类别快速聚焦
  const nodeKindCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const node of nodes) {
      const key = node.kind || node.module || 'other'
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [nodes])

  const edgeTypeCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const edge of edges) {
      const key = edge.type || 'OTHER'
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [edges])

  const normalizedQuery = query.trim().toLowerCase()

  const filteredNodes = useMemo(() => {
    return nodes.filter((node) => {
      const kindKey = node.kind || node.module || 'other'
      if (nodeKind !== 'ALL' && kindKey !== nodeKind) return false
      if (!normalizedQuery) return true
      return (
        node.id.toLowerCase().includes(normalizedQuery)
        || (node.label?.toLowerCase().includes(normalizedQuery) ?? false)
        || (node.module?.toLowerCase().includes(normalizedQuery) ?? false)
        || (node.source?.file?.toLowerCase().includes(normalizedQuery) ?? false)
      )
    })
  }, [nodes, nodeKind, normalizedQuery])

  const filteredEdges = useMemo(() => {
    return edges.filter((edge) => {
      const typeKey = edge.type || 'OTHER'
      if (edgeType !== 'ALL' && typeKey !== edgeType) return false
      if (!normalizedQuery) return true
      return (
        edge.from.toLowerCase().includes(normalizedQuery)
        || edge.to.toLowerCase().includes(normalizedQuery)
        || (edge.type?.toLowerCase().includes(normalizedQuery) ?? false)
        || (edge.reason?.toLowerCase().includes(normalizedQuery) ?? false)
      )
    })
  }, [edges, edgeType, normalizedQuery])

  const visibleNodes = filteredNodes.slice(0, nodeLimit)
  const visibleEdges = filteredEdges.slice(0, edgeLimit)

  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Network size={16} className="text-accent" />
            <h2 className="text-sm font-semibold text-fg">{t('verification.posture.subViews.interactionTitle')}</h2>
          </div>
          <p className="mt-1 text-xs text-muted">{t('verification.posture.subViews.interactionDesc')}</p>
        </div>
        {(nodes.length > 0 || edges.length > 0) && (
          <div className="relative w-full sm:w-64">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setNodeLimit(INTERACTION_PAGE_SIZE)
                setEdgeLimit(INTERACTION_PAGE_SIZE)
              }}
              placeholder={t('verification.posture.subViews.searchPlaceholder')}
              className="w-full rounded-lg border border-line bg-surface-muted/40 py-1.5 pl-8 pr-2.5 text-xs text-fg placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>
        )}
      </div>

      {loading ? (
        <p className="mt-4 rounded-lg border border-dashed border-line py-8 text-center text-xs text-muted">
          {t('verification.posture.subViews.interactionLoading')}
        </p>
      ) : nodes.length === 0 && edges.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-line py-8 text-center text-xs text-muted">
          {t('verification.posture.subViews.interactionEmpty')}
        </p>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {/* 特征节点栏 */}
          <div className="rounded-lg border border-line bg-surface-muted/30 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-fg-secondary">
                {t('verification.posture.subViews.nodesTitle', { count: filteredNodes.length })}
              </h3>
              <span className="text-[11px] text-muted">
                {t('verification.posture.subViews.showingSummary', {
                  shown: visibleNodes.length,
                  total: filteredNodes.length
                })}
              </span>
            </div>

            {nodeKindCounts.length > 1 && (
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => { setNodeKind('ALL'); setNodeLimit(INTERACTION_PAGE_SIZE) }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                    nodeKind === 'ALL'
                      ? 'bg-accent text-white'
                      : 'border border-line bg-surface text-fg-secondary hover:bg-surface-muted'
                  }`}
                >
                  {t('verification.posture.subViews.filterAll')} ({nodes.length})
                </button>
                {nodeKindCounts.map(([kind, count]) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => { setNodeKind(kind); setNodeLimit(INTERACTION_PAGE_SIZE) }}
                    className={`rounded-md px-2 py-0.5 font-mono text-[11px] transition ${
                      nodeKind === kind
                        ? 'bg-accent text-white'
                        : 'border border-line bg-surface text-fg-secondary hover:bg-surface-muted'
                    }`}
                  >
                    {kind} ({count})
                  </button>
                ))}
              </div>
            )}

            {visibleNodes.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">{t('verification.posture.subViews.noFilterMatch')}</p>
            ) : (
              <ul className="max-h-96 space-y-1.5 overflow-y-auto text-xs">
                {visibleNodes.map((node) => {
                  const badge = node.kind || node.module
                  const location = node.source?.file
                    ? `${node.source.file}${node.source.line ? `:${node.source.line}` : ''}`
                    : node.id !== (node.label || node.id) ? node.id : undefined
                  return (
                    <li key={node.id} className="rounded border border-line bg-surface px-2.5 py-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-fg" title={node.label || node.id}>
                          {node.label || node.id}
                        </span>
                        {badge && (
                          <span className="shrink-0 rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-muted">
                            {badge}
                          </span>
                        )}
                      </div>
                      {location && (
                        <p className="mt-0.5 truncate font-mono text-[11px] text-muted" title={location}>
                          {location}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}

            {visibleNodes.length < filteredNodes.length && (
              <button
                type="button"
                onClick={() => setNodeLimit((prev) => prev + INTERACTION_PAGE_SIZE)}
                className="mt-2.5 w-full rounded-md border border-line bg-surface py-1.5 text-xs font-medium text-fg-secondary hover:bg-surface-muted"
              >
                {t('verification.posture.subViews.showMore', { remaining: filteredNodes.length - visibleNodes.length })}
              </button>
            )}
          </div>

          {/* 交互关系边栏 */}
          <div className="rounded-lg border border-line bg-surface-muted/30 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-fg-secondary">
                {t('verification.posture.subViews.edgesTitle', { count: filteredEdges.length })}
              </h3>
              <span className="text-[11px] text-muted">
                {t('verification.posture.subViews.showingSummary', {
                  shown: visibleEdges.length,
                  total: filteredEdges.length
                })}
              </span>
            </div>

            {edgeTypeCounts.length > 1 && (
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => { setEdgeType('ALL'); setEdgeLimit(INTERACTION_PAGE_SIZE) }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                    edgeType === 'ALL'
                      ? 'bg-accent text-white'
                      : 'border border-line bg-surface text-fg-secondary hover:bg-surface-muted'
                  }`}
                >
                  {t('verification.posture.subViews.filterAll')} ({edges.length})
                </button>
                {edgeTypeCounts.map(([type, count]) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => { setEdgeType(type); setEdgeLimit(INTERACTION_PAGE_SIZE) }}
                    className={`rounded-md px-2 py-0.5 font-mono text-[11px] transition ${
                      edgeType === type
                        ? 'bg-accent text-white'
                        : 'border border-line bg-surface text-fg-secondary hover:bg-surface-muted'
                    }`}
                  >
                    {type} ({count})
                  </button>
                ))}
              </div>
            )}

            {visibleEdges.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">{t('verification.posture.subViews.noFilterMatch')}</p>
            ) : (
              <ul className="max-h-96 space-y-1.5 overflow-y-auto text-xs">
                {visibleEdges.map((edge, idx) => (
                  <li key={edge.id || `${edge.from}-${edge.to}-${idx}`} className="rounded border border-line bg-surface px-2.5 py-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-fg" title={`${edge.from} → ${edge.to}`}>
                        {edge.from} → {edge.to}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        {edge.type && (
                          <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-secondary">
                            {edge.type}
                          </span>
                        )}
                        {edge.confidence && (
                          <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-muted">
                            {edge.confidence}
                          </span>
                        )}
                      </div>
                    </div>
                    {edge.reason && <p className="mt-0.5 text-[11px] text-muted">{edge.reason}</p>}
                  </li>
                ))}
              </ul>
            )}

            {visibleEdges.length < filteredEdges.length && (
              <button
                type="button"
                onClick={() => setEdgeLimit((prev) => prev + INTERACTION_PAGE_SIZE)}
                className="mt-2.5 w-full rounded-md border border-line bg-surface py-1.5 text-xs font-medium text-fg-secondary hover:bg-surface-muted"
              >
                {t('verification.posture.subViews.showMore', { remaining: filteredEdges.length - visibleEdges.length })}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
