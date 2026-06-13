import { useState, useEffect, useRef, useCallback } from 'react'
import { ChevronRight, ChevronLeft, Search, LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

interface GrepSidebarProps {
  bookId: string | null
  currentText: string
  collapsed: boolean
  onToggleCollapse: () => void
  onEntityClick?: (entityId: string) => void
}

interface GrepMatch {
  id: string
  entityName: string
  entityType: string | null
  matchCount: number
}

// 实体类型颜色映射（与 SPEC-00 §4.2 对齐）
const ENTITY_TYPE_COLORS: Record<string, string> = {
  '角色': '#C47E3A',
  '地点': '#6B8E5A',
  '组织': '#3A5C8E',
}

const EXTENDED_COLORS = [
  '#C23B22', '#6B4E8C', '#A0522D', '#4A8C6F',
  '#8B7355', '#4A7C96', '#9B6B7E', '#7B8C4A',
  '#B8865A', '#5C7A6B', '#8C5C5C', '#A0784A',
]

function getEntityTypeColor(type: string | null, index: number): string {
  if (type && type in ENTITY_TYPE_COLORS) return ENTITY_TYPE_COLORS[type]
  return EXTENDED_COLORS[index % EXTENDED_COLORS.length]
}

export function GrepSidebar({
  bookId,
  currentText,
  collapsed,
  onToggleCollapse,
  onEntityClick,
}: GrepSidebarProps) {
  const [matches, setMatches] = useState<GrepMatch[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortRef = useRef(false)

  // 防抖 FTS5 搜索
  const doGrep = useCallback(
    async (text: string) => {
      if (!text.trim() || !bookId) {
        setMatches([])
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)
      abortRef.current = false

      try {
        // 取前 100 字符作为 FTS5 查询词
        const query = text.slice(0, 100).replace(/\s+/g, ' ')
        const results = await window.electronAPI.knowledge.grep(bookId, query)
        if (!abortRef.current) {
          setMatches(results)
          setLoading(false)
        }
      } catch {
        if (!abortRef.current) {
          setError('搜索失败')
          setMatches([])
          setLoading(false)
        }
      }
    },
    [bookId],
  )

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
      abortRef.current = true
    }

    if (!currentText.trim() || !bookId) {
      setMatches([])
      setLoading(false)
      return
    }

    setLoading(true)
    debounceTimerRef.current = setTimeout(() => {
      doGrep(currentText)
    }, 300)

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    }
  }, [currentText, bookId, doGrep])

  const sidebarWidth = collapsed ? 0 : 280

  return (
    <div
      className={cn(
        'flex-shrink-0 border-l border-border bg-card flex flex-col transition-all duration-200 ease-out overflow-hidden',
      )}
      style={{ width: sidebarWidth }}
    >
      {/* 头部 */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border h-10">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <span className="text-body-sm font-medium text-foreground">
              实体检索
              <span className="ml-1.5 text-caption text-muted-foreground">FTS5</span>
            </span>
          </div>
        )}
        <button
          onClick={onToggleCollapse}
          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          {collapsed ? (
            <ChevronLeft className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* 匹配结果 */}
      {!collapsed && (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {loading && (
            <div className="flex items-center justify-center py-8">
              <LoaderCircle className="h-5 w-5 text-muted-foreground animate-spin" />
            </div>
          )}

          {!loading && !error && matches.length === 0 && (
            <div className="text-center py-8 space-y-3">
              <Search className="h-8 w-8 text-muted-foreground mx-auto opacity-40" />
              <p className="text-caption text-muted-foreground">
                {currentText.trim() ? '未匹配到相关实体' : '输入内容后自动检索实体……'}
              </p>
            </div>
          )}

          {error && (
            <div className="text-center py-8">
              <p className="text-caption text-danger">{error}</p>
            </div>
          )}

          {!loading &&
            matches.map((m, idx) => (
              <button
                key={m.id}
                onClick={() => onEntityClick?.(m.id)}
                className="w-full text-left p-2.5 rounded-md hover:bg-muted transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-body-sm font-medium text-foreground truncate">
                    {m.entityName}
                  </span>
                  <span className="text-caption text-muted-foreground flex-shrink-0 tabular-nums">
                    {m.matchCount}次
                  </span>
                </div>
                {m.entityType && (
                  <div className="flex items-center gap-1.5 mt-1">
                    <span
                      className="inline-block w-2 h-2 rounded-full flex-shrink-0"
                      style={{
                        backgroundColor: getEntityTypeColor(m.entityType, idx),
                      }}
                    />
                    <span className="text-caption text-muted-foreground">
                      {m.entityType}
                    </span>
                  </div>
                )}
              </button>
            ))}
        </div>
      )}
    </div>
  )
}
