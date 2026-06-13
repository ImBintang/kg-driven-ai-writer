import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { ENTITY_TYPE_CSS_COLORS } from '@/lib/g6-theme'

interface ExtractResultPanelProps {
  open: boolean
  entities: ExtractedEntity[]
  busy: boolean
  onConfirm: (items: ExtractionConfirmItem[]) => void
  onCancel: () => void
}

const ENTITY_TYPE_CSS_COLORS: Record<string, string> = {
  '角色': 'bg-amber-100 text-amber-800',
  '地点': 'bg-emerald-100 text-emerald-800',
  '功法': 'bg-red-100 text-red-800',
  '法宝': 'bg-purple-100 text-purple-800',
  '丹药': 'bg-cyan-100 text-cyan-800',
  '符箓': 'bg-yellow-100 text-yellow-800',
  '阵法': 'bg-blue-100 text-blue-800',
}

function useActions(entities: ExtractedEntity[]) {
  const [actions, setActions] = useState<Record<string, 'create_new' | 'create_version' | 'skip'>>({})

  // Initialize defaults when entities change
  if (entities.length > 0) {
    const missing = entities.some((e) => !(e.tempId in actions))
    if (missing || Object.keys(actions).length === 0) {
      const defaults: Record<string, 'create_new' | 'create_version' | 'skip'> = {}
      for (const e of entities) {
        defaults[e.tempId] = actions[e.tempId] || 'create_new'
      }
      setTimeout(() => setActions(defaults), 0)
    }
  }

  return { actions, setActions }
}

export function ExtractResultPanel({ open, entities, busy, onConfirm, onCancel }: ExtractResultPanelProps) {
  const { actions, setActions } = useActions(entities)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [edits, setEdits] = useState<Record<string, Partial<ExtractedEntity>>>({})

  const toggleAction = (tempId: string) => {
    setActions((prev) => {
      const current = prev[tempId] || 'create_new'
      const cycle: Record<string, 'create_new' | 'create_version' | 'skip'> = {
        'create_new': 'create_version',
        'create_version': 'skip',
        'skip': 'create_new',
      }
      return { ...prev, [tempId]: cycle[current] }
    })
  }

  const handleEdit = (tempId: string, field: string, value: string) => {
    setEdits((prev) => ({
      ...prev,
      [tempId]: { ...(prev[tempId] || {}), [field]: value },
    }))
  }

  const handleConfirm = () => {
    const items: ExtractionConfirmItem[] = entities.map((e) => ({
      entity: { ...e, ...(edits[e.tempId] || {}) },
      action: actions[e.tempId] || 'create_new',
      edits: edits[e.tempId],
    }))
    onConfirm(items)
  }

  const actionLabel = (a: 'create_new' | 'create_version' | 'skip') => {
    if (a === 'create_new') return '新建'
    if (a === 'create_version') return '新版本'
    return '跳过'
  }

  const actionButtonClass = (a: 'create_new' | 'create_version' | 'skip') => {
    if (a === 'create_new') return 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
    if (a === 'create_version') return 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
    return 'bg-muted border-border text-muted-foreground hover:bg-muted/70'
  }

  return (
    <Dialog open={open} onOpenChange={() => onCancel()}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>提取结果</span>
            <Badge variant="accent">{entities.length} 个实体</Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-3 py-4">
          {entities.map((entity) => {
            const isExpanded = expandedId === entity.tempId
            const action = actions[entity.tempId] || 'create_new'
            const edit = edits[entity.tempId] || {}

            return (
              <Card
                key={entity.tempId}
                className={cn('p-4 transition-all', action === 'skip' && 'opacity-60')}
              >
                <div className="flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-body font-medium text-foreground">
                        {edit.name || entity.name}
                      </span>
                      {entity.type && (
                        <span className={cn(
                          'text-caption px-2 py-0.5 rounded-full font-medium',
                          ENTITY_TYPE_CSS_COLORS[entity.type] || 'bg-muted text-muted-foreground',
                        )}>
                          {entity.type}
                        </span>
                      )}
                      <span className="text-caption text-muted-foreground">
                        {entity.sourceSpan}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-2">
                      {Object.entries(entity.attributes).slice(0, 4).map(([k, v]) => (
                        <span key={k} className="text-caption text-muted-foreground bg-muted px-2 py-0.5 rounded">
                          {k}: {v}
                        </span>
                      ))}
                      {Object.keys(entity.attributes).length > 4 && (
                        <span className="text-caption text-muted-foreground">
                          +{Object.keys(entity.attributes).length - 4} 项
                        </span>
                      )}
                    </div>

                    {entity.relationships.length > 0 && (
                      <div className="text-caption text-muted-foreground">
                        关系：{entity.relationships.map(r => `${r.targetEntity}(${r.relation})`).join('、')}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => toggleAction(entity.tempId)}
                    className={cn(
                      'shrink-0 text-caption px-3 py-1.5 rounded-md border transition-colors',
                      actionButtonClass(action),
                    )}
                  >
                    {actionLabel(action)}
                  </button>

                  <button
                    onClick={() => setExpandedId(isExpanded ? null : entity.tempId)}
                    className="shrink-0 p-1 text-muted-foreground hover:text-foreground"
                  >
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-border space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-caption font-medium text-muted-foreground mb-1 block">名称</label>
                        <Input
                          value={edit.name ?? entity.name}
                          onChange={(e) => handleEdit(entity.tempId, 'name', e.target.value)}
                          className="h-8 text-body-sm"
                        />
                      </div>
                      <div>
                        <label className="text-caption font-medium text-muted-foreground mb-1 block">类型</label>
                        <Input
                          value={edit.type ?? entity.type}
                          onChange={(e) => handleEdit(entity.tempId, 'type', e.target.value)}
                          className="h-8 text-body-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-caption font-medium text-muted-foreground mb-1 block">
                        属性（JSON 格式，可编辑）
                      </label>
                      <Textarea
                        value={
                          edit.attributes
                            ? JSON.stringify(edit.attributes, null, 2)
                            : JSON.stringify(entity.attributes, null, 2)
                        }
                        onChange={(e) => {
                          try {
                            const parsed = JSON.parse(e.target.value)
                            handleEdit(entity.tempId, 'attributes', parsed as any)
                          } catch (_unused) {
                            // ignore incomplete JSON during editing
                          }
                        }}
                        className="min-h-[100px] text-body-sm font-mono"
                      />
                    </div>
                  </div>
                )}
              </Card>
            )
          })}

          {entities.length === 0 && !busy && (
            <div className="text-center py-12 text-muted-foreground">无提取结果</div>
          )}
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-border flex-shrink-0">
          <div className="text-caption text-muted-foreground">
            {Object.values(actions).filter(a => a !== 'skip').length} 个保留，
            {Object.values(actions).filter(a => a === 'skip').length} 个跳过
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onCancel}>取消</Button>
            <Button onClick={handleConfirm} disabled={busy}>
              {busy ? '处理中...' : '确认提取'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
