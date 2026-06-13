import { useEffect, useState } from 'react'
import { GitGraph, LoaderCircle, Trash2, Wand2 } from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Tooltip } from '@/components/ui/tooltip'
import { useBookStore } from '@/stores/useBookStore'
import { useOutlinePlotStore } from '@/stores/useOutlinePlotStore'
import { PlotExtractResultPanel } from '@/components/PlotExtractResultPanel'
import { cn } from '@/lib/utils'

export function PlotListPage() {
  const currentBookId = useBookStore((s) => s.currentBookId)
  const currentBook = useBookStore((s) => s.currentBook)

  const {
    plots,
    plotFilter,
    plotLoading,
    extractionResult,
    extractionBusy,
    overlapResults,
    error,
    loadPlots,
    setPlotFilter,
    startExtraction,
    confirmExtractedPlots,
    cancelExtraction,
    deletePlot,
  } = useOutlinePlotStore()

  const [detailPlot, setDetailPlot] = useState<PlotEntry | null>(null)
  const hasBook = currentBookId !== null && currentBook !== null

  useEffect(() => {
    if (currentBookId) loadPlots(currentBookId)
  }, [currentBookId, plotFilter])

  const handleDemoExtract = async () => {
    if (!currentBookId) return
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

  if (!hasBook) {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-4 max-w-md">
            <GitGraph className="h-16 w-16 text-muted-foreground mx-auto" />
            <h2 className="text-h2 font-display text-foreground">情节管理</h2>
            <p className="text-body text-muted-foreground">
              请先创建或选择一本书籍，即可管理情节。
            </p>
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      <div className="h-full flex flex-col px-6 py-4">
        <div className="flex items-center gap-3 mb-6">
          <h2 className="text-h3 font-display text-foreground">情节管理</h2>
          <div className="flex-1" />
          <select
            value={plotFilter}
            onChange={(e) => setPlotFilter(e.target.value as any)}
            className="text-sm border border-border rounded-md px-3 py-1.5 bg-background"
          >
            <option value="all">全部叙事线</option>
            <option value="main">主线</option>
            <option value="subplot">支线</option>
            <option value="background">背景线</option>
          </select>
          <Button size="sm" onClick={handleDemoExtract} disabled={extractionBusy}>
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

        {error && (
          <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {plotLoading ? (
            <div className="flex items-center justify-center py-20">
              <LoaderCircle className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : plots.length === 0 ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center space-y-3">
                <Wand2 className="h-12 w-12 text-muted-foreground mx-auto" />
                <p className="text-body text-muted-foreground">暂无情节数据</p>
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
                        <h3 className="font-medium text-foreground">{plot.name}</h3>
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
                        <span>第{plot.chapterFrom}-{plot.chapterTo}章</span>
                        {plot.predecessorPlotNames.length > 0 && (
                          <span>前置：{plot.predecessorPlotNames.join('、')}</span>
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

        {/* 详情弹窗 */}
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
                  <span className="text-xs font-medium text-muted-foreground">叙事技法：</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {detailPlot.techniques.map((t) => (
                      <Badge key={t} className="text-xs bg-blue-50 text-blue-700">{t}</Badge>
                    ))}
                  </div>
                </div>
              )}
              {detailPlot.foreshadowing && detailPlot.foreshadowing.length > 0 && (
                <div className="mb-3">
                  <span className="text-xs font-medium text-muted-foreground">伏笔：</span>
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
                  <span className="text-xs font-medium text-muted-foreground">前置情节：</span>
                  <span className="text-sm text-foreground ml-1">
                    {detailPlot.predecessorPlotNames.join('、')}
                  </span>
                </div>
              )}
              <div className="flex justify-end mt-4">
                <Button variant="outline" size="sm" onClick={() => setDetailPlot(null)}>
                  关闭
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 提取确认弹窗 */}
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
