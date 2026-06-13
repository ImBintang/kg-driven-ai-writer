import { useState } from 'react'
import { Search, LoaderCircle, Sparkles } from 'lucide-react'
import { useBookStore } from '@/stores/useBookStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ErrorBoundary } from '@/components/ErrorBoundary'

// ─── 类型颜色映射 ───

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

function entityTypeColor(type: string | null, idx: number): string {
  if (type && type in ENTITY_TYPE_COLORS) return ENTITY_TYPE_COLORS[type]
  return EXTENDED_COLORS[idx % EXTENDED_COLORS.length]
}

// ─── SearchResultList ───

interface SearchResultListProps {
  results: SearchResultItem[]
  query: string
  isLoading: boolean
  isReranked: boolean
  onRerank: () => void
  reranking: boolean
  onEntityClick: (id: string) => void
}

function SearchResultList({
  results,
  query,
  isLoading,
  isReranked,
  onRerank,
  reranking,
  onEntityClick,
}: SearchResultListProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <LoaderCircle className="h-6 w-6 text-muted-foreground animate-spin" />
      </div>
    )
  }

  if (!query.trim()) {
    return (
      <div className="text-center py-16 space-y-3">
        <Search className="h-10 w-10 text-muted-foreground mx-auto opacity-30" />
        <p className="text-body text-muted-foreground">输入关键词开始搜索知识库</p>
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <div className="text-center py-16 space-y-3">
        <Search className="h-10 w-10 text-muted-foreground mx-auto opacity-30" />
        <p className="text-body text-muted-foreground">未找到匹配的实体</p>
        <p className="text-caption text-muted-foreground">尝试更换关键词</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-caption text-muted-foreground">
          找到 {results.length} 条结果 {isReranked && '(已 AI 重排)'}
        </p>
        {!isReranked && results.length > 1 && (
          <Button variant="secondary" size="sm" onClick={onRerank} disabled={reranking}>
            {reranking ? (
              <>
                <LoaderCircle className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                AI 重排中……
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                AI 重排
              </>
            )}
          </Button>
        )}
      </div>

      {results.map((item, idx) => {
        const entity = item.entity
        const color = entityTypeColor(entity.entityType, idx)

        return (
          <button
            key={entity.id}
            onClick={() => onEntityClick(entity.id)}
            className="w-full text-left p-4 rounded-lg bg-card border border-border hover:border-accent/50 hover:shadow-sm transition-all"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-body font-medium text-foreground">{entity.entityName}</span>
                  {entity.entityType && (
                    <span
                      className="inline-block px-2 py-0.5 rounded text-caption text-white"
                      style={{ backgroundColor: color }}
                    >
                      {entity.entityType}
                    </span>
                  )}
                </div>
                {item.matchSnippet && (
                  <p className="mt-1 text-caption text-muted-foreground truncate">{item.matchSnippet}</p>
                )}
                {entity.attributes && Object.keys(entity.attributes).length > 0 && (
                  <div className="flex items-center gap-3 mt-2">
                    {Object.entries(entity.attributes)
                      .slice(0, 3)
                      .map(([k, v]) => (
                        <span key={k} className="text-caption text-muted-foreground">
                          <span className="text-foreground/60">{k}:</span> {v}
                        </span>
                      ))}
                    {Object.keys(entity.attributes).length > 3 && (
                      <span className="text-caption text-muted-foreground">
                        +{Object.keys(entity.attributes).length - 3}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-1 flex-shrink-0">
                <span className="text-caption text-muted-foreground tabular-nums">
                  评分: {item.rerankScore !== undefined ? item.rerankScore : item.score.toFixed(0)}
                </span>
                <span className="text-caption text-muted-foreground">
                  第{entity.sourceChapterNumber || '?'}章
                </span>
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}

// ─── KnowledgeSearchPage ───

export function KnowledgeSearchPage() {
  const currentBookId = useBookStore((s) => s.currentBookId)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResultItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isReranked, setIsReranked] = useState(false)
  const [reranking, setReranking] = useState(false)
  const [searched, setSearched] = useState(false)

  const handleSearch = async () => {
    if (!currentBookId || !query.trim()) return
    setIsLoading(true)
    setIsReranked(false)
    setSearched(true)

    try {
      const res = await window.electronAPI.search.fts5(currentBookId, query)
      setResults(res)
    } catch {
      setResults([])
    } finally {
      setIsLoading(false)
    }
  }

  const handleRerank = async () => {
    if (!currentBookId || !query.trim()) return
    setReranking(true)

    try {
      const res = await window.electronAPI.search.fts5Llm(currentBookId, query)
      setResults(res)
      setIsReranked(true)
    } catch {
      // 重排失败，保持原结果
    } finally {
      setReranking(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch()
    }
  }

  const handleEntityClick = (id: string) => {
    window.location.hash = `#/knowledge`
  }

  return (
    <ErrorBoundary>
      <div className="max-w-4xl mx-auto py-12 px-8">
        <div className="mb-8">
          <h1 className="text-h1 font-display text-foreground">知识搜索</h1>
          <p className="mt-2 text-body text-muted-foreground">
            使用 FTS5 全文检索知识库，可选 AI 重排提升准确度
          </p>
        </div>

        {/* 搜索栏 */}
        <div className="flex gap-3 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索实体名、属性或关系……"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              className="pl-10"
              autoFocus
            />
          </div>
          <Button onClick={handleSearch} disabled={isLoading}>
            {isLoading ? (
              <>
                <LoaderCircle className="h-4 w-4 mr-2 animate-spin" />
                搜索中……
              </>
            ) : (
              '搜索'
            )}
          </Button>
        </div>

        {/* 结果 */}
        <SearchResultList
          results={results}
          query={query}
          isLoading={isLoading}
          isReranked={isReranked}
          onRerank={handleRerank}
          reranking={reranking}
          onEntityClick={handleEntityClick}
        />

        {/* 无书提示 */}
        {!currentBookId && (
          <div className="text-center py-16">
            <Search className="h-12 w-12 text-muted-foreground mx-auto opacity-30" />
            <p className="mt-4 text-body text-muted-foreground">请先选择一本书籍</p>
          </div>
        )}
      </div>
    </ErrorBoundary>
  )
}
