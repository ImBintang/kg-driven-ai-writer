// S9: TopicSidebar — 话题列表
import { useState } from 'react'
import { Plus, Trash2, Edit3, Download, MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

interface TopicSidebarProps {
  topics: BrainstormTopic[]
  currentTopicId: string | null
  onSelectTopic: (id: string) => void
  onCreateTopic: () => void
  onDeleteTopic: (id: string) => void
  onRenameTopic: (id: string, title: string) => void
  onExportTopic: (id: string) => void
}

export function TopicSidebar({
  topics,
  currentTopicId,
  onSelectTopic,
  onCreateTopic,
  onDeleteTopic,
  onRenameTopic,
  onExportTopic,
}: TopicSidebarProps) {
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameText, setRenameText] = useState('')
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  const handleStartRename = (id: string, currentTitle: string | null) => {
    setRenamingId(id)
    setRenameText(currentTitle || '')
  }

  const handleConfirmRename = () => {
    if (renamingId && renameText.trim()) {
      onRenameTopic(renamingId, renameText.trim())
    }
    setRenamingId(null)
  }

  return (
    <div className="w-56 flex-shrink-0 border-r border-border flex flex-col h-full">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <span className="text-body-sm font-medium text-foreground">话题列表</span>
        <Button variant="ghost" size="sm" onClick={onCreateTopic}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {topics.length === 0 && (
          <p className="text-caption text-muted-foreground px-3 py-6 text-center">
            暂无话题，点击 + 新建
          </p>
        )}

        {topics.map((topic) => {
          const isActive = topic.id === currentTopicId
          return (
            <div
              key={topic.id}
              className={cn(
                'group flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors',
                isActive
                  ? 'bg-muted border-l-[3px] border-l-accent'
                  : 'hover:bg-muted/50 border-l-[3px] border-l-transparent',
              )}
              onClick={() => onSelectTopic(topic.id)}
            >
              <MessageCircle className={cn('h-4 w-4 flex-shrink-0', isActive ? 'text-accent' : 'text-muted-foreground')} />
              <div className="flex-1 min-w-0">
                {renamingId === topic.id ? (
                  <input
                    autoFocus
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    onBlur={handleConfirmRename}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleConfirmRename()
                      if (e.key === 'Escape') setRenamingId(null)
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full text-body-sm bg-card border border-border rounded px-1 py-0.5"
                  />
                ) : (
                  <>
                    <p className="text-body-sm text-foreground truncate">
                      {topic.title || '未命名话题'}
                    </p>
                    <p className="text-caption text-muted-foreground">
                      {topic.messageCount} 条消息
                    </p>
                  </>
                )}
              </div>

              {/* 操作按钮组 */}
              {isActive && (
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleStartRename(topic.id, topic.title)
                    }}
                    className="p-1 hover:bg-muted rounded text-muted-foreground"
                  >
                    <Edit3 className="h-3 w-3" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onExportTopic(topic.id)
                    }}
                    className="p-1 hover:bg-muted rounded text-muted-foreground"
                  >
                    <Download className="h-3 w-3" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setDeleteConfirmId(topic.id)
                    }}
                    className="p-1 hover:bg-red-50 rounded text-muted-foreground hover:text-red-500"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* 删除确认弹窗 */}
      <Dialog open={deleteConfirmId !== null} onOpenChange={() => setDeleteConfirmId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
            <DialogDescription>
              此操作将删除该话题及其所有消息，不可撤销。
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
            <Button variant="ghost" onClick={() => setDeleteConfirmId(null)}>取消</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleteConfirmId) {
                  onDeleteTopic(deleteConfirmId)
                  setDeleteConfirmId(null)
                }
              }}
            >
              确认删除
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
