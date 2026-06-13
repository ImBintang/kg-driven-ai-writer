import { NavLink, useLocation } from 'react-router-dom'
import {
  Home,
  PenLine,
  Library,
  ListChecks,
  Lightbulb,
  GitGraph,
  Settings,
  Search,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Sun,
  Moon,
} from 'lucide-react'
import { useUIStore } from '@/stores/useUIStore'
import { useBookStore } from '@/stores/useBookStore'
import { Tooltip } from '@/components/ui/tooltip'
import { BookSwitcher } from '@/components/BookSwitcher'
import { cn } from '@/lib/utils'

interface NavItem {
  id: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  path: string
  requiresBook: boolean
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: '首页', icon: Home, path: '/', requiresBook: false },
  { id: 'writing', label: '写作', icon: PenLine, path: '/writing', requiresBook: true },
  { id: 'knowledge', label: '知识库', icon: Library, path: '/knowledge', requiresBook: true },
  { id: 'outline', label: '大纲', icon: ListChecks, path: '/outline', requiresBook: true },
  { id: 'search', label: '搜索', icon: Search, path: '/search', requiresBook: true },
  { id: 'brainstorm', label: '构思', icon: Lightbulb, path: '/brainstorm', requiresBook: true },
  { id: 'graph', label: '图谱', icon: GitGraph, path: '/plot-graph', requiresBook: true },
  { id: 'settings', label: '设置', icon: Settings, path: '/settings', requiresBook: false },
]

export function Sidebar() {
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUIStore((s) => s.toggleSidebar)
  const darkMode = useUIStore((s) => s.darkMode)
  const toggleDarkMode = useUIStore((s) => s.toggleDarkMode)
  const currentBook = useBookStore((s) => {
    const books = s.books
    const id = s.currentBookId
    return books.find((b) => b.id === id) ?? null
  })
  const location = useLocation()
  const hasBook = currentBook !== null && currentBook !== undefined

  return (
    <aside
      className={cn(
        'flex flex-col h-full bg-card border-r border-border transition-all duration-200 ease-out flex-shrink-0',
        sidebarCollapsed ? 'w-16' : 'w-60',
      )}
    >
      {/* 顶部：BookSwitcher */}
      <div className="p-3 border-b border-border">
        {sidebarCollapsed ? (
          <div className="flex justify-center">
            <Tooltip content={currentBook?.title || '未选择书籍'}>
              <div className="w-10 h-10 rounded-md bg-muted flex items-center justify-center">
                <BookOpen className="h-5 w-5 text-muted-foreground" />
              </div>
            </Tooltip>
          </div>
        ) : (
          <BookSwitcher />
        )}
      </div>

      {/* 导航项 */}
      <nav className="flex-1 py-4 space-y-1 px-2">
        {NAV_ITEMS.map((item) => {
          const isActive = location.pathname === item.path ||
            (item.path !== '/' && location.pathname.startsWith(item.path))
          const disabled = item.requiresBook && !hasBook

          const linkContent = (
            <NavLink
              to={disabled ? '#' : item.path}
              onClick={(e) => {
                if (disabled) e.preventDefault()
              }}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-md transition-all duration-200',
                'text-body-sm font-serif',
                isActive && !disabled && 'border-l-[3px] border-l-accent bg-muted text-foreground',
                !isActive && !disabled && 'text-muted-foreground hover:bg-muted hover:text-foreground',
                disabled && 'opacity-50 cursor-not-allowed',
                sidebarCollapsed && 'justify-center px-0',
              )}
            >
              <item.icon className={cn('h-5 w-5 flex-shrink-0', isActive && 'text-accent')} />
              {!sidebarCollapsed && <span>{item.label}</span>}
            </NavLink>
          )

          if (sidebarCollapsed) {
            return (
              <Tooltip key={item.id} content={item.label} side="right">
                {linkContent}
              </Tooltip>
            )
          }

          return <div key={item.id}>{linkContent}</div>
        })}
      </nav>

      {/* 底部：暗色模式切换 + 折叠按钮 */}
      <div className="p-3 border-t border-border space-y-1">
        <button
          onClick={toggleDarkMode}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-all duration-200"
        >
          {darkMode ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
          {!sidebarCollapsed && (
            <span className="text-caption">{darkMode ? '亮色模式' : '暗色模式'}</span>
          )}
        </button>
        <button
          onClick={toggleSidebar}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-all duration-200"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" />
              <span className="text-caption">折叠</span>
            </>
          )}
        </button>
      </div>
    </aside>
  )
}
