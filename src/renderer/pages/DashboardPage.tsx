import { useEffect, useState, useCallback } from 'react'
import { BookOpen } from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Button } from '@/components/ui/button'
import { useBookStore } from '@/stores/useBookStore'
import { StatsPanel } from '@/components/StatsPanel'
import { TodoPanel } from '@/components/TodoPanel'
import { RecentActivityPanel } from '@/components/RecentActivityPanel'
import { QuickActionCards } from '@/components/QuickActionCards'

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了，作者。'
  if (hour < 9) return '早安，作者。'
  if (hour < 12) return '上午好，作者。'
  if (hour < 14) return '午安，作者。'
  if (hour < 18) return '下午好，作者。'
  return '晚上好，作者。'
}

function formatWordCount(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}万`
  return n.toLocaleString('zh-CN')
}

export function DashboardPage() {
  const books = useBookStore((s) => s.books)
  const currentBookId = useBookStore((s) => s.currentBookId)
  const currentBook = books.find((b) => b.id === currentBookId) ?? null
  const createBook = useBookStore((s) => s.createBook)
  const loadBooks = useBookStore((s) => s.loadBooks)

  const [stats, setStats] = useState<StatsPanelData | null>(null)
  const [statsLoading, setStatsLoading] = useState(false)
  const [hasChapters, setHasChapters] = useState(false)

  useEffect(() => {
    loadBooks()
  }, [loadBooks])

  // 加载统计数据
  const loadStats = useCallback(async () => {
    if (!currentBookId) {
      setStats(null)
      setHasChapters(false)
      return
    }

    setStatsLoading(true)
    try {
      const data = await window.electronAPI.book.getStats(currentBookId)
      setStats(data)
      setHasChapters(data.totalChapters > 0)
    } catch (_e) {
      setStats(null)
    }
    setStatsLoading(false)
  }, [currentBookId])

  useEffect(() => {
    loadStats()
  }, [loadStats])

  const handleCreateBook = async () => {
    await createBook({ title: '未命名书籍' })
  }

  const daysSinceCreation = currentBook
    ? Math.max(1, Math.ceil((Date.now() - new Date(currentBook.createdAt).getTime()) / 86400000))
    : 0

  // 无书状态
  if (books.length === 0 || !currentBookId) {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-8 max-w-md">
            <BookOpen className="h-16 w-16 text-muted-foreground mx-auto" />
            <div>
              <h2 className="text-h2 font-display text-foreground">
                欢迎使用 KG AI Writer
              </h2>
              <p className="mt-4 text-body text-muted-foreground">
                创建你的第一本书，开始创作之旅
              </p>
            </div>
            <Button size="lg" onClick={handleCreateBook}>
              + 新建书籍
            </Button>
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      <div className="max-w-5xl mx-auto py-12 px-8 space-y-8">
        {/* 问候语 */}
        <div>
          <h1
            className="text-foreground font-display leading-tight"
            style={{ fontSize: '2.75rem', fontFamily: "'Noto Serif SC', serif" }}
          >
            {getGreeting()}
          </h1>
          <p className="mt-3 text-body text-muted-foreground">
            《{currentBook.title}》已创作 {daysSinceCreation} 天
            {stats && `，累计 ${formatWordCount(stats.totalWords)} 字`}
          </p>
        </div>

        {/* 快捷入口 */}
        <QuickActionCards
          hasBook={!!currentBook}
          hasChapters={hasChapters}
          latestChapterNumber={
            stats?.totalChapters ? stats.totalChapters + 1 : undefined
          }
        />

        {/* 统计面板 */}
        <StatsPanel stats={stats} loading={statsLoading} />

        {/* 两列布局：待办 + 最近修改 */}
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2">
            <TodoPanel bookId={currentBookId} />
          </div>
          <div className="col-span-1">
            <RecentActivityPanel
              bookId={currentBookId}
              pendingConflicts={stats?.pendingConflicts ?? 0}
            />
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
