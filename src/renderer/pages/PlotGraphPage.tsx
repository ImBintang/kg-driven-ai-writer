import { useState } from 'react'
import { GitGraph, Network } from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { useBookStore } from '@/stores/useBookStore'
import { KnowledgeGraph } from '@/components/KnowledgeGraph'
import { PlotGraph } from '@/components/PlotGraph'
import { cn } from '@/lib/utils'

export function PlotGraphPage() {
  const currentBookId = useBookStore((s) => s.currentBookId)
  const [tab, setTab] = useState<'dag' | 'knowledge'>('dag')
  const [filterLine, setFilterLine] = useState<'main' | 'subplot' | 'background' | undefined>(undefined)

  if (!currentBookId) {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-4 max-w-md">
            <GitGraph className="h-16 w-16 text-muted-foreground mx-auto" />
            <h2 className="text-h2 font-display text-foreground">图谱可视化</h2>
            <p className="text-body text-muted-foreground">
              请先选择一本书籍
            </p>
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      <div className="max-w-screen-2xl mx-auto py-8 px-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-h1 font-display text-foreground">图谱可视化</h1>
            <p className="mt-2 text-body text-muted-foreground">
              直观查看情节结构与知识关联
            </p>
          </div>
        </div>

        {/* Tab 切换 */}
        <div className="flex items-center gap-1 bg-muted rounded-lg p-1 w-fit mb-6">
          <button
            onClick={() => setTab('dag')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-md text-body-sm transition-colors',
              tab === 'dag' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <GitGraph className="h-4 w-4" />
            情节 DAG
          </button>
          <button
            onClick={() => setTab('knowledge')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-md text-body-sm transition-colors',
              tab === 'knowledge' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Network className="h-4 w-4" />
            知识图谱
          </button>
        </div>

        {/* 叙事线过滤器（仅情节图） */}
        {tab === 'dag' && (
          <div className="flex items-center gap-1 mb-4">
            {(['all', 'main', 'subplot', 'background'] as const).map((line) => (
              <button
                key={line}
                onClick={() => setFilterLine(line === 'all' ? undefined : line)}
                className={cn(
                  'px-3 py-1 rounded-md text-caption transition-colors border',
                  (!filterLine && line === 'all') || filterLine === line
                    ? 'bg-accent text-ink-bright border-accent'
                    : 'bg-card text-muted-foreground hover:text-foreground border-border',
                )}
              >
                {line === 'all' ? '全部' : line === 'main' ? '主线' : line === 'subplot' ? '支线' : '背景'}
              </button>
            ))}
          </div>
        )}

        {/* 图谱渲染区 */}
        <div className="min-h-[600px]">
          {tab === 'dag' ? (
            <PlotGraph bookId={currentBookId} filterLine={filterLine} />
          ) : (
            <KnowledgeGraph bookId={currentBookId} />
          )}
        </div>
      </div>
    </ErrorBoundary>
  )
}
