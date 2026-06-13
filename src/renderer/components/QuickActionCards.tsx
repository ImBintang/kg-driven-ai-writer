import { useNavigate } from 'react-router-dom'
import { PenLine, Plus, Upload } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface QuickActionCardsProps {
  hasBook: boolean
  hasChapters: boolean
  latestChapterNumber?: number
}

export function QuickActionCards({
  hasBook,
  hasChapters,
  latestChapterNumber,
}: QuickActionCardsProps) {
  const navigate = useNavigate()

  const cards = [
    {
      title: '继续写作',
      description: hasChapters
        ? `继续写第 ${latestChapterNumber} 章`
        : '从上次位置继续',
      icon: PenLine,
      disabled: !hasBook,
      onClick: () => navigate('/writing'),
    },
    {
      title: '新建书籍',
      description: '开始新的创作旅程',
      icon: Plus,
      disabled: false,
      onClick: () => {
        // 由父组件通过 BookSwitcher 处理
        // 这里不做实现，交给 BookSwitcher
      },
    },
    {
      title: '导入 TXT',
      description: '批量导入已有章节',
      icon: Upload,
      disabled: !hasBook,
      onClick: () => navigate('/chapters'), // S7: 激活，跳转到章节管理页
    },
  ]

  return (
    <div className="grid grid-cols-3 gap-6">
      {cards.map((card) => (
        <Card
          key={card.title}
          hoverable={!card.disabled}
          decorated
          className={cn(
            'cursor-pointer p-6',
            card.disabled && 'opacity-50 cursor-not-allowed',
          )}
          onClick={card.disabled ? undefined : card.onClick}
        >
          <card.icon className="h-8 w-8 text-accent mb-4" />
          <h3 className="text-h3 font-display text-foreground">{card.title}</h3>
          <p className="mt-2 text-body-sm text-muted-foreground">
            {card.description}
          </p>
        </Card>
      ))}
    </div>
  )
}
