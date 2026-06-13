import { useState } from 'react'
import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface ConflictResolutionPanelProps {
  open: boolean
  conflicts: Conflict[]
  busy: boolean
  onResolve: (resolutions: ConflictResolution[]) => void
  onSkipAll: () => void
}

const CONFIDENCE_CONFIG = {
  high: { label: '高置信度', class: 'bg-red-100 text-red-800' },
  medium: { label: '中置信度', class: 'bg-amber-100 text-amber-800' },
  low: { label: '低置信度', class: 'bg-muted text-muted-foreground' },
}

export function ConflictResolutionPanel({
  open,
  conflicts,
  busy,
  onResolve,
  onSkipAll,
}: ConflictResolutionPanelProps) {
  const [resolutions, setResolutions] = useState<Record<string, ConflictResolution>>({})
  const [manualValues, setManualValues] = useState<Record<string, string>>({})

  const getResolution = (conflict: Conflict): ConflictResolution => {
    return (
      resolutions[conflict.id] || {
        conflictId: conflict.id,
        action: 'ask_author' as const, // 默认标记为待确认
      }
    )
  }

  const setAction = (conflictId: string, action: 'keep_old' | 'update_new' | 'manual_edit') => {
    setResolutions((prev) => ({
      ...prev,
      [conflictId]: {
        conflictId,
        action,
        manualValue: action === 'manual_edit' ? manualValues[conflictId] : undefined,
      },
    }))
  }

  const handleResolve = () => {
    const items: ConflictResolution[] = conflicts.map((c) => {
      const existing = resolutions[c.id]
      if (existing && existing.action !== 'ask_author') {
        return existing
      }
      // 未明确选择的默认保留旧版
      return { conflictId: c.id, action: 'keep_old' }
    })
    onResolve(items)
  }

  const allResolved = conflicts.every((c) => {
    const r = resolutions[c.id]
    return r && r.action !== 'ask_author'
  })

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            <span>冲突裁决</span>
            <Badge variant="danger">{conflicts.length} 个冲突</Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-4">
          {conflicts.map((conflict) => {
            const resolution = getResolution(conflict)
            const confidenceCfg = CONFIDENCE_CONFIG[conflict.confidence] || CONFIDENCE_CONFIG.low

            return (
              <Card key={conflict.id} decorated className="p-4 space-y-3">
                {/* 头部 */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    {conflict.conflictType === 'contradiction' ? (
                      <AlertTriangle className="h-4 w-4 text-red-500" />
                    ) : (
                      <HelpCircle className="h-4 w-4 text-amber-500" />
                    )}
                    <span className="text-body font-medium text-foreground">
                      {conflict.conflictType === 'contradiction' ? '属性矛盾' : '属性进展'}
                    </span>
                    <span className={cn('text-caption px-2 py-0.5 rounded', confidenceCfg.class)}>
                      {confidenceCfg.label}
                    </span>
                    {conflict.modelUsed === 'pro' && (
                      <Badge variant="default">Pro 复核</Badge>
                    )}
                  </div>
                </div>

                {/* 实体信息 */}
                <div className="text-body-sm text-muted-foreground space-y-1">
                  <p>
                    实体：<span className="text-foreground font-medium">{conflict.entityName}</span>
                    &nbsp;&nbsp;属性：<span className="text-foreground">{conflict.attributeName}</span>
                  </p>
                  <div className="grid grid-cols-2 gap-4 mt-2">
                    <div className="bg-muted rounded-md p-3">
                      <div className="text-caption text-muted-foreground mb-1">
                        旧值（第{conflict.oldChapterNumber}章）
                      </div>
                      <div className="text-body-sm text-foreground font-medium">
                        {conflict.oldValue}
                      </div>
                    </div>
                    <div className="bg-muted rounded-md p-3">
                      <div className="text-caption text-muted-foreground mb-1">
                        新值（第{conflict.newChapterNumber}章）
                      </div>
                      <div className="text-body-sm text-foreground font-medium">
                        {conflict.newValue}
                      </div>
                    </div>
                  </div>
                  <p className="text-caption mt-2 italic">分析：{conflict.reason}</p>
                </div>

                {/* 操作按钮 */}
                <div className="flex items-center gap-2 pt-2">
                  <button
                    onClick={() => setAction(conflict.id, 'keep_old')}
                    className={cn(
                      'text-caption px-3 py-1.5 rounded-md border transition-colors',
                      resolution.action === 'keep_old'
                        ? 'bg-muted border-foreground text-foreground font-medium'
                        : 'bg-background border-border text-muted-foreground hover:bg-muted',
                    )}
                  >
                    保留旧版
                  </button>
                  <button
                    onClick={() => setAction(conflict.id, 'update_new')}
                    className={cn(
                      'text-caption px-3 py-1.5 rounded-md border transition-colors',
                      resolution.action === 'update_new'
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-700 font-medium'
                        : 'bg-background border-border text-muted-foreground hover:bg-muted',
                    )}
                  >
                    更新为新版
                  </button>
                  <button
                    onClick={() => setAction(conflict.id, 'manual_edit')}
                    className={cn(
                      'text-caption px-3 py-1.5 rounded-md border transition-colors',
                      resolution.action === 'manual_edit'
                        ? 'bg-amber-50 border-amber-400 text-amber-700 font-medium'
                        : 'bg-background border-border text-muted-foreground hover:bg-muted',
                    )}
                  >
                    手动修改
                  </button>
                </div>

                {/* 手动修改输入 */}
                {resolution.action === 'manual_edit' && (
                  <div className="pt-2">
                    <Input
                      placeholder="输入自定义值..."
                      value={manualValues[conflict.id] || ''}
                      onChange={(e) => {
                        const v = e.target.value
                        setManualValues((prev) => ({ ...prev, [conflict.id]: v }))
                        setResolutions((prev) => ({
                          ...prev,
                          [conflict.id]: {
                            conflictId: conflict.id,
                            action: 'manual_edit',
                            manualValue: v,
                          },
                        }))
                      }}
                      className="h-8 text-body-sm"
                    />
                  </div>
                )}
              </Card>
            )
          })}

          {conflicts.length === 0 && !busy && (
            <div className="text-center py-12 space-y-3">
              <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto" />
              <p className="text-body text-muted-foreground">暂无冲突</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-border flex-shrink-0">
          <div className="text-caption text-muted-foreground">
            {allResolved
              ? '全部冲突已裁决'
              : `${conflicts.filter(c => {
                  const r = resolutions[c.id]
                  return r && r.action !== 'ask_author'
                }).length}/${conflicts.length} 已裁决`}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onSkipAll}>全部跳过</Button>
            <Button onClick={handleResolve} disabled={busy}>
              {busy ? '处理中...' : '确认裁决'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
