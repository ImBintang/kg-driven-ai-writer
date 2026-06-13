import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  BookOpen,
  LoaderCircle,
  Upload,
  AlertTriangle,
  FileText,
  Download,
  ArrowUpDown,
} from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { useBookStore } from '@/stores/useBookStore'
import { useChapterStore } from '@/stores/useChapterStore'
import { toast } from 'sonner'

type ImportStep = 'select_files' | 'preview_split' | 'resolve_conflicts'

export function ChapterListPage() {
  const navigate = useNavigate()
  const currentBookId = useBookStore((s) => s.currentBookId)
  const currentBook = useBookStore((s) => s.currentBook)
  const { chapters, loading, error, loadChapters, getMaxChapterNumber } = useChapterStore()
  const [maxNum, setMaxNum] = useState(0)

  // TXT 导入状态
  const [importOpen, setImportOpen] = useState(false)
  const [importStep, setImportStep] = useState<ImportStep>('select_files')
  const [importBusy, setImportBusy] = useState(false)
  const [previewResult, setPreviewResult] = useState<ImportPreviewResult | null>(null)
  const [importItems, setImportItems] = useState<SplitResultItem[]>([])
  const [overlapAction, setOverlapAction] = useState<'overwrite' | 'skip'>('overwrite')

  // 筛选与排序
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')

  useEffect(() => {
    if (currentBookId) {
      loadChapters()
      getMaxChapterNumber().then(setMaxNum)
    }
  }, [currentBookId, loadChapters, getMaxChapterNumber])

  // 前端过滤 + 排序
  const filteredChapters = useMemo(() => {
    let result = [...chapters]
    if (statusFilter !== 'all') {
      result = result.filter((ch) => ch.status === statusFilter)
    }
    result.sort((a, b) =>
      sortOrder === 'asc'
        ? a.chapterNumber - b.chapterNumber
        : b.chapterNumber - a.chapterNumber,
    )
    return result
  }, [chapters, statusFilter, sortOrder])

  const handleNewChapter = () => {
    navigate('/writing')
  }

  const handleEditChapter = (chapterId: string) => {
    navigate(`/writing/${chapterId}`)
  }

  const handleToggleStatus = async (e: React.MouseEvent, chapter: ChapterEntry) => {
    e.stopPropagation()
    const newStatus = chapter.status === 'draft' ? 'complete' : 'draft'
    try {
      await window.electronAPI.chapter.update(currentBookId!, chapter.id, { status: newStatus })
      toast.success(`已切换为${newStatus === 'complete' ? '已完成' : '草稿'}`)
      loadChapters()
      getMaxChapterNumber().then(setMaxNum)
    } catch (err: any) {
      toast.error('状态切换失败: ' + (err.message || ''))
    }
  }

  // ─── TXT 导入逻辑 ───

  const handleSelectFiles = async () => {
    if (!currentBookId) return
    try {
      const files = await window.electronAPI.system.selectTxtFiles()
      if (!files || files.length === 0) return

      setImportBusy(true)
      const preview = await window.electronAPI.chapter.importTxtPreview(currentBookId, files)
      setPreviewResult(preview)
      setImportItems(preview.items)
      setImportStep('preview_split')
    } catch (err: any) {
      toast.error('文件读取失败: ' + (err.message || '未知错误'))
    } finally {
      setImportBusy(false)
    }
  }

  const handleModifyNumber = (index: number, newNum: number) => {
    setImportItems((prev) =>
      prev.map((it, i) => (i === index ? { ...it, chapterNumber: newNum } : it)),
    )
  }

  const handleMergeNext = (index: number) => {
    if (index >= importItems.length - 1) return
    setImportItems((prev) => {
      const next = [...prev]
      next[index] = {
        ...next[index],
        content: next[index].content + '\n\n' + next[index + 1].matchedTitle + '\n' + next[index + 1].content,
        preview: (next[index].content + next[index + 1].content).replace(/\s/g, '').slice(0, 100),
      }
      next.splice(index + 1, 1)
      // 重编号
      return next.map((it, i) => ({ ...it, order: i + 1 }))
    })
  }

  const handleSkipItem = (index: number) => {
    setImportItems((prev) => prev.filter((_, i) => i !== index).map((it, i) => ({ ...it, order: i + 1 })))
  }

  const handleConfirmPreview = () => {
    setImportStep('resolve_conflicts')
  }

  const handleConfirmImport = async () => {
    if (!currentBookId) return
    setImportBusy(true)
    try {
      const result = await window.electronAPI.chapter.importTxtConfirm(currentBookId, {
        items: importItems,
        overlapAction,
      })
      toast.success(
        `导入完成：新增 ${result.inserted} 章，跳过 ${result.skipped} 章，删除 ${result.deleted} 章` +
          (result.knowledgeInvalidated > 0
            ? `，级联失效 ${result.knowledgeInvalidated} 条知识版本`
            : ''),
      )
      setImportOpen(false)
      resetImport()
      loadChapters()
      getMaxChapterNumber().then(setMaxNum)
    } catch (err: any) {
      toast.error('导入失败: ' + (err.message || '未知错误'))
    } finally {
      setImportBusy(false)
    }
  }

  const resetImport = () => {
    setImportStep('select_files')
    setPreviewResult(null)
    setImportItems([])
    setOverlapAction('overwrite')
  }

  const handleCloseImport = () => {
    setImportOpen(false)
    resetImport()
  }

  const formatWordCount = (n: number): string => {
    if (n >= 10000) return `${(n / 10000).toFixed(1)}万`
    return n.toLocaleString('zh-CN')
  }

  const formatRelativeTime = (isoString: string): string => {
    const diff = Date.now() - new Date(isoString).getTime()
    const seconds = Math.floor(diff / 1000)
    if (seconds < 60) return '刚刚'
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `${minutes}分钟前`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}小时前`
    const days = Math.floor(hours / 24)
    if (days < 7) return `${days}天前`
    return new Date(isoString).toLocaleDateString('zh-CN')
  }

  const hasOverlap = previewResult?.conflicts.some(
    (c) => c.type === 'full_overlap' || c.type === 'partial_overlap',
  )
  const hasBlocking = previewResult?.conflicts.some(
    (c) => c.type === 'not_start_from_1' || c.type === 'gap',
  )

  // 无书状态
  if (!currentBookId || !currentBook) {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-6 max-w-md">
            <BookOpen className="h-16 w-16 text-muted-foreground mx-auto" />
            <div>
              <h2 className="text-h2 font-display text-foreground">章节管理</h2>
              <p className="mt-4 text-body text-muted-foreground">
                请先选择或创建一本书籍
              </p>
            </div>
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  // 加载中
  if (loading) {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-4">
            <LoaderCircle className="h-8 w-8 text-accent animate-spin mx-auto" />
            <p className="text-body text-muted-foreground">加载中……</p>
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  // 错误
  if (error) {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-4">
            <p className="text-body text-accent-red">{error}</p>
            <Button variant="ghost" onClick={() => loadChapters()}>重试</Button>
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  // 空数据
  if (chapters.length === 0) {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-6 max-w-md">
            <BookOpen className="h-16 w-16 text-muted-foreground mx-auto" />
            <div>
              <h2 className="text-h2 font-display text-foreground">暂无章节</h2>
              <p className="mt-4 text-body text-muted-foreground">
                创建你的第一章，或从 TXT 导入已有章节
              </p>
            </div>
            <div className="flex items-center gap-3 justify-center">
              <Button size="lg" onClick={handleNewChapter}>
                <Plus className="h-4 w-4 mr-2" />
                新建章节
              </Button>
              <Button size="lg" variant="ghost" onClick={() => setImportOpen(true)}>
                <Upload className="h-4 w-4 mr-2" />
                导入 TXT
              </Button>
            </div>
          </div>
        </div>

        {/* TXT 导入向导 */}
        {renderImportDialog()}
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      <div className="max-w-4xl mx-auto py-12 px-8">
        {/* 页头 */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-h1 font-display text-foreground">章节管理</h1>
            <p className="mt-2 text-body-sm text-muted-foreground">
              共 {chapters.length} 章 · 下一章为第 {maxNum + 1} 章
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={handleNewChapter}>
              <Plus className="h-4 w-4 mr-2" />
              新建章节
            </Button>
            <Button variant="ghost" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4 mr-2" />
              导入 TXT
            </Button>
          </div>
        </div>

        {/* 筛选栏 */}
        <div className="flex items-center gap-3 mb-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-border bg-transparent px-3 text-body-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="all">全部状态</option>
            <option value="draft">草稿</option>
            <option value="complete">已完成</option>
          </select>
          <Button variant="ghost" size="sm" onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}>
            <ArrowUpDown className="h-4 w-4 mr-1" />
            {sortOrder === 'asc' ? '升序' : '降序'}
          </Button>
        </div>

        {/* 章节列表 */}
        <div className="space-y-2">
          {filteredChapters.map((chapter) => (
            <Card
              key={chapter.id}
              hoverable
              className="cursor-pointer"
              onClick={() => handleEditChapter(chapter.id)}
            >
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-4 min-w-0">
                  {/* 章节号 */}
                  <div className="w-20 flex-shrink-0 text-right">
                    <span className="text-body font-serif text-accent tabular-nums">
                      第{chapter.chapterNumber}章
                    </span>
                  </div>

                  {/* 标题 */}
                  <div className="min-w-0 flex-1">
                    <p className="text-body font-medium text-foreground truncate">
                      {chapter.title || `第${chapter.chapterNumber}章`}
                    </p>
                    <p className="text-caption text-muted-foreground">
                      {chapter.content.slice(0, 60).replace(/\s/g, '')}
                      {(chapter.content.replace(/\s/g, '').length > 60) ? '……' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 flex-shrink-0">
                  {/* 状态 — 可点击切换 */}
                  <button
                    onClick={(e) => handleToggleStatus(e, chapter)}
                    className="cursor-pointer"
                    title="点击切换状态"
                  >
                    <Badge variant={chapter.status === 'complete' ? 'accent' : 'outline'}>
                      {chapter.status === 'complete' ? '已完成' : '草稿'}
                    </Badge>
                  </button>

                  {/* 字数 */}
                  <span className="text-caption text-muted-foreground w-16 text-right tabular-nums">
                    {formatWordCount(chapter.wordCount)}字
                  </span>

                  {/* 更新时间 */}
                  <span className="text-caption text-muted-foreground w-20 text-right">
                    {formatRelativeTime(chapter.updatedAt)}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* TXT 导入向导 */}
      {renderImportDialog()}
    </ErrorBoundary>
  )

  // ─── 导入向导 UI ───
  function renderImportDialog() {
    return (
      <Dialog open={importOpen} onOpenChange={(open) => !open && handleCloseImport()}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>导入 TXT 文件</DialogTitle>
            <DialogDescription>
              {importStep === 'select_files' && '第 1 步：选择文件'}
              {importStep === 'preview_split' && '第 2 步：拆分预览与纠偏'}
              {importStep === 'resolve_conflicts' && '第 3 步：冲突确认'}
            </DialogDescription>
          </DialogHeader>

          {/* Step 1: 选择文件 */}
          {importStep === 'select_files' && (
            <div className="flex-1 flex flex-col items-center justify-center py-12 space-y-6">
              <FileText className="h-16 w-16 text-muted-foreground" />
              <div className="text-center space-y-2">
                <p className="text-body text-foreground">选择 .txt 文件进行导入</p>
                <p className="text-caption text-muted-foreground">
                  支持 UTF-8、GBK、GB2312、Big5 等中文编码
                  <br />
                  自动按章节标题行拆分（"第X章" / "Chapter N" / 数字标题）
                  <br />
                  最多同时选择 10 个文件，支持多文件拼接
                </p>
              </div>
              <Button onClick={handleSelectFiles} disabled={importBusy}>
                {importBusy ? (
                  <>
                    <LoaderCircle className="h-4 w-4 mr-2 animate-spin" />
                    读取中……
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    选择 TXT 文件
                  </>
                )}
              </Button>
            </div>
          )}

          {/* Step 2: 拆分预览 + 纠偏 */}
          {importStep === 'preview_split' && previewResult && (
            <div className="flex-1 flex flex-col min-h-0">
              {/* 信息栏 */}
              <div className="flex items-center justify-between mb-3 text-caption text-muted-foreground">
                <span>识别到 {previewResult.totalChapters} 个章节</span>
                <span>
                  已存在 {previewResult.existingChapters.length} 章（第
                  {previewResult.existingChapters.length > 0
                    ? `${Math.min(...previewResult.existingChapters)}-${Math.max(...previewResult.existingChapters)}`
                    : '—'}
                  章）
                </span>
              </div>

              {/* 冲突提示 */}
              {hasBlocking && (
                <div className="flex items-center gap-2 p-3 rounded-md bg-red-50 text-red-700 text-body-sm mb-3">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                  <span>
                    {previewResult.conflicts.find((c) => c.type === 'not_start_from_1')?.description ||
                      previewResult.conflicts.find((c) => c.type === 'gap')?.description}
                  </span>
                </div>
              )}

              {/* 拆分列表 */}
              <div className="flex-1 overflow-y-auto space-y-2 mb-4">
                {importItems.map((item, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-3 p-3 rounded-md border ${
                      item.isOverlap ? 'bg-amber-50 border-amber-200' : 'bg-card border-border'
                    }`}
                  >
                    <div className="w-8 text-right text-caption text-muted-foreground flex-shrink-0 pt-1">
                      #{item.order}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-body-sm font-medium text-foreground">
                          第{item.chapterNumber}章
                        </span>
                        {item.isOverlap && (
                          <Badge variant="danger" className="text-xs">重叠</Badge>
                        )}
                      </div>
                      <p className="text-caption text-muted-foreground truncate">
                        {item.matchedTitle}
                      </p>
                      <p className="text-caption text-muted-foreground mt-1 opacity-70">
                        {item.preview}……
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs"
                        onClick={() => {
                          const newNum = prompt('输入新的章节号:', String(item.chapterNumber))
                          if (newNum && !isNaN(Number(newNum))) {
                            handleModifyNumber(idx, Number(newNum))
                          }
                        }}
                      >
                        改号
                      </Button>
                      {idx < importItems.length - 1 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs"
                          onClick={() => handleMergeNext(idx)}
                        >
                          合并
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs text-red-500"
                        onClick={() => handleSkipItem(idx)}
                      >
                        跳过
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* 底部操作 */}
              <div className="flex items-center justify-between pt-3 border-t border-border">
                <Button variant="ghost" onClick={handleCloseImport}>
                  取消
                </Button>
                <Button onClick={handleConfirmPreview} disabled={hasBlocking || importItems.length === 0}>
                  下一步：冲突确认
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: 冲突确认 */}
          {importStep === 'resolve_conflicts' && previewResult && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="space-y-4 mb-4">
                <div className="text-body-sm text-foreground">
                  将导入 <span className="font-medium">{importItems.length}</span> 个章节
                  {previewResult.existingChapters.length > 0 && (
                    <>
                      ，当前已有 <span className="font-medium">{previewResult.existingChapters.length}</span> 个章节
                    </>
                  )}
                </div>

                {previewResult.conflicts.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-body-sm font-medium text-foreground">检测到冲突：</p>
                    {previewResult.conflicts.map((conflict, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 p-3 rounded-md bg-amber-50 border border-amber-200 text-body-sm"
                      >
                        <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="text-foreground font-medium">
                            {conflict.type === 'full_overlap'
                              ? '完全重叠'
                              : conflict.type === 'partial_overlap'
                                ? '部分重叠'
                                : conflict.type === 'gap'
                                  ? '不连续'
                                  : '不从第1章开始'}
                          </p>
                          <p className="text-muted-foreground mt-0.5">{conflict.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {hasOverlap && (
                  <div className="space-y-2">
                    <p className="text-body-sm font-medium text-foreground">重叠处理方式：</p>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 text-body-sm cursor-pointer">
                        <input
                          type="radio"
                          name="overlap-action"
                          checked={overlapAction === 'overwrite'}
                          onChange={() => setOverlapAction('overwrite')}
                          className="accent-accent"
                        />
                        覆盖旧版本（级联清理知识版本）
                      </label>
                      <label className="flex items-center gap-2 text-body-sm cursor-pointer">
                        <input
                          type="radio"
                          name="overlap-action"
                          checked={overlapAction === 'skip'}
                          onChange={() => setOverlapAction('skip')}
                          className="accent-accent"
                        />
                        跳过重叠章节
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* 底部操作 */}
              <div className="flex items-center justify-between pt-3 border-t border-border mt-auto">
                <Button variant="ghost" onClick={() => setImportStep('preview_split')}>
                  返回修改
                </Button>
                <Button onClick={handleConfirmImport} disabled={importBusy}>
                  {importBusy ? (
                    <>
                      <LoaderCircle className="h-4 w-4 mr-2 animate-spin" />
                      导入中……
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4 mr-2" />
                      确认导入
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    )
  }
}
