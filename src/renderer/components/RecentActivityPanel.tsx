import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  PenLine,
  Sparkles,
  GitGraph,
  AlertTriangle,
  CheckCircle,
  LoaderCircle,
} from 'lucide-react'

interface RecentActivityPanelProps {
  bookId: string | null
  pendingConflicts?: number
}

interface ActivityItem {
  id: string
  activityType: string
  targetName: string
  targetId: string
  createdAt: string
}

const ACTIVITY_CONFIG: Record<
  string,
  { icon: React.ComponentType<{ className?: string }>; route: string; label: string }
> = {
  chapter_edit: {
    icon: PenLine,
    route: '/writing',
    label: '章节编辑',
  },
  entity_extract: {
    icon: Sparkles,
    route: '/knowledge',
    label: '实体提取',
  },
  plot_extract: {
    icon: GitGraph,
    route: '/outline',
    label: '情节提取',
  },
  conflict_detect: {
    icon: AlertTriangle,
    route: '/knowledge',
    label: '冲突检测',
  },
  foreshadowing_done: {
    icon: CheckCircle,
    route: '/outline',
    label: '伏笔完成',
  },
}

function formatRelativeTime(isoString: string): string {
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

export function RecentActivityPanel({
  bookId,
  pendingConflicts = 0,
}: RecentActivityPanelProps) {
  const navigate = useNavigate()
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(false)

  const loadActivities = useCallback(async () => {
    if (!bookId) return
    setLoading(true)
    try {
      const list = await window.electronAPI.recentActivities.listByBook(
        bookId,
        10
      )
      setActivities(list)
    } catch (_e) { /* ignore */ }
    setLoading(false)
  }, [bookId])

  useEffect(() => {
    loadActivities()
  }, [loadActivities])

  const handleClick = (activity: ActivityItem) => {
    const config = ACTIVITY_CONFIG[activity.activityType]
    if (config) {
      navigate(config.route)
    }
  }

  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h3 className="text-h3 font-display text-foreground mb-4">最近修改</h3>

      {loading && (
        <div className="flex items-center justify-center py-8">
          <LoaderCircle className="h-5 w-5 text-muted-foreground animate-spin" />
        </div>
      )}

      {!loading && activities.length === 0 && (
        <p className="text-body-sm text-muted-foreground py-4 text-center">
          暂无活动记录
        </p>
      )}

      {!loading && activities.length > 0 && (
        <div className="space-y-1">
          {activities.map((activity) => {
            const config = ACTIVITY_CONFIG[activity.activityType]
            if (!config) return null

            const Icon = config.icon
            return (
              <button
                key={activity.id}
                onClick={() => handleClick(activity)}
                className="w-full flex items-center gap-3 px-2 py-2 rounded-md hover:bg-muted transition-colors text-left group"
              >
                <Icon className="h-4 w-4 text-muted-foreground flex-shrink-0 group-hover:text-foreground transition-colors" />
                <span className="text-body-sm text-foreground flex-1 truncate">
                  {activity.targetName}
                </span>
                <span className="text-caption text-muted-foreground flex-shrink-0">
                  {formatRelativeTime(activity.createdAt)}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* 未解决冲突 */}
      {pendingConflicts > 0 && (
        <button
          onClick={() => navigate('/knowledge')}
          className="mt-4 flex items-center gap-1.5 text-body-sm text-accent-red hover:underline"
        >
          <AlertTriangle className="h-4 w-4" />
          未解决冲突：{pendingConflicts} 个 →
        </button>
      )}
    </div>
  )
}
