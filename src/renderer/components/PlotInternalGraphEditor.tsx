// 情节内部图手动编辑器 — G6 小画布 + undo/redo

import { useEffect, useRef, useState, useCallback } from 'react'
import { Graph } from '@antv/g6'
import { Plus, ArrowUpRight, ArrowDownLeft, Redo, Undo, Trash2, Save, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { G6_COMMON } from '@/lib/g6-theme'

interface PlotInternalGraph {
  nodes: Array<{ id: string; label: string }>
  edges: Array<{ from: string; to: string }>
}

interface PlotInternalGraphEditorProps {
  initialGraph: PlotInternalGraph | null
  onSave: (graph: PlotInternalGraph) => void
  readOnly?: boolean
}

interface HistoryEntry {
  nodes: Array<{ id: string; label: string }>
  edges: Array<{ from: string; to: string }>
}

export function PlotInternalGraphEditor({
  initialGraph,
  onSave,
  readOnly = false,
}: PlotInternalGraphEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef<Graph | null>(null)
  const [nodes, setNodes] = useState<Array<{ id: string; label: string }>>(initialGraph?.nodes || [])
  const [edges, setEdges] = useState<Array<{ from: string; to: string }>>(initialGraph?.edges || [])
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [saving, setSaving] = useState(false)
  const [addMode, setAddMode] = useState<'node' | 'edge' | null>(null)
  const [edgeFrom, setEdgeFrom] = useState<string | null>(null)

  const pushHistory = useCallback(
    (n: Array<{ id: string; label: string }>, e: Array<{ from: string; to: string }>) => {
      setHistory((prev) => {
        const newHistory = prev.slice(0, historyIndex + 1)
        newHistory.push({ nodes: n, edges: e })
        if (newHistory.length > 20) newHistory.shift()
        return newHistory
      })
      setHistoryIndex((prev) => Math.min(prev + 1, 19))
    },
    [historyIndex],
  )

  const undo = () => {
    if (historyIndex > 0) {
      const idx = historyIndex - 1
      const entry = history[idx]
      setNodes(entry.nodes)
      setEdges(entry.edges)
      setHistoryIndex(idx)
    }
  }

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const idx = historyIndex + 1
      const entry = history[idx]
      setNodes(entry.nodes)
      setEdges(entry.edges)
      setHistoryIndex(idx)
    }
  }

  const addNode = () => {
    const id = `n${Date.now()}`
    const newNode = { id, label: `节点 ${nodes.length + 1}` }
    const newNodes = [...nodes, newNode]
    setNodes(newNodes)
    pushHistory(newNodes, edges)
  }

  const handleNodeClick = (nodeId: string) => {
    if (!addMode) return
    if (addMode === 'edge') {
      if (!edgeFrom) {
        setEdgeFrom(nodeId)
      } else {
        const newEdge = { from: edgeFrom, to: nodeId }
        const newEdges = [...edges, newEdge]
        setEdges(newEdges)
        pushHistory(nodes, newEdges)
        setEdgeFrom(null)
        setAddMode(null)
      }
    }
  }

  const deleteSelected = () => {
    // Simple delete: remove last node
    if (nodes.length > 0) {
      const newNodes = nodes.slice(0, -1)
      const removedId = nodes[nodes.length - 1].id
      const newEdges = edges.filter((e) => e.from !== removedId && e.to !== removedId)
      setNodes(newNodes)
      setEdges(newEdges)
      pushHistory(newNodes, newEdges)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      onSave({ nodes, edges })
    } finally {
      setSaving(false)
    }
  }

  // Initialize G6 rendering
  useEffect(() => {
    if (!containerRef.current) return
    if (graphRef.current) {
      graphRef.current.destroy()
      graphRef.current = null
    }

    const container = containerRef.current
    const g6Nodes = nodes.map((n) => ({
      id: n.id,
      data: { label: n.label, isEdgeFrom: n.id === edgeFrom },
    }))

    const g6Edges = edges.map((e) => ({
      source: e.from,
      target: e.to,
    }))

    const graph = new Graph({
      container,
      width: container.clientWidth,
      height: container.clientHeight || 300,
      data: { nodes: g6Nodes, edges: g6Edges },
      layout: {
        type: 'force',
        preventOverlap: true,
        nodeStrength: -100,
      },
      node: {
        style: {
          fill: '#C47E3A',
          stroke: '#E2DCD2',
          lineWidth: 2,
          size: 60,
          labelText: (d: any) => d.data?.label || d.id,
          labelFill: '#2B2B26',
          labelFontSize: 11,
          labelFontFamily: G6_COMMON.nodeLabelFont,
          labelPlacement: 'center',
        },
      },
      edge: {
        style: {
          stroke: '#7A6F5E',
          endArrow: true,
        },
      },
      behaviors: readOnly ? ['zoom-canvas', 'drag-canvas'] : ['zoom-canvas', 'drag-canvas', 'drag-node'],
    })

    graph.on('node:click', (evt: any) => {
      const nodeId = typeof evt.target?.id === 'string' ? evt.target.id : ''
      if (nodeId) handleNodeClick(nodeId)
    })

    graph.render()
    graphRef.current = graph

    return () => {
      graph.destroy()
      graphRef.current = null
    }
  }, [nodes, edges, readOnly, edgeFrom])

  if (nodes.length === 0 && edges.length === 0 && !addMode) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-4 border border-border rounded-lg bg-card">
        <p className="text-body text-muted-foreground">暂无内部情节图</p>
        {!readOnly && (
          <Button variant="secondary" size="sm" onClick={addNode}>
            <Plus className="h-4 w-4 mr-1.5" />
            添加节点
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* 工具栏 */}
      {!readOnly && (
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant={addMode === 'node' ? 'default' : 'secondary'}
            size="sm"
            onClick={() => {
              setAddMode(addMode === 'node' ? null : 'node')
              setEdgeFrom(null)
              if (addMode !== 'node') addNode()
            }}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            添加节点
          </Button>
          <Button
            variant={addMode === 'edge' ? 'default' : 'secondary'}
            size="sm"
            onClick={() => {
              setAddMode(addMode === 'edge' ? null : 'edge')
              setEdgeFrom(null)
            }}
          >
            <ArrowUpRight className="h-3.5 w-3.5 mr-1" />
            连线模式 {edgeFrom ? '(点击目标)' : '(点击起点)'}
          </Button>
          <span className="w-px h-5 bg-border" />
          <Button variant="secondary" size="sm" onClick={undo} disabled={historyIndex <= 0}>
            <Undo className="h-3.5 w-3.5 mr-1" />
            撤销
          </Button>
          <Button variant="secondary" size="sm" onClick={redo} disabled={historyIndex >= history.length - 1}>
            <Redo className="h-3.5 w-3.5 mr-1" />
            重做
          </Button>
          <Button variant="secondary" size="sm" onClick={deleteSelected}>
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            删除末节点
          </Button>
          <div className="flex-1" />
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? (
              <LoaderCircle className="h-3.5 w-3.5 mr-1 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5 mr-1" />
            )}
            保存
          </Button>
        </div>
      )}

      {/* G6 画布 */}
      <div ref={containerRef} className="rounded-lg border border-border bg-card" style={{ minHeight: 300 }} />
    </div>
  )
}
