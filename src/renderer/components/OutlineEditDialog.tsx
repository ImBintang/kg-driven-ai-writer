import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { OUTLINE_STATUS_LABELS } from '@/types/plot'

interface OutlineEditDialogProps {
  open: boolean
  outline?: OutlineDraft | null
  maxChapterNumber?: number
  onClose: () => void
  onSaved: (params: CreateOutlineParams | UpdateOutlineParams) => void
}

export function OutlineEditDialog({
  open,
  outline,
  onClose,
  onSaved,
}: OutlineEditDialogProps) {
  const isNew = !outline
  const [title, setTitle] = useState(outline?.title || '')
  const [description, setDescription] = useState(outline?.description || '')
  const [targetChapter, setTargetChapter] = useState(
    outline?.targetChapter?.toString() || ''
  )
  const [status, setStatus] = useState(outline?.status || 'planned')
  const [saving, setSaving] = useState(false)

  // 重置表单
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      onClose()
    }
  }

  // 打开时重设表单
  if (open && title === '' && outline) {
    setTitle(outline.title)
    setDescription(outline.description || '')
    setTargetChapter(outline.targetChapter?.toString() || '')
    setStatus(outline.status)
  }

  const handleSave = async () => {
    if (!title.trim()) return
    setSaving(true)
    try {
      const params: any = {
        title: title.trim(),
        description: description.trim() || undefined,
        status: status as OutlineDraft['status'],
      }
      if (targetChapter && !isNaN(Number(targetChapter))) {
        params.targetChapter = Number(targetChapter)
      }
      await onSaved(params)
      // 新建时重置表单
      if (isNew) {
        setTitle('')
        setDescription('')
        setTargetChapter('')
        setStatus('planned')
      }
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isNew ? '新建大纲' : '编辑大纲'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div>
            <label className="text-sm font-medium text-foreground mb-1.5 block">
              标题 <span className="text-destructive">*</span>
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="输入大纲标题"
              className="w-full"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-foreground mb-1.5 block">
              描述
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="描述大纲的剧情走向、关键场景..."
              className="w-full"
              rows={4}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">
                目标章节
              </label>
              <Input
                type="number"
                min={1}
                value={targetChapter}
                onChange={(e) => setTargetChapter(e.target.value)}
                placeholder="可选"
                className="w-full"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">
                状态
              </label>
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full"
              >
                {Object.entries(OUTLINE_STATUS_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-border">
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button onClick={handleSave} disabled={!title.trim() || saving}>
            {saving ? '保存中...' : '保存'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
