// 知识图谱组件 — AntV G6 v5 力导向图

import { useEffect, useRef, useState, useCallback } from 'react'
import { Graph } from '@antv/g6'
import { Download, ZoomIn, ZoomOut, Maximize, LoaderCircle, FileCode } from 'lucide-react'
import { useBookStore } from '@/stores/useBookStore'
import { Button } from '@/components/ui/button'
import { knowledgeToGraphData } from '@/lib/graph-transforms'
import { G6_COMMON } from '@/lib/g6-theme'

interface KnowledgeGraphProps {
  bookId: string
  initialCenterEntityId?: string
}

export function KnowledgeGraph({ bookId, initialCenterEntityId }: KnowledgeGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef<Graph | null>(null)
  const [loading, setLoading] = useState(true)
  const [entities, setEntities] = useState<KnowledgeEntry[]>([])
  const [chapterRange, setChapterRange] = useState<[number, number]>([1, 999])
  const [maxChapter, setMaxChapter] = useState(1)
  const [centerId, setCenterId] = useState<string | null>(initialCenterEntityId || null)
  const [hiddenCount, setHiddenCount] = useState(0)
  const [selectedNode, setSelectedNode] = useState<KnowledgeEntry | null>(null)

  // 加载实体
  useEffect(() => {
    if (!bookId) return
    setLoading(true)
    window.electronAPI.knowledge.list(bookId, {}).then((list) => {
      const valid = list.filter((e) => (e as any).isDeleted !== 1)
      setEntities(valid)
      const maxCh = Math.max(...valid.map((e) => e.validFromChapter || 1), 1)
      setMaxChapter(maxCh)
      setChapterRange([1, maxCh])
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [bookId])

  // 章节范围过滤
  const filteredEntities = entities.filter((e) => {
    const from = e.validFromChapter
    const to = e.validToChapter || 999999
    return from <= chapterRange[1] && to >= chapterRange[0]
  })

  // 初始化 / 更新 G6
  useEffect(() => {
    if (!containerRef.current || filteredEntities.length === 0) {
      if (graphRef.current) {
        graphRef.current.destroy()
        graphRef.current = null
      }
      return
    }

    // Cleanup previous
    if (graphRef.current) {
      graphRef.current.destroy()
      graphRef.current = null
    }

    const container = containerRef.current
    const { nodes, edges, hiddenCount: hc } = knowledgeToGraphData(filteredEntities, {
      centerId: centerId || undefined,
      maxHops: 2,
      maxNodes: 200,
    })
    setHiddenCount(hc)

    const graph = new Graph({
      container,
      width: container.clientWidth,
      height: container.clientHeight,
      data: { nodes, edges },
      layout: {
        type: 'force',
        preventOverlap: true,
        nodeStrength: -200,
      },
      node: {
        style: (d: any) => {
          const color = d.style?.color || d.data?.color || '#7A6F5E'
          const isCenter = d.style?.isCenter || d.data?.isCenter
          return {
            fill: color,
            stroke: isCenter ? '#C47E3A' : '#E2DCD2',
            lineWidth: isCenter ? 3 : 1,
            labelText: d.style?.labelText || d.data?.label || d.id,
            labelFill: '#2B2B26',
            labelFontSize: 12,
            labelFontFamily: G6_COMMON.nodeLabelFont,
            labelPlacement: 'bottom',
            labelOffsetY: 8,
          }
        },
      },
      edge: {
        style: {
          stroke: '#7A6F5E',
          labelFill: '#7A6F5E',
          labelFontSize: 10,
        },
      },
      behaviors: ['zoom-canvas', 'drag-canvas', 'drag-node', 'click-element'],
    })

    graph.on('node:click', (evt: any) => {
      const nodeData = evt?.data || evt?.target?.id
      const entityId = typeof nodeData === 'object' ? nodeData.id : nodeData
      const entity = entities.find((e) => e.id === entityId)
      if (entity) setSelectedNode(entity)
    })

    graph.render()
    graphRef.current = graph

    return () => {
      graph.destroy()
      graphRef.current = null
    }
  }, [filteredEntities, centerId])

  // Handle resize
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current && graphRef.current) {
        graphRef.current.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight)
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const handleZoomIn = () => graphRef.current?.zoomTo(graphRef.current.getZoom() * 1.2)
  const handleZoomOut = () => graphRef.current?.zoomTo(graphRef.current.getZoom() / 1.2)
  const handleFitView = () => graphRef.current?.fitView()
  const handleExportPng = useCallback(async () => {
    if (!graphRef.current) return
    const canvas = await graphRef.current.toCanvas({ type: 'dataURL' } as any)
    if (canvas) {
      const link = document.createElement('a')
      link.download = 'knowledge-graph.png'
      link.href = canvas as string
      link.click()
    }
  }, [])

  const handleExportSvg = useCallback(async () => {
    if (!graphRef.current) return
    try {
      const svgElement = await (graphRef.current as any).toSVG?.()
      if (svgElement) {
        const svgString = typeof svgElement === 'string' ? svgElement : (svgElement as any).outerHTML || ''
        if (svgString) {
          const blob = new Blob([svgString], { type: 'image/svg+xml' })
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.download = 'knowledge-graph.svg'
          link.href = url
          link.click()
          URL.revokeObjectURL(url)
        }
      }
    } catch {
      // SVG 导出不可用时静默失败
    }
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoaderCircle className="h-6 w-6 text-muted-foreground animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex gap-4 h-full">
      {/* G6 画布 */}
      <div className="flex-1 flex flex-col min-h-[500px]">
        {/* 工具栏 */}
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          {/* 章节范围滑块 */}
          <div className="flex items-center gap-2 text-caption text-muted-foreground mr-4">
            <span>章节:</span>
            <input
              type="number"
              min={1}
              max={maxChapter}
              value={chapterRange[0]}
              onChange={(e) => setChapterRange([Number(e.target.value), chapterRange[1]])}
              className="w-16 px-2 py-0.5 rounded border border-border bg-card text-foreground text-caption"
            />
            <span>—</span>
            <input
              type="number"
              min={1}
              max={maxChapter}
              value={chapterRange[1]}
              onChange={(e) => setChapterRange([chapterRange[0], Number(e.target.value)])}
              className="w-16 px-2 py-0.5 rounded border border-border bg-card text-foreground text-caption"
            />
          </div>

          {/* 辐射中心 */}
          {centerId && (
            <Button variant="secondary" size="sm" onClick={() => setCenterId(null)}>
              取消辐射
            </Button>
          )}

          <div className="flex-1" />

          {/* 缩放控制 */}
          <Button variant="secondary" size="sm" onClick={handleZoomIn} title="放大">
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="sm" onClick={handleZoomOut} title="缩小">
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="sm" onClick={handleFitView} title="适合视图">
            <Maximize className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportPng} title="导出 PNG">
            <Download className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportSvg} title="导出 SVG">
            <FileCode className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* 降采样提示 */}
        {hiddenCount > 0 && (
          <div className="mb-2 px-3 py-1.5 rounded bg-muted text-caption text-muted-foreground">
            已隐藏 {hiddenCount} 个低关联实体，缩小章节范围可查看更多
          </div>
        )}

        {/* G6 容器 */}
        <div ref={containerRef} className="flex-1 rounded-lg border border-border bg-card min-h-[400px]" />
      </div>

      {/* 详情面板 */}
      {selectedNode && (
        <div className="w-72 flex-shrink-0 border-l border-border p-4 space-y-3 overflow-y-auto">
          <h3 className="text-h3 font-display text-foreground">{selectedNode.entityName}</h3>
          {selectedNode.entityType && (
            <span className="inline-block px-2 py-0.5 rounded text-caption bg-muted text-foreground">
              {selectedNode.entityType}
            </span>
          )}
          {selectedNode.attributes && Object.keys(selectedNode.attributes).length > 0 && (
            <div>
              <h4 className="text-caption font-medium text-muted-foreground mb-2">属性</h4>
              <div className="space-y-1">
                {Object.entries(selectedNode.attributes).map(([k, v]) => (
                  <div key={k} className="text-caption">
                    <span className="text-muted-foreground">{k}:</span>{' '}
                    <span className="text-foreground">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="text-caption text-muted-foreground">
            有效范围: 第{selectedNode.validFromChapter}章 —{' '}
            {selectedNode.validToChapter ? `第${selectedNode.validToChapter}章` : '至今'}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setCenterId(selectedNode.id)}>
            以此为辐射中心
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setSelectedNode(null)}>
            关闭详情
          </Button>
        </div>
      )}
    </div>
  )
}
