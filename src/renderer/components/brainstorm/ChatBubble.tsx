// S9: ChatBubble — 消息气泡组件
import { ThumbsUp, ThumbsDown, GitMerge } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ChatBubbleProps {
  message: BrainstormMessage
  isStreaming?: boolean
  onMergeText?: (text: string) => void
  onFeedback?: (id: string, fb: 1 | -1) => void
}

export function ChatBubble({ message, isStreaming, onMergeText, onFeedback }: ChatBubbleProps) {
  const isUser = message.role === 'user'
  const isAI = message.role === 'assistant'

  return (
    <div className={cn('flex mb-4', isUser ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[75%] rounded-lg px-4 py-3 space-y-2',
          isUser && 'bg-muted text-foreground',
          isAI && 'bg-card border border-border border-l-[3px] border-l-accent text-foreground shadow-sm',
        )}
      >
        {/* 角色标签 */}
        <div className="text-caption text-muted-foreground font-medium">
          {isUser ? '我' : 'AI 助手'}
          {isStreaming && (
            <span className="inline-block w-2 h-4 bg-accent ml-1 animate-pulse" />
          )}
        </div>

        {/* 内容 — 简单 Markdown 渲染 */}
        <div className="text-body-sm whitespace-pre-wrap leading-relaxed">
          {message.content || (isStreaming ? '思考中……' : '')}
        </div>

        {/* 时间戳 */}
        {message.createdAt && !isStreaming && (
          <div className="text-caption text-muted-foreground">
            {new Date(message.createdAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
          </div>
        )}

        {/* 操作按钮 (仅 AI) */}
        {isAI && message.content && !isStreaming && (
          <div className="flex items-center gap-1 pt-1 border-t border-border">
            {onMergeText && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground hover:text-accent"
                onClick={() => onMergeText(message.content)}
              >
                <GitMerge className="h-3 w-3 mr-1" />
                合并到大纲
              </Button>
            )}
            {onFeedback && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    'text-xs',
                    message.feedback === 1 ? 'text-green-600' : 'text-muted-foreground hover:text-green-600',
                  )}
                  onClick={() => onFeedback(message.id, 1)}
                >
                  <ThumbsUp className="h-3 w-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    'text-xs',
                    message.feedback === -1 ? 'text-red-600' : 'text-muted-foreground hover:text-red-600',
                  )}
                  onClick={() => onFeedback(message.id, -1)}
                >
                  <ThumbsDown className="h-3 w-3" />
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
