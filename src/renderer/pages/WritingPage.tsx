import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import {
  PenLine,
  BookOpen,
  LoaderCircle,
  Circle,
  AlertCircle,
} from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useBookStore } from '@/stores/useBookStore'
import { useAutoSave } from '@/hooks/useAutoSave'
import { GrepSidebar } from '@/components/GrepSidebar'
import { cn } from '@/lib/utils'

interface WritingLocationState {
  prefillContent?: string
  sourceOutlineId?: string
}

export function WritingPage() {
  const { chapterId } = useParams<{ chapterId?: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const locationState = location.state as WritingLocationState | null

  const currentBookId = useBookStore((s) => s.currentBookId)
  const currentBook = useBookStore((s) => s.currentBook)

  // 写作状态
  const mode = chapterId ? 'revise' : 'new'
  const chapterIdRef = useRef<string | null>(chapterId || null)
  const [chapterNumber, setChapterNumber] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [loadedContent, setLoadedContent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [cascadeCount, setCascadeCount] = useState<number | null>(null)
  const [grepCollapsed, setGrepCollapsed] = useState(true)
  const contentRef = useRef(content)

  // 保持 contentRef 最新
  contentRef.current = content

  // 字数
  const wordCount = content.replace(/\s/g, '').length

  // 新建模式：获取下一个章节号
  useEffect(() => {
    if (mode !== 'new' || !currentBookId) return
    window.electronAPI.chapter
      .getMaxNumber(currentBookId)
      .then((max) => {
        setChapterNumber(max + 1)
        setTitle(`第${max + 1}章`)
      })
      .catch(() => setChapterNumber(1))
  }, [mode, currentBookId])

  // 修订模式：加载章节数据
  useEffect(() => {
    if (mode !== 'revise' || !chapterId || !currentBookId) return
    setLoading(true)
    window.electronAPI.chapter
      .getById(currentBookId, chapterId)
      .then((chapter) => {
        if (chapter) {
          chapterIdRef.current = chapter.id
          setChapterNumber(chapter.chapterNumber)
          setTitle(chapter.title || `第${chapter.chapterNumber}章`)
          setContent(chapter.content)
          setLoadedContent(true)
        } else {
          // 章节不存在，回退到新建模式
          setChapterNumber(1)
          setTitle('第1章')
        }
        setLoading(false)
      })
      .catch(() => {
        setChapterNumber(1)
        setTitle('第1章')
        setLoading(false)
      })
  }, [mode, chapterId, currentBookId])

  // 预填内容（大纲跳转）
  useEffect(() => {
    if (locationState?.prefillContent && !loadedContent) {
      setContent(locationState.prefillContent)
    }
  }, [locationState, loadedContent])

  // 保存函数（由 autoSave hook 调用）
  const doSave = useCallback(async () => {
    if (!currentBookId) return

    setSaveState('saving')
    try {
      if (mode === 'new' && !chapterIdRef.current) {
        // 首次保存：创建章节
        const created = await window.electronAPI.chapter.create(
          currentBookId,
          {
            chapterNumber: chapterNumber || 1,
            title,
            content: contentRef.current,
          }
        )
        chapterIdRef.current = created.id
        setChapterNumber(created.chapterNumber)

        // 记录活动（仅首次）
        try {
          await window.electronAPI.recentActivities.create(
            currentBookId,
            {
              activityType: 'chapter_edit',
              targetName: `第${created.chapterNumber}章`,
              targetId: created.id,
            }
          )
        } catch (_e) { /* 活动记录失败不影响写入 */ }

        setSaveState('saved')
      } else if (chapterIdRef.current) {
        // 更新章节
        await window.electronAPI.chapter.update(
          currentBookId,
          chapterIdRef.current,
          {
            title,
            content: contentRef.current,
          }
        )

        // 修订模式：级联失效
        if (mode === 'revise' && chapterNumber) {
          try {
            const changes = await window.electronAPI.chapter.cascadeKnowledge(
              currentBookId,
              chapterNumber
            )
            if (changes > 0) setCascadeCount(changes)
          } catch (_e) { /* 级联失败不影响保存 */ }
        }

        setSaveState('saved')
      }
    } catch (_e) {
      setSaveState('idle')
    }
  }, [currentBookId, mode, chapterNumber, title])

  // 记录手动保存（产生活动）
  const lastSavedContentRef = useRef(content)
  const handleManualSave = useCallback(async () => {
    await doSave()

    // 手动保存产生活动记录
    if (chapterIdRef.current && currentBookId) {
      try {
        await window.electronAPI.recentActivities.create(
          currentBookId,
          {
            activityType: 'chapter_edit',
            targetName: `第${chapterNumber}章`,
            targetId: chapterIdRef.current,
          }
        )
      } catch (_e) { /* ignore */ }
    }
  }, [doSave, currentBookId, chapterNumber])

  const { isDirty, isSaving, lastSavedAt } = useAutoSave({
    content,
    saveFn: doSave,
    debounceMs: 2000,
    idleIntervalMs: 30000,
  })

  // Ctrl+S 快捷键
  useEffect(() => {
    const onKeydown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        handleManualSave()
      }
    }
    window.addEventListener('keydown', onKeydown)
    return () => window.removeEventListener('keydown', onKeydown)
  }, [handleManualSave])

  // 自动保存状态显示
  const autoSaveLabel = isSaving
    ? '保存中…'
    : isDirty
      ? '未保存'
      : lastSavedAt
        ? `已保存 ${formatRelativeTime(lastSavedAt)}`
        : ''

  const autoSaveDotColor = isSaving
    ? 'bg-yellow-500'
    : isDirty
      ? 'bg-red-500'
      : 'bg-green-500'

  // 无书状态
  if (!currentBookId || !currentBook) {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-6 max-w-md">
            <BookOpen className="h-16 w-16 text-muted-foreground mx-auto" />
            <div>
              <h2 className="text-h2 font-display text-foreground">写作窗口</h2>
              <p className="mt-4 text-body text-muted-foreground">
                请先选择或创建一本书籍
              </p>
            </div>
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  // 修订模式加载中
  if (loading && mode === 'revise') {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-4">
            <LoaderCircle className="h-8 w-8 text-accent animate-spin mx-auto" />
            <p className="text-body text-muted-foreground">加载章节……</p>
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      <div className="flex flex-col h-full">
        {/* ─── 工具栏 (48px) ─── */}
        <div className="flex-shrink-0 h-12 border-b border-border flex items-center justify-between px-6 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {/* 章节号 */}
            <span className="text-body-sm font-serif text-accent flex-shrink-0">
              第{chapterNumber || '?'}章
            </span>

            {/* 分隔点 */}
            <span className="text-muted-foreground text-body-sm">·</span>

            {/* 标题可编辑 */}
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="bg-transparent border-none outline-none text-body-sm font-medium text-foreground min-w-0 flex-1 placeholder:text-muted-foreground"
              placeholder="章节标题"
            />

            {/* 模式 Badge */}
            <Badge variant={mode === 'revise' ? 'accent' : 'outline'}>
              {mode === 'revise' ? '修订模式' : '新建'}
            </Badge>

            {/* 级联失效提示 */}
            {cascadeCount !== null && cascadeCount > 0 && (
              <Badge variant="danger">
                {cascadeCount} 条知识版本已标记失效
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            {/* 自动保存指示器 */}
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  'inline-block w-2 h-2 rounded-full',
                  autoSaveDotColor,
                )}
              />
              <span className="text-caption text-muted-foreground">
                {autoSaveLabel}
              </span>
            </div>

            {/* 手动保存按钮 */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleManualSave}
              disabled={isSaving}
            >
              {isSaving ? (
                <LoaderCircle className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <PenLine className="h-4 w-4 mr-1" />
              )}
              保存
            </Button>
          </div>
        </div>

        {/* ─── 正文区 + Grep 挂件 ─── */}
        <div className="flex-1 flex min-h-0">
          {/* 正文编辑区 */}
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="flex-1 bg-transparent resize-none outline-none p-8 text-body font-serif text-foreground placeholder:text-muted-foreground leading-relaxed border-0 focus:ring-0 focus:border-0"
            style={{
              lineHeight: 1.7,
              fontSize: '1rem',
            }}
            placeholder="开始创作……"
            spellCheck={false}
          />

          {/* grep 挂件侧栏 */}
          <GrepSidebar
            bookId={currentBookId}
            currentText={content}
            collapsed={grepCollapsed}
            onToggleCollapse={() => setGrepCollapsed(!grepCollapsed)}
            onEntityClick={(entityId) => {
              navigate(`/knowledge?entityId=${entityId}`)
            }}
          />
        </div>

        {/* ─── 底部状态栏 (32px) ─── */}
        <div className="flex-shrink-0 h-8 bg-muted border-t border-border flex items-center justify-between px-6 text-caption text-muted-foreground">
          <div className="flex items-center gap-4">
            <span>
              {chapterNumber ? `第${chapterNumber}章` : ''}
              {title && ` · ${title}`}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="tabular-nums">
              字数：{wordCount.toLocaleString('zh-CN')}
            </span>
            <span className="tabular-nums">
              {isSaving
                ? '自动保存中……'
                : lastSavedAt
                  ? `最近保存：${formatRelativeTime(lastSavedAt)}`
                  : '尚未保存'}
            </span>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}

// 相对时间格式化
function formatRelativeTime(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime()
  const seconds = Math.floor(diff / 1000)
  if (seconds < 10) return '刚刚'
  if (seconds < 60) return `${seconds}秒前`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}小时前`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}天前`
  return new Date(isoString).toLocaleDateString('zh-CN')
}
