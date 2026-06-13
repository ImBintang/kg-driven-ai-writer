// S9: TemplateSelector — 模板选择面板
import { useState } from 'react'
import {
  FileText,
  Plus,
  Trash2,
  Download,
  Upload,
  ChevronDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface TemplateSelectorProps {
  templates: BrainstormTemplate[]
  onSelect: (template: BrainstormTemplate, resolvedText: string) => void
  onCreateCustom: () => void
  onDeleteTemplate: (id: string) => void
  onExportTemplate: (template: BrainstormTemplate) => void
  onImportTemplate: () => void
}

export function TemplateSelector({
  templates,
  onSelect,
  onCreateCustom,
  onDeleteTemplate,
  onExportTemplate,
  onImportTemplate,
}: TemplateSelectorProps) {
  const [open, setOpen] = useState(false)
  const [selectedTpl, setSelectedTpl] = useState<BrainstormTemplate | null>(null)
  const [placeholderValues, setPlaceholderValues] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState('')

  const handlePick = (tpl: BrainstormTemplate) => {
    setSelectedTpl(tpl)
    setPlaceholderValues({})
    setPreview(tpl.prompt)
  }

  const handlePlaceholderChange = (key: string, value: string) => {
    const newValues = { ...placeholderValues, [key]: value }
    setPlaceholderValues(newValues)
    if (selectedTpl) {
      const resolved = selectedTpl.prompt.replace(
        /\{(\w+)\}/g,
        (_, k) => newValues[k] || `{${k}}`,
      )
      setPreview(resolved)
    }
  }

  const handleSend = () => {
    if (selectedTpl) {
      onSelect(selectedTpl, preview)
      setOpen(false)
      setSelectedTpl(null)
      setPlaceholderValues({})
    }
  }

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(!open)}
        className="gap-1"
      >
        <FileText className="h-4 w-4" />
        模板
        <ChevronDown className="h-3 w-3" />
      </Button>

      {open && (
        <div className="absolute bottom-full left-0 mb-2 w-96 bg-card border border-border rounded-lg shadow-lg z-50">
          <div className="p-3 border-b border-border flex items-center justify-between">
            <span className="text-body-sm font-medium text-foreground">选择模板</span>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" className="text-xs" onClick={onImportTemplate}>
                <Upload className="h-3 w-3 mr-1" />导入
              </Button>
              <Button variant="ghost" size="sm" className="text-xs" onClick={onCreateCustom}>
                <Plus className="h-3 w-3 mr-1" />自定义
              </Button>
            </div>
          </div>

          {!selectedTpl ? (
            <div className="max-h-64 overflow-y-auto p-2 space-y-1">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => handlePick(tpl)}
                  className="w-full text-left px-3 py-2 rounded-md hover:bg-muted transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-body-sm font-medium text-foreground">
                      {tpl.title}
                    </span>
                    <span className="text-caption text-muted-foreground">
                      {tpl.category}
                    </span>
                  </div>
                  <p className="text-caption text-muted-foreground mt-1 truncate">
                    {tpl.prompt.slice(0, 60)}…
                  </p>
                  <div className="flex items-center gap-1 mt-1">
                    {tpl.placeholders.map((ph) => (
                      <span
                        key={ph}
                        className="text-xs px-1.5 py-0.5 bg-muted rounded text-muted-foreground"
                      >
                        {`{${ph}}`}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-body-sm font-medium">{selectedTpl.title}</span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs"
                    onClick={() => onExportTemplate(selectedTpl)}
                  >
                    <Download className="h-3 w-3 mr-1" />
                    导出
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-red-500"
                    onClick={() => {
                      if (confirm('删除此模板？')) {
                        onDeleteTemplate(selectedTpl.id)
                        setSelectedTpl(null)
                      }
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>

              {/* 占位符输入 */}
              {selectedTpl.placeholders.length > 0 && (
                <div className="space-y-2">
                  {selectedTpl.placeholders.map((ph) => (
                    <div key={ph}>
                      <label className="text-caption text-muted-foreground block mb-0.5">
                        {ph}
                      </label>
                      <Input
                        value={placeholderValues[ph] || ''}
                        onChange={(e) => handlePlaceholderChange(ph, e.target.value)}
                        placeholder={`输入 ${ph}...`}
                        className="text-sm"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* 预览 */}
              <div className="p-2 rounded bg-muted text-body-sm text-foreground whitespace-pre-wrap max-h-40 overflow-y-auto">
                {preview}
              </div>

              <div className="flex items-center justify-between">
                <Button variant="ghost" size="sm" onClick={() => setSelectedTpl(null)}>
                  返回
                </Button>
                <Button size="sm" onClick={handleSend}>
                  发送
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
