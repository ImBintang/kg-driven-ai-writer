// 数据转换 — knowledge → G6 图数据 / plot → G6 DAG 数据

import type { KnowledgeEntry } from '@/preload/api'
import { ENTITY_TYPE_COLORS, FALLBACK_COLORS } from './g6-theme'

interface GraphNode {
  id: string
  label: string
  type: string
  color: string
  chapterRange?: [number, number | null]
  // knowledge-specific
  isCenter?: boolean
  attributes?: Record<string, string>
  // plot-specific
  size?: number
  data?: unknown
}

interface GraphEdge {
  source: string
  target: string
  label: string
  style?: 'solid' | 'dashed'
  data?: unknown
}

interface GraphData {
  nodes: GraphNode[]
  edges: GraphEdge[]
  sameEventGroups?: Array<{ groupId: string; nodeIds: string[] }>
}

// ─── 知识图谱 ───

export function knowledgeToGraphData(
  entities: KnowledgeEntry[],
  options: { maxNodes?: number; centerId?: string; maxHops?: number } = {},
): GraphData & { hiddenCount: number } {
  const { maxNodes = 200, centerId, maxHops = 2 } = options

  let filtered = [...entities]

  // 辐射中心模式：BFS 取 N-hop 邻居
  if (centerId) {
    const center = entities.find((e) => e.id === centerId)
    if (center) {
      const included = new Set<string>([centerId])
      let frontier = new Set<string>([centerId])
      for (let hop = 0; hop < maxHops; hop++) {
        const nextFrontier = new Set<string>()
        for (const eid of frontier) {
          const entity = entities.find((e) => e.id === eid)
          if (!entity?.relations) continue
          for (const rel of entity.relations) {
            const target = entities.find((e) => e.entityName === rel.targetEntity)
            if (target && !included.has(target.id)) {
              included.add(target.id)
              nextFrontier.add(target.id)
            }
          }
        }
        frontier = nextFrontier
        if (frontier.size === 0) break
      }
      filtered = entities.filter((e) => included.has(e.id))
    }
  }

  // 限制节点数
  let hiddenCount = 0
  if (filtered.length > maxNodes) {
    // 按关系数降序取 top N
    const sorted = [...filtered].sort((a, b) => (b.relations?.length || 0) - (a.relations?.length || 0))
    filtered = sorted.slice(0, maxNodes)
    hiddenCount = entities.length - maxNodes
  }

  // 重置颜色 fallback 索引
  let fallbackIdx = 0
  const nameToColor = new Map<string, string>()
  for (const e of filtered) {
    if (e.entityType && ENTITY_TYPE_COLORS[e.entityType]) {
      nameToColor.set(e.id, ENTITY_TYPE_COLORS[e.entityType])
    } else {
      nameToColor.set(e.id, FALLBACK_COLORS[fallbackIdx % FALLBACK_COLORS.length])
      fallbackIdx++
    }
  }

  const includedIds = new Set(filtered.map((e) => e.id))
  const nameToId = new Map(filtered.map((e) => [e.entityName, e.id]))

  const nodes: GraphNode[] = filtered.map((e) => ({
    id: e.id,
    label: e.entityName,
    type: e.entityType || '未知',
    color: nameToColor.get(e.id) || '#7A6F5E',
    chapterRange: [e.validFromChapter, e.validToChapter] as [number, number | null],
    isCenter: e.id === centerId,
    attributes: e.attributes,
  }))

  const edges: GraphEdge[] = []
  for (const e of filtered) {
    if (!e.relations) continue
    for (const rel of e.relations) {
      const targetId = nameToId.get(rel.targetEntity)
      if (targetId && includedIds.has(targetId)) {
        edges.push({
          source: e.id,
          target: targetId,
          label: rel.relation,
          style: 'solid',
        })
      }
    }
  }

  return { nodes, edges, hiddenCount }
}

// ─── 情节 DAG ───

interface PlotForDag {
  id: string
  name: string
  chapterFrom: number
  chapterTo: number
  narrativeLine: 'main' | 'subplot' | 'background'
  techniques?: string[]
  predecessorPlotNames?: string[]
  sameEventGroupId?: string | null
}

export function plotsToDagData(plots: PlotForDag[]): GraphData {
  const NARRATIVE_COLORS: Record<string, string> = {
    main: '#C47E3A',
    subplot: '#7A6F5E',
    background: '#E2DCD2',
  }

  const nameToId = new Map(plots.map((p) => [p.name, p.id]))
  const nodes: GraphNode[] = plots.map((p) => {
    const span = Math.max(p.chapterTo - p.chapterFrom + 1, 1)
    const size = Math.min(60 + span * 3, 120)
    return {
      id: p.id,
      label: `${p.name}\n第${p.chapterFrom}-${p.chapterTo}章`,
      type: p.narrativeLine,
      color: NARRATIVE_COLORS[p.narrativeLine] || '#7A6F5E',
      size,
      data: p,
    }
  })

  const edges: GraphEdge[] = []
  for (const p of plots) {
    if (!p.predecessorPlotNames) continue
    for (const predName of p.predecessorPlotNames) {
      const predId = nameToId.get(predName)
      if (predId) {
        edges.push({
          source: predId,
          target: p.id,
          label: '',
          style: p.techniques?.includes('flashback') ? 'dashed' : 'solid',
        })
      }
    }
  }

  // 同事件组聚合
  const groupMap = new Map<string, string[]>()
  for (const p of plots) {
    if (p.sameEventGroupId) {
      const group = groupMap.get(p.sameEventGroupId) || []
      group.push(p.id)
      groupMap.set(p.sameEventGroupId, group)
    }
  }
  const sameEventGroups = Array.from(groupMap.entries())
    .filter(([, ids]) => ids.length > 1)
    .map(([groupId, nodeIds]) => ({ groupId, nodeIds }))

  return { nodes, edges, sameEventGroups }
}

export type { GraphNode, GraphEdge, GraphData, PlotForDag }
