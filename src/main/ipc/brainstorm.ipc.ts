// S9: Brainstorm IPC 通道
import { ipcMain } from 'electron'
import { brainstormService } from '../services/brainstorm.service'
import { knowledgeService } from '../services/knowledge.service'
import { outlineService } from '../services/outline.service'
import { BrainstormAgent } from '../agents/brainstorm'
import type { ChatMessage } from '../lib/llm-client'

// 流式控制
const activeStreams = new Map<string, AbortController>()

export function registerBrainstormIpc(): void {
  // ─── Topic ───

  ipcMain.handle('brainstorm:topics', (_event, bookId: string) => {
    return brainstormService.listTopics(bookId)
  })

  ipcMain.handle('brainstorm:create-topic', (_event, bookId: string, params: { title?: string; currentTab?: string }) => {
    return brainstormService.createTopic(bookId, params)
  })

  ipcMain.handle('brainstorm:rename-topic', (_event, bookId: string, id: string, params: { title?: string }) => {
    return brainstormService.updateTopic(bookId, id, params)
  })

  ipcMain.handle('brainstorm:delete-topic', (_event, bookId: string, id: string) => {
    brainstormService.deleteTopic(bookId, id)
  })

  // ─── Message ───

  ipcMain.handle('brainstorm:messages', (_event, bookId: string, topicId: string) => {
    return brainstormService.listMessages(bookId, topicId)
  })

  // SSE 流式 send
  ipcMain.on('brainstorm:send-message', (event, params: {
    bookId: string
    topicId: string
    content: string
    tab: string
    useThinking?: boolean
    knowledgeEntityIds?: string[]
    conversationHistory?: ChatMessage[]
  }) => {
    const { bookId, topicId, content, tab, useThinking, conversationHistory } = params

    // 启动流处理
    const agent = new BrainstormAgent()

    // 保存用户消息
    brainstormService.addMessage(bookId, { topicId, role: 'user', content })

    // 构造消息
    const messages: ChatMessage[] = []

    // system prompt
    let systemPrompt = agent.buildSystemPrompt({
      bookId,
      entityTypes: ['角色', '地点', '功法', '法宝', '丹药', '符箓', '阵法'],
    })

    // 知识问答 Tab：注入实体上下文
    if (tab === 'qa' && params.knowledgeEntityIds && params.knowledgeEntityIds.length > 0) {
      const entities = params.knowledgeEntityIds
        .map((eid) => knowledgeService.getById(bookId, eid))
        .filter(Boolean)
      if (entities.length > 0) {
        const ctx = entities
          .map(
            (e) =>
              `- ${e!.entityName}（${e!.entityType || '未知类型'}）：${Object.entries(e!.attributes)
                .map(([k, v]) => `${k}=${v}`)
                .join('，')}，来源：第${e!.validFromChapter}-${e!.validToChapter || '当前'}章`,
          )
          .join('\n')
        systemPrompt += `\n\n以下是你小说中已有的设定（基于已写章节）：\n${ctx}\n在回答问题时，请优先基于以上设定。如果设定中不存在相关信息，请明确说明。`
      }
    }

    messages.push({ role: 'system', content: systemPrompt })

    // 注入对话历史
    if (conversationHistory && conversationHistory.length > 0) {
      messages.push(...conversationHistory)
    }

    // 添加当前用户消息
    messages.push({ role: 'user', content })

    // 创建 AbortController
    const controller = new AbortController()
    activeStreams.set(topicId, controller)

    let fullResponse = ''

    agent
      .streamChat(messages, (chunk) => {
        fullResponse += chunk.content
        event.sender.send('brainstorm:chunk', {
          topicId,
          content: chunk.content,
          finishReason: chunk.finishReason,
        })
      }, { useThinking })
      .then((result) => {
        // 保存 AI 消息
        brainstormService.addMessage(bookId, {
          topicId,
          role: 'assistant',
          content: fullResponse,
          tokenCount: result.tokensUsed,
        })
        event.sender.send('brainstorm:done', {
          topicId,
          tokensUsed: result.tokensUsed,
          model: result.model,
        })
        activeStreams.delete(topicId)
      })
      .catch((err) => {
        event.sender.send('brainstorm:error', {
          topicId,
          error: err instanceof Error ? err.message : '流式输出失败',
        })
        activeStreams.delete(topicId)
      })
  })

  ipcMain.on('brainstorm:stop-stream', (_event, topicId: string) => {
    const controller = activeStreams.get(topicId)
    if (controller) {
      controller.abort()
      activeStreams.delete(topicId)
    }
  })

  // ─── Feedback ───

  ipcMain.handle('brainstorm:feedback', (_event, bookId: string, messageId: string, feedback: 1 | -1) => {
    brainstormService.updateFeedback(bookId, messageId, feedback)
  })

  // ─── Template ───

  ipcMain.handle('brainstorm:templates', (_event, bookId: string) => {
    return brainstormService.listTemplates(bookId)
  })

  ipcMain.handle('brainstorm:create-template', (_event, bookId: string, params: {
    category: string; title: string; prompt: string; placeholders: string[]
  }) => {
    return brainstormService.createTemplate(bookId, params)
  })

  ipcMain.handle('brainstorm:delete-template', (_event, bookId: string, id: string) => {
    brainstormService.deleteTemplate(bookId, id)
  })

  ipcMain.handle('brainstorm:export-template', (_event, _bookId: string, template: {
    category: string; title: string; prompt: string; placeholders: string[]
  }) => {
    return brainstormService.exportTemplate({
      ...template,
      id: '',
      sortOrder: 0,
      createdAt: '',
    })
  })

  ipcMain.handle('brainstorm:import-template', (_event, bookId: string, json: string) => {
    return brainstormService.importTemplate(bookId, json)
  })

  // ─── Export ───

  ipcMain.handle('brainstorm:export-topic', (_event, bookId: string, topicId: string) => {
    return brainstormService.exportTopicToMarkdown(bookId, topicId)
  })

  // ─── Merge ───

  ipcMain.handle('brainstorm:merge-to-outline', (_event, bookId: string, params: {
    title: string
    description: string
    targetChapter?: number
  }) => {
    return outlineService.create(bookId, {
      title: params.title,
      description: params.description,
      targetChapter: params.targetChapter,
    })
  })

  ipcMain.handle('brainstorm:merge-to-entity', async (_event, bookId: string, params: {
    selectedText: string
  }) => {
    // 调用 EntityExtractionAgent (Flash) 解析选中文本 → 预填实体数据
    const { EntityExtractionAgent } = await import('../agents/entity-extraction')
    const agent = new EntityExtractionAgent()
    const entityTypes = ['角色', '地点', '功法', '法宝', '丹药', '符箓', '阵法']

    const context = {
      chapterContents: [params.selectedText],
      entityTypes,
      existingEntities: knowledgeService.getExistingSummaries(bookId),
    }

    const result = await agent.run(context)
    return result
  })
}
