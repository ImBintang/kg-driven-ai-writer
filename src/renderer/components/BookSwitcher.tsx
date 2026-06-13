import { useState, useRef, useEffect } from 'react'
import { BookOpen, Plus, Check } from 'lucide-react'
import { useBookStore } from '@/stores/useBookStore'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function BookSwitcher() {
  const [open, setOpen] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const books = useBookStore((s) => s.books)
  const currentBookId = useBookStore((s) => s.currentBookId)
  const setCurrentBook = useBookStore((s) => s.setCurrentBook)
  const createBook = useBookStore((s) => s.createBook)
  const containerRef = useRef<HTMLDivElement>(null)

  const currentBook = books.find((b) => b.id === currentBookId) ?? null

  // 外部点击关闭
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const handleSwitch = (bookId: string) => {
    setCurrentBook(bookId)
    setOpen(false)
  }

  const handleCreate = async () => {
    if (!newTitle.trim()) return
    await createBook({ title: newTitle.trim() })
    setNewTitle('')
    setShowCreate(false)
  }

  const handleCreateKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleCreate()
    if (e.key === 'Escape') setShowCreate(false)
  }

  return (
    <div ref={containerRef} className="relative">
      {/* 触发按钮 */}
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted transition-colors text-left"
      >
        <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center flex-shrink-0">
          <BookOpen className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-body-sm font-medium text-foreground truncate">
            {currentBook?.title || '未选择书籍'}
          </p>
          <p className="text-caption text-muted-foreground">
            {currentBook ? '切换书籍 ▾' : '请先创建'}
          </p>
        </div>
      </button>

      {/* Popover */}
      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-card border border-border rounded-md shadow-lg py-1 min-w-[200px]">
          <div className="px-2 py-1.5">
            <p className="text-caption text-muted-foreground px-2">选择书籍</p>
          </div>

          {books.length === 0 && (
            <div className="px-4 py-3 text-center">
              <p className="text-caption text-muted-foreground">暂无书籍</p>
            </div>
          )}

          {books.map((book) => {
            const isActive = book.id === currentBookId
            return (
              <button
                key={book.id}
                onClick={() => handleSwitch(book.id)}
                className={cn(
                  'w-full flex items-center gap-2 px-4 py-2 text-left text-body-sm transition-colors',
                  'hover:bg-muted',
                  isActive && 'bg-muted',
                )}
              >
                <BookOpen className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="truncate flex-1">{book.title}</span>
                {isActive && (
                  <Check className="h-4 w-4 text-accent flex-shrink-0" />
                )}
              </button>
            )
          })}

          <div className="border-t border-border mt-1 pt-1">
            {showCreate ? (
              <div className="px-3 py-2">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  onKeyDown={handleCreateKey}
                  placeholder="输入书名……"
                  autoFocus
                  className="w-full bg-transparent border border-border rounded px-2 py-1 text-body-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-accent"
                />
              </div>
            ) : (
              <button
                onClick={() => setShowCreate(true)}
                className="w-full flex items-center gap-2 px-4 py-2 text-left text-body-sm text-muted-foreground hover:bg-muted transition-colors"
              >
                <Plus className="h-4 w-4" />
                新建书籍
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
