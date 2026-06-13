import { useNavigate } from 'react-router-dom'
import { GitGraph, AlertTriangle } from 'lucide-react'

// 实体类型颜色映射
const BUILTIN_COLORS: Record<string, string> = {
  '角色': '#C47E3A',
  '地点': '#6B8E5A',
  '组织': '#3A5C8E',
}

const EXTENDED_COLORS = [
  '#C23B22', '#6B4E8C', '#A0522D', '#4A8C6F',
  '#8B7355', '#4A7C96', '#9B6B7E', '#7B8C4A',
  '#B8865A', '#5C7A6B', '#8C5C5C', '#A0784A',
]

function getEntityTypeColor(type: string, index: number): string {
  if (type in BUILTIN_COLORS) return BUILTIN_COLORS[type]
  return EXTENDED_COLORS[index % EXTENDED_COLORS.length]
}

function formatWordCount(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}万`
  return n.toLocaleString('zh-CN')
}

interface StatsPanelProps {
  stats: StatsPanelData | null
  loading?: boolean
}

export function StatsPanel({ stats, loading }: StatsPanelProps) {
  const navigate = useNavigate()

  if (loading) {
    return (
      <div className="rounded-lg border border-border bg-card p-8">
        <h3 className="text-h3 font-display text-foreground mb-6">创作概览</h3>
        <div className="grid grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="animate-pulse">
              <div className="h-10 w-20 bg-muted rounded mb-2" />
              <div className="h-4 w-12 bg-muted rounded" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (!stats) {
    return (
      <div className="rounded-lg border border-border bg-card p-8">
        <h3 className="text-h3 font-display text-foreground mb-4">创作概览</h3>
        <p className="text-body-sm text-muted-foreground">
          暂无统计数据。创建章节后开始统计。
        </p>
      </div>
    )
  }

  const distEntries = Object.entries(stats.entityDistribution)
    .sort(([, a], [, b]) => b - a)

  return (
    <div className="rounded-lg border border-border bg-card p-8">
      <h3 className="text-h3 font-display text-foreground mb-6">创作概览</h3>

      {/* 主要统计数字 */}
      <div className="grid grid-cols-4 gap-6 mb-8">
        <StatFigure value={formatWordCount(stats.totalWords)} label="累计字数" />
        <StatFigure value={stats.totalChapters.toLocaleString('zh-CN')} label="章节数" />
        <StatFigure value={stats.totalEntities.toLocaleString('zh-CN')} label="知识实体" />
        <StatFigure value={stats.totalPlots.toLocaleString('zh-CN')} label="情节线" />
      </div>

      {/* 实体分布 */}
      {distEntries.length > 0 && (
        <div className="mb-6">
          <p className="text-body-sm text-muted-foreground mb-3">实体分布</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {distEntries.map(([type, count], idx) => (
              <span key={type} className="inline-flex items-center gap-1.5 text-body-sm text-foreground">
                <span
                  className="inline-block w-2 h-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: getEntityTypeColor(type, idx) }}
                />
                {type} {count}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 图谱概览 */}
      <div className="flex items-center gap-4 mb-6 text-body-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <GitGraph className="h-4 w-4" />
          知识图谱：{stats.graphStats.nodes} 节点 · {stats.graphStats.edges} 边
        </span>
      </div>

      {/* 未解决冲突 */}
      {stats.pendingConflicts > 0 && (
        <button
          onClick={() => navigate('/knowledge')}
          className="inline-flex items-center gap-1.5 text-body-sm text-accent-red hover:underline"
        >
          <AlertTriangle className="h-4 w-4" />
          未解决冲突：{stats.pendingConflicts} 个 →
        </button>
      )}
    </div>
  )
}

function StatFigure({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-center">
      <p
        className="text-hero font-display text-foreground leading-tight"
        style={{ fontSize: '2.5rem', fontFamily: "'Libre Baskerville', 'Noto Serif SC', serif" }}
      >
        {value}
      </p>
      <p className="text-caption text-muted-foreground mt-1">{label}</p>
    </div>
  )
}
