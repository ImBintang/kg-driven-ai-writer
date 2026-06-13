import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Tooltip } from '@/components/ui/tooltip'
import { AlertTriangle, Eye, EyeOff, ChevronDown, ChevronUp } from 'lucide-react'
import {
  NARRATIVE_LINE_LABELS,
  NARRATIVE_LINE_COLORS,
} from '@/types/plot'
import { cn } from '@/lib/utils'

interface PlotExtractResultPanelProps {
  open: boolean
  plots: ExtractedPlot[]
  overlapResults: PlotOverlapCheck[]
  onClose: () => void
  onConfirm: (confirmedPlots: CreatePlotParams[]) => void
}

interface EditablePlot extends ExtractedPlot {
  _keep: boolean
  _expanded: boolean
  _editName: string
  _editDescription: string
  _editChapterFrom: number
  _editChapterTo: number
  _editNarrativeLine: string
}

export function PlotExtractResultPanel({
  open,
  plots,
  overlapResults,
  onClose,
  onConfirm,
}: PlotExtractResultPanelProps) {
  const [editablePlots, setEditablePlots] = useState<EditablePlot[]>([])
  const [saving, setSaving] = useState(false)

  // 初始化可编辑列表
  if (open && editablePlots.length === 0 && plots.length > 0) {
    const initialized = plots.map((p) => ({
      ...p,
      _keep: true,
      _expanded: false,
      _editName: p.name,
      _editDescription: p.description,
      _editChapterFrom: p.chapterFrom,
      _editChapterTo: p.chapterTo,
      _editNarrativeLine: p.narrativeLine,
    }))
    setEditablePlots(initialized)
  }

  const toggleKeep = (tempId: string) => {
    setEditablePlots((prev) =>
      prev.map((p) => (p.tempId === tempId ? { ...p, _keep: !p._keep } : p))
    )
  }

  const toggleExpand = (tempId: string) => {
    setEditablePlots((prev) =>
      prev.map((p) =>
        p.tempId === tempId ? { ...p, _expanded: !p._expanded } : p
      )
    )
  }

  const updateField = (tempId: string, field: string, value: any) => {
    setEditablePlots((prev) =>
      prev.map((p) => (p.tempId === tempId ? { ...p, [field]: value } : p))
    )
  }

  const handleConfirm = async () => {
    const keptPlots = editablePlots.filter((p) => p._keep)
    if (keptPlots.length === 0) {
      onClose()
      return
    }

    setSaving(true)
    try {
      const createParams: CreatePlotParams[] = keptPlots.map((p) => ({
        name: p._editName,
        description: p._editDescription,
        chapterFrom: p._editChapterFrom,
        chapterTo: p._editChapterTo,
        storyTimeOrder: p.storyTimeOrder,
        narrativeLine: p._editNarrativeLine as any,
        viewpointEntityId: null, // S2 不做实体名→ID映射
        sameEventGroupId: p.sameEventGroup || undefined,
        techniques: p.techniques,
        foreshadowing: p.foreshadowing || undefined,
        predecessorPlotNames: p.predecessorPlotNames,
        internalGraph: p.internalGraph || undefined,
        entityIds: [], // S2 不做实体关联
        chapterNumbers: Array.from(
          { length: p._editChapterTo - p._editChapterFrom + 1 },
          (_, i) => p._editChapterFrom + i
        ),
      }))
      await onConfirm(createParams)
    } finally {
      setSaving(false)
    }
  }

  const handleClose = () => {
    setEditablePlots([])
    onClose()
  }

  const keptCount = editablePlots.filter((p) => p._keep).length

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose() }}>
      <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>情节提取结果</DialogTitle>
        </DialogHeader>

        <div className="space-y-3 mt-4">
          {editablePlots.map((plot) => (
            <div
              key={plot.tempId}
              className={cn(
                'border rounded-lg p-4 transition-all',
                plot._keep
                  ? 'border-border bg-card'
                  : 'border-muted bg-muted/30 opacity-60'
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-medium text-foreground truncate">
                      {plot.name}
                    </h4>
                    <Badge className={NARRATIVE_LINE_COLORS[plot.narrativeLine]}>
                      {NARRATIVE_LINE_LABELS[plot.narrativeLine]}
                    </Badge>
                    {plot.foreshadowing && plot.foreshadowing.length > 0 && (
                      <Badge className="bg-red-100 text-red-700">
                        {plot.foreshadowing.length} 伏笔
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {plot.description}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    第{plot.chapterFrom}-{plot.chapterTo}章
                    {plot.viewpointEntityName && ` · 视角：${plot.viewpointEntityName}`}
                    {plot.predecessorPlotNames.length > 0 &&
                      ` · 前置：${plot.predecessorPlotNames.join('、')}`}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Tooltip content={plot._keep ? '保留' : '已移除'}>
                    <Button
                      variant={plot._keep ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => toggleKeep(plot.tempId)}
                    >
                      {plot._keep ? (
                        <Eye className="h-4 w-4" />
                      ) : (
                        <EyeOff className="h-4 w-4" />
                      )}
                    </Button>
                  </Tooltip>
                  <Tooltip content={plot._expanded ? '收起编辑' : '展开编辑'}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleExpand(plot.tempId)}
                    >
                      {plot._expanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </Button>
                  </Tooltip>
                </div>
              </div>

              {plot._expanded && (
                <div className="mt-3 space-y-3 pt-3 border-t border-border">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">
                        情节名称
                      </label>
                      <Input
                        value={plot._editName}
                        onChange={(e) =>
                          updateField(plot.tempId, '_editName', e.target.value)
                        }
                        className="w-full h-8 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">
                        叙事线
                      </label>
                      <select
                        value={plot._editNarrativeLine}
                        onChange={(e) =>
                          updateField(plot.tempId, '_editNarrativeLine', e.target.value)
                        }
                        className="w-full h-8 text-sm border border-border rounded-md px-2 bg-background"
                      >
                        {Object.entries(NARRATIVE_LINE_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">
                        起始章
                      </label>
                      <Input
                        type="number"
                        min={1}
                        value={plot._editChapterFrom}
                        onChange={(e) =>
                          updateField(plot.tempId, '_editChapterFrom', Number(e.target.value))
                        }
                        className="w-full h-8 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">
                        结束章
                      </label>
                      <Input
                        type="number"
                        min={1}
                        value={plot._editChapterTo}
                        onChange={(e) =>
                          updateField(plot.tempId, '_editChapterTo', Number(e.target.value))
                        }
                        className="w-full h-8 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">
                      描述
                    </label>
                    <Textarea
                      value={plot._editDescription}
                      onChange={(e) =>
                        updateField(plot.tempId, '_editDescription', e.target.value)
                      }
                      className="w-full text-sm"
                      rows={2}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {plot.techniques.map((t) => (
                      <Badge key={t} className="text-xs bg-blue-50 text-blue-700">
                        {t}
                      </Badge>
                    ))}
                    {plot.entities.map((e) => (
                      <Badge key={e} className="text-xs bg-emerald-50 text-emerald-700">
                        {e}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* 重叠警告 */}
        {overlapResults.length > 0 && overlapResults.some((r) => r.overlapType !== 'none') && (
          <div className="mt-4 p-3 rounded-md bg-amber-50 border border-amber-200">
            <div className="flex items-center gap-2 text-amber-800 text-sm font-medium">
              <AlertTriangle className="h-4 w-4" />
              章节范围重叠警告
            </div>
            <div className="mt-1 text-xs text-amber-700 space-y-0.5">
              {overlapResults
                .filter((r) => r.overlapType !== 'none')
                .map((r, i) => (
                  <p key={i}>
                    {r.overlapType === 'full'
                      ? `完全重叠：与已有情节"${r.existingPlotName}"章节范围相同，将覆盖旧情节`
                      : `部分重叠：与"${r.existingPlotName}"存在交叉，建议调整章节范围`}
                  </p>
                ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
          <span className="text-sm text-muted-foreground">
            保留 {keptCount}/{editablePlots.length} 条情节
          </span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleClose}>
              取消
            </Button>
            <Button onClick={handleConfirm} disabled={keptCount === 0 || saving}>
              {saving ? '保存中...' : `确认保存 (${keptCount})`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
