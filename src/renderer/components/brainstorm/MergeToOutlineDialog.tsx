// S9: MergeToOutlineDialog — 合并到大纲/实体弹窗
import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface MergeToOutlineDialogProps {
  open: boolean
  selectedText: string
  onClose: () => void
  onMergeToOutline: (params: { title: string; description: string; targetChapter?: number }) => void
  onMergeToEntity: (selectedText: string) => void
}

export function MergeToOutlineDialog({
  open,
  selectedText,
  onClose,
  onMergeToOutline,
  onMergeToEntity,
}: MergeToOutlineDialogProps) {
  const [mergeType, setMergeType] = useState<'outline' | 'entity'>('outline')
  const [title, setTitle] = useState(selectedText.slice(0, 30))
  const [targetChapter, setTargetChapter] = useState('')

  const handleConfirm = () => {
    if (mergeType === 'outline') {
      onMergeToOutline({
        title: title || selectedText.slice(0, 30),
        description: selectedText,
        targetChapter: targetChapter ? parseInt(targetChapter, 10) : undefined,
      })
    } else {
      onMergeToEntity(selectedText)
    }
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>合并到...</DialogTitle>
          <DialogDescription>
            将选中的 AI 回复内容合并到大纲或知识库
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* 合并类型选择 */}
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-body-sm cursor-pointer">
              <input
                type="radio"
                name="merge-type"
                checked={mergeType === 'outline'}
                onChange={() => setMergeType('outline')}
                className="accent-accent"
              />
              合并为大纲条目
            </label>
            <label className="flex items-center gap-2 text-body-sm cursor-pointer">
              <input
                type="radio"
                name="merge-type"
                checked={mergeType === 'entity'}
                onChange={() => setMergeType('entity')}
                className="accent-accent"
              />
              合并为新实体
            </label>
          </div>

          {mergeType === 'outline' && (
            <>
              <div>
                <label className="text-caption text-muted-foreground block mb-1">
                  标题（自动取前 30 字）
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="大纲条目标题"
                />
              </div>

              <div>
                <label className="text-caption text-muted-foreground block mb-1">
                  描述
                </label>
                <div className="p-2 rounded bg-muted text-body-sm text-muted-foreground max-h-24 overflow-y-auto whitespace-pre-wrap">
                  {selectedText}
                </div>
              </div>

              <div>
                <label className="text-caption text-muted-foreground block mb-1">
                  目标章节（可选）
                </label>
                <Input
                  type="number"
                  min={1}
                  value={targetChapter}
                  onChange={(e) => setTargetChapter(e.target.value)}
                  placeholder="留空表示不指定"
                />
              </div>
            </>
          )}

          {mergeType === 'entity' && (
            <div>
              <p className="text-body-sm text-muted-foreground">
                将使用 AI（Flash 模型）从所选文本中提取实体信息，并预填实体编辑弹窗供你确认。
              </p>
              <div className="mt-2 p-2 rounded bg-muted text-body-sm text-muted-foreground max-h-24 overflow-y-auto whitespace-pre-wrap">
                {selectedText}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-border">
          <Button variant="ghost" onClick={onClose}>取消</Button>
          <Button onClick={handleConfirm}>确认</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
