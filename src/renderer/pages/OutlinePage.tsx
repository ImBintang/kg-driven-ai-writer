import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ListChecks,
  Plus,
  GripVertical,
  Edit3,
  Trash2,
  BookOpen,
  LoaderCircle,
  Wand2,
} from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Tooltip } from '@/components/ui/tooltip'
import { useBookStore } from '@/stores/useBookStore'
import { useOutlinePlotStore } from '@/stores/useOutlinePlotStore'
import { OutlineEditDialog } from '@/components/OutlineEditDialog'
import { PlotExtractResultPanel } from '@/components/PlotExtractResultPanel'
import { cn } from '@/lib/utils'
import { OUTLINE_STATUS_LABELS, OUTLINE_STATUS_COLORS } from '@/types/plot'

// 简单的无依赖 dnd 实现：使用 HTML5 drag & drop
// @dnd-kit 对于 OutlinePage 的简单列表有些过重

type TabType = 'outline' | 'plot'

export function OutlinePage() {
  const currentBookId = useBookStore((s) => s.currentBookId)
  const currentBook = useBookStore((s) => s.currentBook)
  const navigate = useNavigate()

  const {
    outlines,
    outlineLoading,
    plots,
    plotFilter,
    plotLoading,
    extractionResult,
    extractionBusy,
    overlapResults,
    error,
    loadOutlines,
    createOutline,
    updateOutline,
    deleteOutline,
    reorderOutlines,
    loadPlots,
    setPlotFilter,
    startExtraction,
    confirmExtractedPlots,
    cancelExtraction,
    deletePlot,
  } = useOutlinePlotStore()

  const [activeTab, setActiveTab] = useState<TabType>('outline')
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editingOutline, setEditingOutline] = useState<OutlineDraft | null>(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [dragItem, setDragItem] = useState<number | null>(null)
  const [detailPlot, setDetailPlot] = useState<PlotEntry | null>(null)
  const [writingBusy, setWritingBusy] = useState(false)

  const hasBook = currentBookId !== null && currentBook !== null

  // ─── 大纲 → 写作跳转 ───
  const handleStartWriting = async (outline: OutlineDraft) => {
    if (!currentBookId) return
    setWritingBusy(true)
    try {
      const result = await window.electronAPI.outline.generateMarkdown(
        currentBookId,
        outline.id,
      )
      navigate('/writing', {
        state: {
          prefillContent: result.markdown,
          sourceOutlineId: outline.id,
        },
      })
    } catch {
      // 失败时仍跳转，但不带预填内容
      navigate('/writing')
    } finally {
      setWritingBusy(false)
    }
  }

  // 加载数据
  useEffect(() => {
    if (currentBookId) {
      if (activeTab === 'outline') loadOutlines(currentBookId)
      else loadPlots(currentBookId)
    }
  }, [currentBookId, activeTab])

  // ─── 大纲操作 ───

  const handleCreateOutline = () => {
    setEditingOutline(null)
    setEditDialogOpen(true)
  }

  const handleEditOutline = (outline: OutlineDraft) => {
    setEditingOutline(outline)
    setEditDialogOpen(true)
  }

  const handleSaveOutline = async (params: any) => {
    if (!currentBookId) return
    if (editingOutline) {
      await updateOutline(currentBookId, editingOutline.id, params)
    } else {
      await createOutline(currentBookId, params)
    }
    setEditDialogOpen(false)
  }

  const handleDeleteOutline = async () => {
    if (!currentBookId || !deleteConfirmId) return
    await deleteOutline(currentBookId, deleteConfirmId)
    setDeleteConfirmId(null)
  }

  // HTML5 拖拽排序
  const handleDragStart = (index: number) => {
    setDragItem(index)
  }

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    if (dragItem === null || dragItem === index) return
    const reordered = [...outlines]
    const [moved] = reordered.splice(dragItem, 1)
    reordered.splice(index, 0, moved)
    // 乐观更新本地
    useOutlinePlotStore.setState({ outlines: reordered })
    setDragItem(index)
  }

  const handleDragEnd = async () => {
    if (!currentBookId || dragItem === null) return
    setDragItem(null)
    // 持久化排序
    const state = useOutlinePlotStore.getState()
    const items = state.outlines.map((o, i) => ({
      id: o.id,
      sortOrder: i + 1,
    }))
    await reorderOutlines(currentBookId, items)
  }

  // ─── 情节操作 ───

  const handleDemoExtract = async () => {
    if (!currentBookId) return
    // 使用 mock 章节文本
    const { mockPlotChapterTexts } = await import('../../main/agents/mock-data')
    const chapterTexts = mockPlotChapterTexts()
    await startExtraction(currentBookId, chapterTexts, { from: 2, to: 4 })
  }

  const handleConfirmExtraction = async (confirmed: CreatePlotParams[]) => {
    if (!currentBookId) return
    await confirmExtractedPlots(currentBookId, confirmed)
  }

  const handleDeletePlot = async (id: string) => {
    if (!currentBookId) return
    await deletePlot(currentBookId, id)
  }

  // ─── 无书状态 ───

  if (!hasBook) {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-4 max-w-md">
            <ListChecks className="h-16 w-16 text-muted-foreground mx-auto" />
            <h2 className="text-h2 font-display text-foreground">大纲管理</h2>
            <p className="text-body text-muted-foreground">
              请先创建或选择一本书籍，即可开始规划大纲与情节。
            </p>
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      <div className="h-full flex flex-col px-6 py-4">
        {/* ─── Tab 切换 ─── */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-1 bg-muted/60 rounded-lg p-1">
            <button
              className={cn(
                'px-4 py-1.5 text-sm rounded-md transition-colors',
                activeTab === 'outline'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setActiveTab('outline')}
            >
              大纲草稿
            </button>
            <button
              className={cn(
                'px-4 py-1.5 text-sm rounded-md transition-colors',
                activeTab === 'plot'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setActiveTab('plot')}
            >
              情节管理
            </button>
          </div>

          {activeTab === 'outline' && (
            <Button size="sm" onClick={handleCreateOutline}>
              <Plus className="h-4 w-4 mr-1" />
              新建大纲
            </Button>
          )}
        </div>

        {/* ─── 错误提示 ─── */}
        {error && (
          <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* ══════════════════════════ 大纲 Tab ══════════════════════════ */}
        {activeTab === 'outline' && (
          <div className="flex-1 overflow-y-auto">
            {outlineLoading ? (
              <div className="flex items-center justify-center py-20">
                <LoaderCircle className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : outlines.length === 0 ? (
              <div className="flex items-center justify-center py-20">
                <div className="text-center space-y-3">
                  <ListChecks className="h-12 w-12 text-muted-foreground mx-auto" />
                  <p className="text-body text-muted-foreground">
                    暂无大纲草稿
                  </p>
                  <Button variant="outline" size="sm" onClick={handleCreateOutline}>
                    <Plus className="h-4 w-4 mr-1" />
                    创建第一条大纲
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {outlines.map((outline, index) => (
                  <Card
                    key={outline.id}
                    className={cn(
                      'p-3 hoverable transition-all cursor-default',
                      dragItem === index && 'opacity-50'
                    )}
                    draggable
                    onDragStart={() => handleDragStart(index)}
                    onDragOver={(e) => handleDragOver(e, index)}
                    onDragEnd={handleDragEnd}
                  >
                    <div className="flex items-center gap-3">
                      <div className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground">
                        <GripVertical className="h-4 w-4" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <h3 className="font-medium text-foreground truncate">
                            {outline.title}
                          </h3>
                          <Badge className={OUTLINE_STATUS_COLORS[outline.status]}>
                            {OUTLINE_STATUS_LABELS[outline.status]}
                          </Badge>
                          {outline.targetChapter && (
                            <span className="text-xs text-muted-foreground">
                              目标第{outline.targetChapter}章
                            </span>
                          )}
                        </div>
                        {outline.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {outline.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {/* 开始写作按钮 — S3 激活 */}
                        <Tooltip content={writingBusy ? '正在生成写作提纲……' : '生成 Markdown 提纲并开始写作'}>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={writingBusy}
                            onClick={() => handleStartWriting(outline)}
                          >
                            {writingBusy ? (
                              <LoaderCircle className="h-4 w-4 animate-spin" />
                            ) : (
                              <BookOpen className="h-4 w-4" />
                            )}
                          </Button>
                        </Tooltip>
                        <Tooltip content="编辑">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditOutline(outline)}
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>
                        </Tooltip>
                        <Tooltip content="删除">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteConfirmId(outline.id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </Tooltip>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════ 情节 Tab ══════════════════════════ */}
        {activeTab === 'plot' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* 工具栏 */}
            <div className="flex items-center gap-3 mb-4">
              <select
                value={plotFilter}
                onChange={(e) => {
                  setPlotFilter(e.target.value as any)
                  if (currentBookId) loadPlots(currentBookId)
                }}
                className="text-sm border border-border rounded-md px-3 py-1.5 bg-background"
              >
                <option value="all">全部叙事线</option>
                <option value="main">主线</option>
                <option value="subplot">支线</option>
                <option value="background">背景线</option>
              </select>

              <div className="flex-1" />

              <Button
                size="sm"
                onClick={handleDemoExtract}
                disabled={extractionBusy}
              >
                {extractionBusy ? (
                  <>
                    <LoaderCircle className="h-4 w-4 mr-1 animate-spin" />
                    提取中...
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4 mr-1" />
                    Demo 提取情节
                  </>
                )}
              </Button>
            </div>

            {/* 列表 */}
            <div className="flex-1 overflow-y-auto">
              {plotLoading ? (
                <div className="flex items-center justify-center py-20">
                  <LoaderCircle className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : plots.length === 0 ? (
                <div className="flex items-center justify-center py-20">
                  <div className="text-center space-y-3">
                    <Wand2 className="h-12 w-12 text-muted-foreground mx-auto" />
                    <p className="text-body text-muted-foreground">
                      暂无情节数据
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleDemoExtract}
                      disabled={extractionBusy}
                    >
                      Demo 提取情节
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {plots.map((plot) => (
                    <Card
                      key={plot.id}
                      className="p-3 hoverable transition-all cursor-pointer"
                      onClick={() => setDetailPlot(plot)}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            'w-1 self-stretch rounded-full',
                            plot.narrativeLine === 'main'
                              ? 'bg-amber-500'
                              : plot.narrativeLine === 'subplot'
                              ? 'bg-stone-400'
                              : 'bg-slate-300'
                          )}
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <h3 className="font-medium text-foreground">
                              {plot.name}
                            </h3>
                            <Badge
                              className={
                                plot.narrativeLine === 'main'
                                  ? 'bg-amber-100 text-amber-800'
                                  : plot.narrativeLine === 'subplot'
                                  ? 'bg-stone-100 text-stone-600'
                                  : 'bg-slate-100 text-slate-500'
                              }
                            >
                              {plot.narrativeLine === 'main'
                                ? '主线'
                                : plot.narrativeLine === 'subplot'
                                ? '支线'
                                : '背景线'}
                            </Badge>
                            {plot.foreshadowing && plot.foreshadowing.length > 0 && (
                              <Badge className="bg-red-100 text-red-700">
                                {plot.foreshadowing.length} 伏笔
                              </Badge>
                            )}
                          </div>
                          {plot.description && (
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {plot.description}
                            </p>
                          )}
                          <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                            <span>
                              第{plot.chapterFrom}-{plot.chapterTo}章
                            </span>
                            {plot.predecessorPlotNames.length > 0 && (
                              <span>
                                前置：{plot.predecessorPlotNames.join('、')}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Tooltip content="删除">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeletePlot(plot.id)
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </Tooltip>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── 大纲编辑弹窗 ─── */}
        <OutlineEditDialog
          open={editDialogOpen}
          outline={editingOutline}
          onClose={() => {
            setEditDialogOpen(false)
            setEditingOutline(null)
          }}
          onSaved={handleSaveOutline}
        />

        {/* ─── 大纲删除确认 ─── */}
        {deleteConfirmId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
            <div className="bg-background border border-border rounded-lg p-6 shadow-lg max-w-sm w-full">
              <h3 className="font-medium text-foreground mb-2">确认删除</h3>
              <p className="text-sm text-muted-foreground mb-4">
                确定要删除这条大纲草稿吗？此操作不可撤销。
              </p>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDeleteConfirmId(null)}
                >
                  取消
                </Button>
                <Button
                  size="sm"
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={handleDeleteOutline}
                >
                  删除
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ─── 情节详情弹窗 ─── */}
        {detailPlot && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/20"
            onClick={() => setDetailPlot(null)}
          >
            <div
              className="bg-background border border-border rounded-lg p-6 shadow-lg max-w-lg w-full max-h-[70vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-display text-h3 text-foreground mb-1">
                {detailPlot.name}
              </h3>
              <div className="flex items-center gap-2 mb-3">
                <Badge
                  className={
                    detailPlot.narrativeLine === 'main'
                      ? 'bg-amber-100 text-amber-800'
                      : detailPlot.narrativeLine === 'subplot'
                      ? 'bg-stone-100 text-stone-600'
                      : 'bg-slate-100 text-slate-500'
                  }
                >
                  {detailPlot.narrativeLine === 'main'
                    ? '主线'
                    : detailPlot.narrativeLine === 'subplot'
                    ? '支线'
                    : '背景线'}
                </Badge>
                <span className="text-sm text-muted-foreground">
                  第{detailPlot.chapterFrom}-{detailPlot.chapterTo}章
                </span>
              </div>

              <p className="text-sm text-foreground mb-4 leading-relaxed">
                {detailPlot.description || '暂无描述'}
              </p>

              {detailPlot.techniques.length > 0 && (
                <div className="mb-3">
                  <span className="text-xs font-medium text-muted-foreground">
                    叙事技法：
                  </span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {detailPlot.techniques.map((t) => (
                      <Badge key={t} className="text-xs bg-blue-50 text-blue-700">
                        {t}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {detailPlot.foreshadowing && detailPlot.foreshadowing.length > 0 && (
                <div className="mb-3">
                  <span className="text-xs font-medium text-muted-foreground">
                    伏笔：
                  </span>
                  <div className="mt-1 space-y-1.5">
                    {detailPlot.foreshadowing.map((fs, i) => (
                      <div key={i} className="p-2 rounded bg-red-50 border border-red-100">
                        <p className="text-sm font-medium text-red-800">{fs.title}</p>
                        <p className="text-xs text-red-600 mt-0.5">{fs.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detailPlot.predecessorPlotNames.length > 0 && (
                <div className="mb-3">
                  <span className="text-xs font-medium text-muted-foreground">
                    前置情节：
                  </span>
                  <span className="text-sm text-foreground ml-1">
                    {detailPlot.predecessorPlotNames.join('、')}
                  </span>
                </div>
              )}

              <div className="flex justify-end mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDetailPlot(null)}
                >
                  关闭
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ─── 情节提取确认弹窗 ─── */}
        {extractionResult && (
          <PlotExtractResultPanel
            open={extractionResult !== null}
            plots={extractionResult}
            overlapResults={overlapResults}
            onClose={() => cancelExtraction()}
            onConfirm={handleConfirmExtraction}
          />
        )}
      </div>
    </ErrorBoundary>
  )
}
