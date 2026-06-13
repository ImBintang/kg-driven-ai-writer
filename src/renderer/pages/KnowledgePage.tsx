import { useState, useEffect, useCallback } from 'react'
import { Library, Sparkles, Trash2, AlertTriangle, LoaderCircle, Clock, Trash, Plus, X } from 'lucide-react'
import { v4 as uuidv4 } from 'uuid'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Select } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Tooltip } from '@/components/ui/tooltip'
import { useBookStore } from '@/stores/useBookStore'
import { useKnowledgeStore } from '@/stores/useKnowledgeStore'
import { ExtractResultPanel } from '@/components/ExtractResultPanel'
import { ConflictResolutionPanel } from '@/components/ConflictResolutionPanel'
import { mockChapterText } from '../../main/agents/mock-data'
import { cn } from '@/lib/utils'
import { ENTITY_TYPE_CSS_COLORS } from '@/lib/g6-theme'
import { toast } from 'sonner'

// ─── 别名管理内联组件 ───

interface AliasManagerProps {
  bookId: string
  primaryEntityId: string
}

function AliasManager({ bookId, primaryEntityId }: AliasManagerProps) {
  const [aliases, setAliases] = useState<Array<{ id: string; aliasName: string; primaryEntityId: string }>>([])
  const [newAlias, setNewAlias] = useState('')
  const [adding, setAdding] = useState(false)

  const loadAliases = useCallback(async () => {
    try {
      const list = await window.electronAPI.knowledge.listAliases(bookId, primaryEntityId)
      setAliases(list)
    } catch { /* ignore */ }
  }, [bookId, primaryEntityId])

  useEffect(() => {
    loadAliases()
  }, [loadAliases])

  const handleAdd = async () => {
    const trimmed = newAlias.trim()
    if (!trimmed) return
    try {
      await window.electronAPI.knowledge.addAlias(bookId, trimmed, primaryEntityId)
      setNewAlias('')
      setAdding(false)
      loadAliases()
    } catch (err: any) {
      toast.error('添加别名失败: ' + (err.message || ''))
    }
  }

  const handleRemove = async (aliasName: string) => {
    try {
      await window.electronAPI.knowledge.removeAlias(bookId, aliasName)
      loadAliases()
    } catch (err: any) {
      toast.error('删除别名失败: ' + (err.message || ''))
    }
  }

  return (
    <div className="space-y-1">
      {aliases.map((a) => (
        <div key={a.id} className="flex items-center gap-1 text-body-sm">
          <span className="flex-1 text-muted-foreground">{a.aliasName}</span>
          <button
            onClick={() => handleRemove(a.aliasName)}
            className="p-0.5 text-muted-foreground hover:text-red-500"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
      {adding ? (
        <div className="flex items-center gap-1">
          <input
            autoFocus
            value={newAlias}
            onChange={(e) => setNewAlias(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAdd()
              if (e.key === 'Escape') setAdding(false)
            }}
            placeholder="别名名称"
            className="flex-1 text-body-sm bg-card border border-border rounded px-2 py-1"
          />
          <button onClick={handleAdd} className="p-1 text-accent hover:text-accent-2">
            <Plus className="h-3 w-3" />
          </button>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex items-center gap-1 text-caption text-muted-foreground hover:text-accent"
        >
          <Plus className="h-3 w-3" />
          添加别名
        </button>
      )}
    </div>
  )
}

const ENTITY_TYPES = ['全部', '角色', '地点', '功法', '法宝', '丹药', '符箓', '阵法']

export function KnowledgePage() {
  const currentBookId = useBookStore((s) => s.currentBookId)
  const currentBook = useBookStore((s) => s.currentBook)

  const {
    entities,
    loading,
    error,
    filterType,
    sortBy,
    extractionResult,
    extractionBusy,
    conflicts,
    conflictResolving,
    showExpired,
    expiredEntities,
    loadEntities,
    setFilterType,
    setSortBy,
    startExtraction,
    confirmExtraction,
    cancelExtraction,
    startConflictDetection,
    resolveConflicts,
    skipAllConflicts,
    updateEntity,
    deleteEntity,
    toggleShowExpired,
    loadExpiredEntities,
    purgeSingleExpired,
    purgeExpiredBefore,
  } = useKnowledgeStore()

  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedEntity, setSelectedEntity] = useState<KnowledgeEntry | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [purgeConfirmOpen, setPurgeConfirmOpen] = useState(false)
  const [purgeTargetId, setPurgeTargetId] = useState<string | null>(null)
  const [batchPurgeOpen, setBatchPurgeOpen] = useState(false)
  const [batchPurgeChapter, setBatchPurgeChapter] = useState('')
  const [batchPurgeBusy, setBatchPurgeBusy] = useState(false)

  const hasBook = currentBookId !== null && currentBook !== null

  const handleLoad = async () => {
    if (!currentBookId) return
    if (showExpired) {
      await loadExpiredEntities(currentBookId)
    } else {
      await loadEntities(currentBookId)
    }
  }

  const handleToggleView = async () => {
    if (!currentBookId) return
    toggleShowExpired()
    if (!showExpired) {
      // 切换到已失效视图
      await loadExpiredEntities(currentBookId)
    } else {
      // 切换回有效实体视图
      await loadEntities(currentBookId)
    }
  }

  const handleDemoExtract = async () => {
    if (!currentBookId) return
    await startExtraction(currentBookId, [mockChapterText()])
  }

  const handleConfirmExtraction = async (items: ExtractionConfirmItem[]) => {
    if (!currentBookId) return

    const batchId = uuidv4()
    try {
      const confirmedEntities = items
        .filter((item) => item.action !== 'skip')
        .map((item) => ({
          tempId: item.entity.tempId,
          name: item.edits?.name || item.entity.name,
          type: item.edits?.type || item.entity.type,
          attributes: item.edits?.attributes || item.entity.attributes,
          sourceSpan: item.entity.sourceSpan,
          relationships: item.entity.relationships,
        }))

      const existingCount = entities.length
      const chapterNumber = existingCount > 0
        ? Math.max(...entities.map(e => e.validFromChapter)) + 1
        : 6

      await confirmExtraction(currentBookId, {
        items,
        chapterNumber,
        batchId,
      })

      if (confirmedEntities.length > 0) {
        const extractedForConflict = confirmedEntities.map(e => ({
          tempId: e.tempId,
          name: e.name,
          type: e.type,
          attributes: e.attributes,
          sourceSpan: e.sourceSpan,
        }))
        await startConflictDetection(currentBookId, extractedForConflict, chapterNumber)
      }

      await loadEntities(currentBookId)
    } catch {
      // 错误已在 store 中设置
    }
  }

  const handleResolveConflicts = async (resolutions: ConflictResolution[]) => {
    if (!currentBookId) return
    await resolveConflicts(currentBookId, resolutions)
  }

  const handleDelete = async () => {
    if (!currentBookId || !deleteTargetId) return
    await deleteEntity(currentBookId, deleteTargetId)
    setDeleteConfirmOpen(false)
    setDeleteTargetId(null)
  }

  const handlePurgeSingle = async () => {
    if (!currentBookId || !purgeTargetId) return
    await purgeSingleExpired(currentBookId, purgeTargetId)
    setPurgeConfirmOpen(false)
    setPurgeTargetId(null)
    toast.success('已永久删除该失效实体')
  }

  const handleBatchPurge = async () => {
    if (!currentBookId || !batchPurgeChapter) return
    const chapNum = parseInt(batchPurgeChapter, 10)
    if (isNaN(chapNum) || chapNum <= 0) {
      toast.error('请输入有效的章节号')
      return
    }

    setBatchPurgeBusy(true)
    try {
      const count = await purgeExpiredBefore(currentBookId, chapNum)
      setBatchPurgeOpen(false)
      setBatchPurgeChapter('')
      toast.success(`已清理 ${count} 条失效知识记录`)
    } catch (err: any) {
      toast.error('批量清理失败: ' + (err.message || '未知错误'))
    } finally {
      setBatchPurgeBusy(false)
    }
  }

  const handleFilterChange = (value: string) => {
    setFilterType(value === '全部' ? null : value)
    if (currentBookId) {
      setTimeout(() => handleLoad(), 0)
    }
  }

  const displayList = showExpired ? expiredEntities : entities

  // 无书状态
  if (!hasBook) {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-4 max-w-md">
            <Library className="h-16 w-16 text-muted-foreground mx-auto" />
            <h2 className="text-h2 font-display text-foreground">知识库</h2>
            <p className="text-body text-muted-foreground">
              请先在首页创建或选择一本书籍，然后在此管理该书籍的实体知识。
            </p>
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      <div className="p-8 space-y-6 h-full flex flex-col">
        {/* 顶部工具栏 */}
        <div className="flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-h2 font-display text-foreground">知识库</h2>
            <p className="text-caption text-muted-foreground mt-1">
              {currentBook?.title || ''}
              {showExpired
                ? ` · ${expiredEntities.length} 条失效记录`
                : ` · ${entities.length} 个实体`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* 切换有效/失效视图 */}
            <div className="flex items-center rounded-md border border-border overflow-hidden">
              <button
                onClick={() => {
                  if (showExpired) handleToggleView()
                }}
                className={cn(
                  'px-3 py-1.5 text-body-sm transition-colors',
                  !showExpired
                    ? 'bg-accent text-white'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                有效实体
              </button>
              <button
                onClick={() => {
                  if (!showExpired) handleToggleView()
                }}
                className={cn(
                  'px-3 py-1.5 text-body-sm transition-colors',
                  showExpired
                    ? 'bg-accent text-white'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                <Clock className="h-3.5 w-3.5 inline mr-1" />
                已失效
              </button>
            </div>

            {!showExpired && (
              <>
                <Select
                  value={filterType || '全部'}
                  onValueChange={handleFilterChange}
                >
                  {ENTITY_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </Select>

                <Select
                  value={sortBy}
                  onValueChange={(v) => setSortBy(v as 'name' | 'chapter' | 'updated')}
                >
                  <option value="updated">最近更新</option>
                  <option value="name">名称排序</option>
                  <option value="chapter">章节排序</option>
                </Select>
              </>
            )}

            {showExpired && expiredEntities.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="text-red-500 hover:text-red-600"
                onClick={() => setBatchPurgeOpen(true)}
              >
                <Trash className="h-4 w-4 mr-1" />
                批量清理
              </Button>
            )}

            <Button
              onClick={handleLoad}
              variant="ghost"
              size="sm"
              disabled={loading}
            >
              {loading ? '加载中...' : '刷新'}
            </Button>

            {!showExpired && (
              <Button
                onClick={handleDemoExtract}
                className="gap-2"
                disabled={extractionBusy}
              >
                <Sparkles className="h-4 w-4" />
                {extractionBusy ? '提取中...' : 'Demo 提取'}
              </Button>
            )}
          </div>
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-red-50 text-red-700 text-body-sm flex-shrink-0">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </div>
        )}

        {/* 实体列表 */}
        <div className="flex-1 overflow-y-auto space-y-2">
          {loading && displayList.length === 0 && (
            <div className="flex items-center justify-center py-20 text-muted-foreground">
              <LoaderCircle className="h-6 w-6 animate-spin mr-2" />
              加载中...
            </div>
          )}

          {!loading && displayList.length === 0 && !showExpired && (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground space-y-3">
              <Library className="h-12 w-12" />
              <p className="text-body">暂无实体数据</p>
              <p className="text-caption">点击"Demo 提取"按钮从示例文本中提取实体</p>
            </div>
          )}

          {!loading && displayList.length === 0 && showExpired && (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground space-y-3">
              <Clock className="h-12 w-12" />
              <p className="text-body">没有已失效实体</p>
              <p className="text-caption">修订旧章或覆盖导入后，被标记失效的实体将在此显示</p>
            </div>
          )}

          {displayList.map((entity) => {
            const isExpired = showExpired
            const hasConflict = !isExpired && entity.conflictStatus === 'pending'
            const attrCount = Object.keys(entity.attributes).length
            const relCount = entity.relations?.length || 0

            return (
              <Card
                key={entity.id}
                hoverable={!isExpired}
                className={cn(
                  'flex items-center gap-4 py-3 px-5',
                  hasConflict && 'border-l-[3px] border-l-red-400',
                  isExpired && 'opacity-60',
                )}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'text-body font-medium',
                        isExpired
                          ? 'text-muted-foreground line-through'
                          : 'text-foreground',
                      )}
                    >
                      {entity.entityName}
                    </span>
                    {entity.entityType && (
                      <span
                        className={cn(
                          'text-caption px-2 py-0.5 rounded-full font-medium',
                          ENTITY_TYPE_CSS_COLORS[entity.entityType] || 'bg-muted text-muted-foreground',
                        )}
                      >
                        {entity.entityType}
                      </span>
                    )}
                    {hasConflict && (
                      <Badge variant="danger" className="text-xs">
                        <AlertTriangle className="h-3 w-3 mr-1" />
                        待裁决
                      </Badge>
                    )}
                    {isExpired && (
                      <Badge variant="outline" className="text-xs text-muted-foreground">
                        <Clock className="h-3 w-3 mr-1" />
                        已失效
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-caption text-muted-foreground">
                    <span>
                      第{entity.validFromChapter}
                      {entity.validToChapter
                        ? `-${entity.validToChapter}章`
                        : entity.validFromChapter + '章起'}
                    </span>
                    {isExpired && (
                      <span className="text-red-500">失效于第{entity.validToChapter}章</span>
                    )}
                    {!isExpired && (
                      <>
                        <span>{attrCount} 个属性</span>
                        {relCount > 0 && <span>{relCount} 个关系</span>}
                      </>
                    )}
                  </div>
                  {/* 属性预览 (仅有效实体) */}
                  {!isExpired && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {Object.entries(entity.attributes).slice(0, 3).map(([k, v]) => (
                        <span key={k} className="text-caption text-muted-foreground bg-muted px-2 py-0.5 rounded">
                          {k}: {v}
                        </span>
                      ))}
                      {attrCount > 3 && (
                        <span className="text-caption text-muted-foreground">
                          +{attrCount - 3}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isExpired ? (
                    <Tooltip content="永久删除">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-400 hover:text-red-600"
                        onClick={() => {
                          setPurgeTargetId(entity.id)
                          setPurgeConfirmOpen(true)
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </Tooltip>
                  ) : (
                    <>
                      <Tooltip content="查看详情">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedEntity(entity)
                            setDetailOpen(true)
                          }}
                        >
                          详情
                        </Button>
                      </Tooltip>
                      <Tooltip content="删除实体">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:text-red-500"
                          onClick={() => {
                            setDeleteTargetId(entity.id)
                            setDeleteConfirmOpen(true)
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </Tooltip>
                    </>
                  )}
                </div>
              </Card>
            )
          })}
        </div>

        {/* 实体详情弹窗 */}
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {selectedEntity?.entityName}
                {selectedEntity?.entityType && (
                  <span
                    className={cn(
                      'text-caption px-2 py-0.5 rounded-full font-medium',
                      ENTITY_TYPE_COLORS[selectedEntity.entityType] || 'bg-muted text-muted-foreground',
                    )}
                  >
                    {selectedEntity.entityType}
                  </span>
                )}
              </DialogTitle>
            </DialogHeader>

            {selectedEntity && (
              <div className="flex-1 overflow-y-auto space-y-4 py-4">
                <div>
                  <h4 className="text-body-sm font-medium text-foreground mb-2">属性</h4>
                  <div className="space-y-2">
                    {Object.entries(selectedEntity.attributes).map(([k, v]) => (
                      <div key={k} className="flex items-center gap-2 text-body-sm">
                        <span className="text-muted-foreground min-w-[80px]">{k}</span>
                        <span className="text-foreground">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 别名管理区域 */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-body-sm font-medium text-foreground">别名</h4>
                    <AliasManager
                      bookId={currentBookId!}
                      primaryEntityId={selectedEntity.id}
                    />
                  </div>
                </div>

                {selectedEntity.relations && selectedEntity.relations.length > 0 && (
                  <div>
                    <h4 className="text-body-sm font-medium text-foreground mb-2">关系</h4>
                    <div className="space-y-1">
                      {selectedEntity.relations.map((r, i) => (
                        <div key={i} className="text-body-sm text-muted-foreground">
                          → {r.targetEntity}（{r.relation}，自第{r.sinceChapter}章）
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="text-caption text-muted-foreground">
                  章节：第{selectedEntity.validFromChapter}章
                  {selectedEntity.validToChapter && ' - 第' + selectedEntity.validToChapter + '章'}
                  &nbsp;&nbsp;来源：{selectedEntity.sourceSpan || '手动'}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-4 border-t border-border">
              <Button variant="ghost" onClick={() => setDetailOpen(false)}>关闭</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* 删除确认弹窗 */}
        <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>确认删除</DialogTitle>
            </DialogHeader>
            <p className="text-body-sm text-muted-foreground">
              此操作将软删除该实体（标记为已删除），可在此书籍的任何章节中通过级联清理最终移除。确认继续？
            </p>
            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button variant="ghost" onClick={() => setDeleteConfirmOpen(false)}>取消</Button>
              <Button variant="danger" onClick={handleDelete}>确认删除</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* 永久删除确认弹窗（失效实体） */}
        <Dialog open={purgeConfirmOpen} onOpenChange={setPurgeConfirmOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>永久删除</DialogTitle>
              <DialogDescription>
                此操作不可撤销，将物理删除该知识记录及其所有版本数据。
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button variant="ghost" onClick={() => setPurgeConfirmOpen(false)}>取消</Button>
              <Button variant="danger" onClick={handlePurgeSingle}>永久删除</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* 批量清理弹窗 */}
        <Dialog open={batchPurgeOpen} onOpenChange={setBatchPurgeOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>批量清理失效实体</DialogTitle>
              <DialogDescription>
                将删除所有在指定章节之前失效的知识记录。此操作不可撤销。
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-4">
              <label className="text-body-sm text-foreground">
                删除第 N 章之前的所有失效版本：
              </label>
              <input
                type="number"
                min={1}
                value={batchPurgeChapter}
                onChange={(e) => setBatchPurgeChapter(e.target.value)}
                placeholder="输入章节号"
                className="w-full px-3 py-2 rounded-md border border-border bg-card text-foreground text-body-sm focus:outline-none focus:ring-2 focus:ring-accent"
              />
              {batchPurgeChapter && !isNaN(parseInt(batchPurgeChapter)) && (
                <p className="text-caption text-muted-foreground">
                  将删除 {expiredEntities.filter(e => e.validToChapter !== null && e.validToChapter <= parseInt(batchPurgeChapter)).length} 条失效记录
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button variant="ghost" onClick={() => setBatchPurgeOpen(false)}>取消</Button>
              <Button variant="danger" onClick={handleBatchPurge} disabled={batchPurgeBusy || !batchPurgeChapter}>
                {batchPurgeBusy ? '清理中...' : '确认清理'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* 提取结果面板 */}
        <ExtractResultPanel
          open={extractionResult !== null}
          entities={extractionResult || []}
          busy={extractionBusy}
          onConfirm={handleConfirmExtraction}
          onCancel={cancelExtraction}
        />

        {/* 冲突裁决面板 */}
        <ConflictResolutionPanel
          open={conflicts.length > 0}
          conflicts={conflicts}
          busy={conflictResolving}
          onResolve={handleResolveConflicts}
          onSkipAll={skipAllConflicts}
        />
      </div>
    </ErrorBoundary>
  )
}
