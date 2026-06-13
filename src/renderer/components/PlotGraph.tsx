// 情节 DAG 图组件 — AntV G6 v5 Dagre 布局

import { useEffect, useRef, useState, useCallback } from 'react'
import { Graph } from '@antv/g6'
import { ZoomIn, ZoomOut, Maximize, Download, LoaderCircle } from 'lucide-react'
import { useBookStore } from '@/stores/useBookStore'
import { Button } from '@/components/ui/button'
import { plotsToDagData } from '@/lib/graph-transforms'
import type { PlotForDag } from '@/lib/graph-transforms'
import { G6_COMMON, NARRATIVE_LINE_COLORS, VERMILION } from '@/lib/g6-theme'

interface PlotGraphProps {
  bookId: string
  filterLine?: 'main' | 'subplot' | 'background'
}

export function PlotGraph({ bookId, filterLine }: PlotGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef<Graph | null>(null)
  const [loading, setLoading] = useState(true)
  const [plots, setPlots] = useState<PlotForDag[]>([])
  const [groupBoxes, setGroupBoxes] = useState<Array<{
    x: number; y: number; width: number; height: number
  }>>([])

  // 加载情节数据
  useEffect(() => {
    if (!bookId) return
    setLoading(true)
    window.electronAPI.plot.list(bookId, {}).then((list) => {
      const mapped: PlotForDag[] = list.map((p: any) => ({
        id: p.id,
        name: p.name,
        chapterFrom: p.chapterFrom,
        chapterTo: p.chapterTo,
        narrativeLine: p.narrativeLine || 'main',
        techniques: p.techniques || [],
        predecessorPlotNames: p.predecessorPlotNames || [],
        sameEventGroupId: p.sameEventGroupId || null,
      }))
      setPlots(mapped)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [bookId])

  const filteredPlots = filterLine
    ? plots.filter((p) => p.narrativeLine === filterLine)
    : plots

  // 初始化 G6
  useEffect(() => {
    if (!containerRef.current || filteredPlots.length === 0) {
      if (graphRef.current) {
        graphRef.current.destroy()
        graphRef.current = null
      }
      return
    }

    if (graphRef.current) {
      graphRef.current.destroy()
      graphRef.current = null
    }

    const container = containerRef.current
    const { nodes, edges, sameEventGroups } = plotsToDagData(filteredPlots)

    const graph = new Graph({
      container,
      width: container.clientWidth,
      height: container.clientHeight,
      data: { nodes, edges },
      layout: {
        type: 'd3-dag',
        rankdir: 'TB',
        nodesep: 40,
        ranksep: 60,
      } as any,
      node: {
        type: 'rect',
        style: {
          fill: '#C47E3A',
          stroke: '#E2DCD2',
          lineWidth: 1,
          radius: 6,
          labelText: '',
          labelFill: '#2B2B26',
          labelFontSize: 11,
          labelFontFamily: G6_COMMON.nodeLabelFont,
          labelPlacement: 'center',
          size: [160, 60],
        },
        state: {
          // Custom per-node style applied below in data
        },
      },
      edge: {
        style: {
          stroke: '#7A6F5E',
          endArrow: true,
          labelFill: '#7A6F5E',
          labelFontSize: 0,
        },
      },
      behaviors: ['zoom-canvas', 'drag-canvas', 'click-element'],
    })

    // Apply per-node/per-edge styles via render callback
    graph.on('afterrender', () => {
      // 计算同事件组虚线框
      if (sameEventGroups && sameEventGroups.length > 0) {
        try {
          const boxes: Array<{ x: number; y: number; width: number; height: number }> = []
          for (const group of sameEventGroups) {
            const positions: Array<{ x: number; y: number; w: number; h: number }> = []
            for (const nodeId of group.nodeIds) {
              try {
                const pos = graph.getElementPosition(nodeId)
                const data = graph.getNodeData(nodeId)
                const w = (data as any)?.style?.size?.[0] || 160
                const h = (data as any)?.style?.size?.[1] || 60
                positions.push({ x: pos[0] - w / 2, y: pos[1] - h / 2, w, h })
              } catch { /* node not rendered */ }
            }
            if (positions.length > 1) {
              const padding = 12
              const minX = Math.min(...positions.map((p) => p.x))
              const minY = Math.min(...positions.map((p) => p.y))
              const maxX = Math.max(...positions.map((p) => p.x + p.w))
              const maxY = Math.max(...positions.map((p) => p.y + p.h))
              boxes.push({
                x: minX - padding,
                y: minY - padding,
                width: maxX - minX + padding * 2,
                height: maxY - minY + padding * 2,
              })
            }
          }
          setGroupBoxes(boxes)
        } catch {
          setGroupBoxes([])
        }
      } else {
        setGroupBoxes([])
      }
    })

    graph.render()
    graphRef.current = graph

    return () => {
      graph.destroy()
      graphRef.current = null
    }
  }, [filteredPlots])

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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoaderCircle className="h-6 w-6 text-muted-foreground animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* 工具栏 */}
      <div className="flex items-center gap-2 mb-3">
        <div className="flex items-center gap-1 bg-muted rounded-md p-0.5">
          {(['all', 'main', 'subplot', 'background'] as const).map((line) => (
            <button
              key={line}
              onClick={() => {
                /* parent handles filter */
              }}
              className={`px-3 py-1 rounded text-caption transition-colors ${
                (!filterLine && line === 'all') || filterLine === line
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {line === 'all' ? '全部' : line === 'main' ? '主线' : line === 'subplot' ? '支线' : '背景'}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <Button variant="secondary" size="sm" onClick={handleZoomIn} title="放大">
          <ZoomIn className="h-3.5 w-3.5" />
        </Button>
        <Button variant="secondary" size="sm" onClick={handleZoomOut} title="缩小">
          <ZoomOut className="h-3.5 w-3.5" />
        </Button>
        <Button variant="secondary" size="sm" onClick={handleFitView} title="适合视图">
          <Maximize className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* 图例 */}
      <div className="flex items-center gap-4 mb-2 text-caption text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: '#C47E3A' }} />
          主线
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: '#7A6F5E' }} />
          支线
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm border" style={{ borderColor: '#E2DCD2' }} />
          背景线
        </div>
        <span className="mx-2">|</span>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-0.5" style={{ backgroundColor: '#C23B22', backgroundImage: 'repeating-linear-gradient(90deg, #C23B22 0 3px, transparent 3px 6px)' }} />
          闪回边
        </div>
      </div>

      {/* G6 容器 */}
      <div className="relative flex-1 rounded-lg border border-border bg-card min-h-[400px]">
        <div ref={containerRef} className="absolute inset-0" />
        {/* 同事件组虚线框 SVG overlay */}
        {groupBoxes.length > 0 && (
          <svg className="absolute inset-0 pointer-events-none" width="100%" height="100%">
            {groupBoxes.map((box, i) => (
              <rect
                key={i}
                x={box.x}
                y={box.y}
                width={box.width}
                height={box.height}
                fill="none"
                stroke="#7A6F5E"
                strokeDasharray="6,4"
                strokeWidth={1.5}
                rx={8}
              />
            ))}
          </svg>
        )}
      </div>
    </div>
  )
}
