import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  GripVertical,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  LoaderCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'

interface TodoPanelProps {
  bookId: string | null
}

export function TodoPanel({ bookId }: TodoPanelProps) {
  const navigate = useNavigate()
  const [todos, setTodos] = useState<Todo[]>([])
  const [loading, setLoading] = useState(false)
  const [newTodoText, setNewTodoText] = useState('')
  const [showNewInput, setShowNewInput] = useState(false)
  const [showCompleted, setShowCompleted] = useState(false)
  const [dragItem, setDragItem] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState<number | null>(null)

  const loadTodos = useCallback(async () => {
    if (!bookId) return
    setLoading(true)
    try {
      const list = await window.electronAPI.todos.listByBook(bookId)
      setTodos(list)
    } catch (_e) { /* ignore */ }
    setLoading(false)
  }, [bookId])

  useEffect(() => {
    loadTodos()
  }, [loadTodos])

  const activeTodos = todos.filter((t) => !t.isDone)
  const completedTodos = todos.filter((t) => t.isDone)

  const handleToggleDone = async (todo: Todo) => {
    if (!bookId) return
    try {
      await window.electronAPI.todos.update(bookId, todo.id, {
        isDone: !todo.isDone,
      })
      await loadTodos()
    } catch (_e) { /* ignore */ }
  }

  const handleAddTodo = async () => {
    if (!bookId || !newTodoText.trim()) return
    try {
      await window.electronAPI.todos.create(bookId, {
        content: newTodoText.trim(),
      })
      setNewTodoText('')
      setShowNewInput(false)
      await loadTodos()
    } catch (_e) { /* ignore */ }
  }

  const handleAddKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleAddTodo()
    if (e.key === 'Escape') setShowNewInput(false)
  }

  // HTML5 Drag & Drop 排序（与 OutlinePage 一致，@dnd-kit 对简单列表过重）
  const handleDragStart = (idx: number) => {
    setDragItem(idx)
  }

  const handleDragOver = (idx: number) => {
    setDragOver(idx)
  }

  const handleDrop = async () => {
    if (dragItem === null || dragOver === null || dragItem === dragOver) {
      setDragItem(null)
      setDragOver(null)
      return
    }
    if (!bookId) return

    const reordered = [...activeTodos]
    const [moved] = reordered.splice(dragItem, 1)
    reordered.splice(dragOver, 0, moved)

    // 合并已完成项
    const newOrder = [
      ...reordered,
      ...completedTodos,
    ]
    setTodos(newOrder)

    setDragItem(null)
    setDragOver(null)

    // 持久化
    const orderedIds = newOrder.map((t) => t.id)
    try {
      await window.electronAPI.todos.reorder(bookId, orderedIds)
    } catch (_e) {
      await loadTodos() // 回滚
    }
  }

  const handleForeshadowingClick = (sourceId: string | null) => {
    if (sourceId) {
      // 跳转到大纲页面的情节 tab
      navigate('/outline')
    }
  }

  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h3 className="text-h3 font-display text-foreground mb-4">待办事项</h3>

      {loading && (
        <div className="flex items-center justify-center py-8">
          <LoaderCircle className="h-5 w-5 text-muted-foreground animate-spin" />
        </div>
      )}

      {!loading && activeTodos.length === 0 && completedTodos.length === 0 && (
        <p className="text-body-sm text-muted-foreground py-4 text-center">
          暂无待办事项
        </p>
      )}

      {/* 活跃待办列表 */}
      {!loading && activeTodos.length > 0 && (
        <div className="space-y-1">
          {activeTodos.map((todo, idx) => (
            <div
              key={todo.id}
              draggable
              onDragStart={() => handleDragStart(idx)}
              onDragOver={(e) => { e.preventDefault(); handleDragOver(idx) }}
              onDrop={handleDrop}
              onDragEnd={() => { setDragItem(null); setDragOver(null) }}
              className={cn(
                'flex items-center gap-2 px-2 py-2 rounded-md transition-colors group cursor-grab active:cursor-grabbing',
                dragItem === idx && 'opacity-50',
                dragOver === idx && dragItem !== idx && 'border-t-2 border-accent',
              )}
            >
              <GripVertical className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
              <Checkbox
                checked={false}
                onCheckedChange={() => handleToggleDone(todo)}
              />
              <div className="flex-1 min-w-0 flex items-center gap-2">
                {todo.sourceType === 'foreshadowing' && (
                  <button
                    onClick={() => handleForeshadowingClick(todo.sourceId)}
                    className="flex-shrink-0"
                  >
                    <Badge variant="danger" className="text-xs cursor-pointer hover:underline">
                      伏笔
                    </Badge>
                  </button>
                )}
                <span
                  className={cn(
                    'text-body-sm text-foreground truncate',
                  )}
                  title={todo.content}
                >
                  {todo.content}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 已完成折叠 */}
      {!loading && completedTodos.length > 0 && (
        <div className="mt-3">
          <button
            onClick={() => setShowCompleted(!showCompleted)}
            className="flex items-center gap-1 text-caption text-muted-foreground hover:text-foreground transition-colors"
          >
            {showCompleted ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
            已完成 ({completedTodos.length})
          </button>

          {showCompleted && (
            <div className="mt-2 space-y-1">
              {completedTodos.map((todo) => (
                <div
                  key={todo.id}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-md"
                >
                  <div className="w-3.5 flex-shrink-0" />
                  <Checkbox
                    checked={true}
                    onCheckedChange={() => handleToggleDone(todo)}
                  />
                  <span className="text-body-sm text-muted-foreground line-through truncate">
                    {todo.content}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 新增待办 */}
      {!loading && showNewInput && (
        <div className="mt-3">
          <input
            type="text"
            value={newTodoText}
            onChange={(e) => setNewTodoText(e.target.value)}
            onKeyDown={handleAddKey}
            placeholder="输入待办内容，Enter 确认……"
            autoFocus
            className="w-full bg-transparent border border-border rounded px-3 py-2 text-body-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-accent"
          />
        </div>
      )}

      {/* 新增按钮 */}
      {!loading && !showNewInput && (
        <button
          onClick={() => setShowNewInput(true)}
          className="mt-3 flex items-center gap-1 text-caption text-muted-foreground hover:text-foreground transition-colors"
        >
          <Plus className="h-3 w-3" />
          新增待办
        </button>
      )}
    </div>
  )
}
