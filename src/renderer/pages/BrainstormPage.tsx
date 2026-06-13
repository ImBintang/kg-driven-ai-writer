import { useEffect, useState, useRef } from 'react'
import { Lightbulb, Send, LoaderCircle, AlertTriangle, Brain, Search } from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Button } from '@/components/ui/button'
import { useBookStore } from '@/stores/useBookStore'
import { useBrainstormStore } from '@/stores/useBrainstormStore'
import { useKnowledgeStore } from '@/stores/useKnowledgeStore'
import { TopicSidebar } from '@/components/brainstorm/TopicSidebar'
import { ChatBubble } from '@/components/brainstorm/ChatBubble'
import { TemplateSelector } from '@/components/brainstorm/TemplateSelector'
import { MergeToOutlineDialog } from '@/components/brainstorm/MergeToOutlineDialog'
import { toast } from 'sonner'

export function BrainstormPage() {
  const currentBookId = useBookStore((s) => s.currentBookId)
  const currentBook = useBookStore((s) => s.currentBook)

  const {
    topics,
    currentTopicId,
    messages,
    templates,
    currentTab,
    useThinking,
    streaming,
    error,
    loadTopics,
    createTopic,
    selectTopic,
    renameTopic,
    deleteTopic,
    sendMessage,
    stopStreaming,
    handleChunk,
    handleDone,
    handleError,
    loadTemplates,
    createTemplate,
    deleteTemplate,
    setCurrentTab,
    setUseThinking,
    mergeToOutline,
    mergeToEntity,
    giveFeedback,
  } = useBrainstormStore()

  const knowledgeStore = useKnowledgeStore()

  const [inputText, setInputText] = useState('')
  const [mergeOpen, setMergeOpen] = useState(false)
  const [mergeText, setMergeText] = useState('')
  const [qaResults, setQaResults] = useState<Array<{ entity: KnowledgeEntry; checked: boolean }>>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const hasBook = currentBookId !== null && currentBook !== null

  // 加载数据
  useEffect(() => {
    if (!currentBookId) return
    loadTopics(currentBookId)
    loadTemplates(currentBookId)
  }, [currentBookId, loadTopics, loadTemplates])

  // 订阅 SSE 事件
  useEffect(() => {
    const unsubChunk = window.electronAPI.on('brainstorm:chunk', (data: any) => {
      handleChunk(data.topicId, data)
    })
    const unsubDone = window.electronAPI.on('brainstorm:done', (data: any) => {
      handleDone(data.topicId, data)
    })
    const unsubError = window.electronAPI.on('brainstorm:error', (data: any) => {
      handleError(data.topicId, data.error)
    })
    return () => {
      unsubChunk()
      unsubDone()
      unsubError()
    }
  }, [handleChunk, handleDone, handleError])

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streaming])

  // QA Tab: FTS5 检索
  useEffect(() => {
    if (currentTab !== 'qa' || !currentBookId || !inputText) {
      setQaResults([])
      return
    }
    const timer = setTimeout(async () => {
      try {
        const results = await window.electronAPI.search.fts5(currentBookId, inputText)
        setQaResults(
          results.slice(0, 5).map((r) => ({
            entity: r.entity,
            checked: true,
          })),
        )
      } catch {
        setQaResults([])
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [inputText, currentTab, currentBookId])

  // ─── 操作函数 ───

  const handleCreateTopic = async () => {
    if (!currentBookId) return
    const topic = await createTopic(currentBookId)
    if (topic) {
      await selectTopic(currentBookId, topic.id)
    }
  }

  const handleSelectTopic = async (id: string) => {
    if (!currentBookId) return
    await selectTopic(currentBookId, id)
  }

  const handleDeleteTopicWrapper = async (id: string) => {
    if (!currentBookId) return
    await deleteTopic(currentBookId, id)
  }

  const handleRenameTopic = async (id: string, title: string) => {
    if (!currentBookId) return
    await renameTopic(currentBookId, id, title)
  }

  const handleExportTopic = async (id: string) => {
    if (!currentBookId) return
    const { exportTopic } = useBrainstormStore.getState()
    const md = await exportTopic(currentBookId, id)
    if (md) {
      navigator.clipboard.writeText(md).then(() => {
        toast.success('对话已复制到剪贴板')
      })
    }
  }

  const handleSend = async () => {
    if (!currentBookId || !currentTopicId || !inputText.trim() || streaming) return

    const text = inputText.trim()
    setInputText('')

    const selectedEntities = qaResults.filter((r) => r.checked).map((r) => r.entity.id)

    sendMessage({
      bookId: currentBookId,
      content: text,
      knowledgeEntityIds: selectedEntities.length > 0 ? selectedEntities : undefined,
    })
    setQaResults([])
  }

  const handleTemplateSelect = (tpl: BrainstormTemplate, resolvedText: string) => {
    setInputText(resolvedText)
    // 自动发送
    setTimeout(() => {
      if (!currentBookId || !currentTopicId || streaming) return
      sendMessage({ bookId: currentBookId, content: resolvedText })
    }, 100)
  }

  const handleMergeText = (text: string) => {
    setMergeText(text)
    setMergeOpen(true)
  }

  const handleMergeToOutlineWrapper = async (params: { title: string; description: string; targetChapter?: number }) => {
    if (!currentBookId) return
    try {
      await mergeToOutline(currentBookId, params)
      toast.success('已合并到大纲')
    } catch {
      toast.error('合并失败')
    }
  }

  const handleMergeToEntityWrapper = async (selectedText: string) => {
    if (!currentBookId) return
    try {
      const result = await mergeToEntity(currentBookId, selectedText)
      if (result?.success) {
        toast.success('实体已创建')
      } else {
        toast.error(result?.error || '实体提取失败')
      }
    } catch {
      toast.error('合并失败')
    }
  }

  const handleFeedback = (messageId: string, fb: 1 | -1) => {
    if (!currentBookId) return
    giveFeedback(currentBookId, messageId, fb)
  }

  const handleCreateTemplate = async () => {
    if (!currentBookId) return
    const title = prompt('模板名称：')
    if (!title) return
    const category = prompt('分类（创作脑暴 / 知识问答）：', '自定义') || '自定义'
    const promptText = prompt('模板内容（使用 {placeholder} 作为占位符）：')
    if (!promptText) return
    const placeholders = [...promptText.matchAll(/\{(\w+)\}/g)].map((m) => m[1])
    await createTemplate(currentBookId, { category, title, prompt: promptText, placeholders })
    toast.success('模板已创建')
  }

  const handleExportTemplate = async (template: BrainstormTemplate) => {
    if (!currentBookId) return
    try {
      const json = await window.electronAPI.brainstorm.exportTemplate(currentBookId, template)
      navigator.clipboard.writeText(json).then(() => {
        toast.success('模板 JSON 已复制到剪贴板')
      })
    } catch {
      toast.error('导出失败')
    }
  }

  const handleImportTemplate = async () => {
    if (!currentBookId) return
    const json = prompt('粘贴模板 JSON：')
    if (!json) return
    try {
      await window.electronAPI.brainstorm.importTemplate(currentBookId, json)
      await loadTemplates(currentBookId)
      toast.success('模板已导入')
    } catch (err: any) {
      toast.error('导入失败: ' + (err.message || '未知错误'))
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  // 无书
  if (!hasBook) {
    return (
      <ErrorBoundary>
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-4 max-w-md">
            <Lightbulb className="h-16 w-16 text-muted-foreground mx-auto" />
            <h2 className="text-h2 font-display text-foreground">构思讨论</h2>
            <p className="text-body text-muted-foreground">
              请先创建或选择一本书籍，然后在此与 AI 进行创作脑暴和知识问答。
            </p>
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      <div className="h-full flex flex-col">
        <div className="flex flex-1 min-h-0">
          {/* 话题侧边栏 */}
          <TopicSidebar
            topics={topics}
            currentTopicId={currentTopicId}
            onSelectTopic={handleSelectTopic}
            onCreateTopic={handleCreateTopic}
            onDeleteTopic={handleDeleteTopicWrapper}
            onRenameTopic={handleRenameTopic}
            onExportTopic={handleExportTopic}
          />

          {/* 主内容区 */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* 顶部工具栏 */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-border">
              <div className="flex items-center gap-2">
                {/* Tab 切换 */}
                <div className="flex items-center rounded-md border border-border overflow-hidden">
                  <button
                    onClick={() => setCurrentTab('brainstorm')}
                    className={`px-3 py-1.5 text-body-sm transition-colors ${
                      currentTab === 'brainstorm'
                        ? 'bg-accent text-white'
                        : 'text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    <Lightbulb className="h-3.5 w-3.5 inline mr-1" />
                    创作脑暴
                  </button>
                  <button
                    onClick={() => setCurrentTab('qa')}
                    className={`px-3 py-1.5 text-body-sm transition-colors ${
                      currentTab === 'qa'
                        ? 'bg-accent text-white'
                        : 'text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    <Search className="h-3.5 w-3.5 inline mr-1" />
                    知识问答
                  </button>
                </div>

                {/* Thinking 切换 */}
                <label className="flex items-center gap-1.5 text-body-sm text-muted-foreground cursor-pointer ml-2">
                  <input
                    type="checkbox"
                    checked={useThinking}
                    onChange={(e) => setUseThinking(e.target.checked)}
                    className="accent-accent"
                  />
                  <Brain className="h-3.5 w-3.5" />
                  Thinking
                </label>
              </div>

              {currentTopicId && (
                <span className="text-caption text-muted-foreground">
                  {streaming ? '正在生成...' : '就绪'}
                </span>
              )}
            </div>

            {!currentTopicId ? (
              /* 无选中话题 */
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center space-y-4">
                  <Lightbulb className="h-12 w-12 text-muted-foreground mx-auto" />
                  <p className="text-body text-muted-foreground">
                    选择一个话题，或创建新话题开始构思
                  </p>
                  <Button onClick={handleCreateTopic}>
                    创建新话题
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {/* 对话区 */}
                <div className="flex-1 overflow-y-auto px-4 py-6 space-y-2">
                  {error && (
                    <div className="flex items-center gap-2 p-3 rounded-md bg-red-50 text-red-700 text-body-sm mb-4">
                      <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                      {error}
                    </div>
                  )}

                  {messages.length === 0 && (
                    <div className="flex items-center justify-center h-full">
                      <div className="text-center space-y-3">
                        <Lightbulb className="h-10 w-10 text-muted-foreground mx-auto" />
                        <p className="text-body text-muted-foreground">
                          开始你的构思对话吧
                        </p>
                        <p className="text-caption text-muted-foreground">
                          提示：选择下方模板快速开始，或直接输入问题
                        </p>
                      </div>
                    </div>
                  )}

                  {messages.map((msg) => (
                    <ChatBubble
                      key={msg.id}
                      message={msg}
                      isStreaming={streaming && msg.role === 'assistant' && msg === messages[messages.length - 1]}
                      onMergeText={handleMergeText}
                      onFeedback={handleFeedback}
                    />
                  ))}

                  {streaming && (
                    <div className="flex items-center gap-2 text-caption text-muted-foreground px-1">
                      <LoaderCircle className="h-3 w-3 animate-spin" />
                      生成中...
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* QA 实体选择器 */}
                {currentTab === 'qa' && qaResults.length > 0 && (
                  <div className="px-4 py-2 border-t border-border bg-muted/50">
                    <p className="text-caption text-muted-foreground mb-1.5">
                      将注入以下实体上下文（取消勾选不注入）：
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {qaResults.map((r) => (
                        <label
                          key={r.entity.id}
                          className="flex items-center gap-1.5 text-body-sm bg-card border border-border rounded-full px-3 py-1 cursor-pointer hover:bg-muted transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={r.checked}
                            onChange={() => {
                              setQaResults((prev) =>
                                prev.map((qr) =>
                                  qr.entity.id === r.entity.id
                                    ? { ...qr, checked: !qr.checked }
                                    : qr,
                                ),
                              )
                            }}
                            className="accent-accent"
                          />
                          <span>{r.entity.entityName}</span>
                          <span className="text-caption text-muted-foreground">
                            ({r.entity.entityType || '其他'})
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {/* 输入区 */}
                <div className="p-4 border-t border-border">
                  <div className="flex items-end gap-2">
                    <TemplateSelector
                      templates={templates}
                      onSelect={handleTemplateSelect}
                      onCreateCustom={handleCreateTemplate}
                      onDeleteTemplate={(id) => {
                        if (!currentBookId) return
                        deleteTemplate(currentBookId, id)
                      }}
                      onExportTemplate={handleExportTemplate}
                      onImportTemplate={handleImportTemplate}
                    />

                    <div className="flex-1">
                      <textarea
                        ref={inputRef}
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={
                          currentTab === 'brainstorm'
                            ? '输入创作问题，Shift+Enter 换行，Enter 发送...'
                            : '输入问题，AI 将基于已有设定回答...'
                        }
                        rows={2}
                        disabled={streaming}
                        className="w-full px-3 py-2 rounded-md border border-border bg-card text-foreground text-body-sm resize-none focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
                      />
                    </div>

                    {streaming ? (
                      <Button variant="danger" onClick={stopStreaming}>
                        停止
                      </Button>
                    ) : (
                      <Button
                        onClick={handleSend}
                        disabled={!inputText.trim()}
                        className="gap-2"
                      >
                        <Send className="h-4 w-4" />
                        发送
                      </Button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 合并到大纲弹窗 */}
      <MergeToOutlineDialog
        open={mergeOpen}
        selectedText={mergeText}
        onClose={() => setMergeOpen(false)}
        onMergeToOutline={handleMergeToOutlineWrapper}
        onMergeToEntity={handleMergeToEntityWrapper}
      />
    </ErrorBoundary>
  )
}
