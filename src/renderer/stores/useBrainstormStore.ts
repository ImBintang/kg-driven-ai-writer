// S9: Brainstorm Zustand Store
import { create } from 'zustand'

interface BrainstormStore {
  topics: BrainstormTopic[]
  currentTopicId: string | null
  messages: BrainstormMessage[]
  templates: BrainstormTemplate[]
  currentTab: 'brainstorm' | 'qa'
  useThinking: boolean
  streaming: boolean
  streamingBuffer: string
  error: string | null

  // Topic
  loadTopics: (bookId: string) => Promise<void>
  createTopic: (bookId: string, title?: string) => Promise<BrainstormTopic | null>
  selectTopic: (bookId: string, topicId: string) => Promise<void>
  renameTopic: (bookId: string, topicId: string, title: string) => Promise<void>
  deleteTopic: (bookId: string, topicId: string) => Promise<void>

  // Message
  sendMessage: (params: {
    bookId: string
    content: string
    templateId?: string
    knowledgeEntityIds?: string[]
  }) => void
  stopStreaming: () => void
  handleChunk: (topicId: string, chunk: { content: string; finishReason: string | null }) => void
  handleDone: (topicId: string, result: { tokensUsed: number; model: string }) => void
  handleError: (topicId: string, error: string) => void

  // Template
  loadTemplates: (bookId: string) => Promise<void>
  createTemplate: (bookId: string, params: { category: string; title: string; prompt: string; placeholders: string[] }) => Promise<void>
  deleteTemplate: (bookId: string, id: string) => Promise<void>

  // Settings
  setCurrentTab: (tab: 'brainstorm' | 'qa') => void
  setUseThinking: (val: boolean) => void

  // Merge
  mergeToOutline: (bookId: string, params: { title: string; description: string; targetChapter?: number }) => Promise<void>
  mergeToEntity: (bookId: string, selectedText: string) => Promise<AgentResult | null>

  // Feedback
  giveFeedback: (bookId: string, messageId: string, fb: 1 | -1) => void

  // Export
  exportTopic: (bookId: string, topicId: string) => Promise<string>

  reset: () => void
}

export const useBrainstormStore = create<BrainstormStore>((set, get) => ({
  topics: [],
  currentTopicId: null,
  messages: [],
  templates: [],
  currentTab: 'brainstorm',
  useThinking: false,
  streaming: false,
  streamingBuffer: '',
  error: null,

  // ─── Topic ───

  loadTopics: async (bookId) => {
    try {
      const topics = await window.electronAPI.brainstorm.topics(bookId)
      set({ topics, error: null })
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  createTopic: async (bookId, title) => {
    try {
      const topic = await window.electronAPI.brainstorm.createTopic(bookId, {
        title,
        currentTab: get().currentTab,
      })
      set((state) => ({ topics: [topic, ...state.topics], error: null }))
      return topic
    } catch (err: any) {
      set({ error: err.message })
      return null
    }
  },

  selectTopic: async (bookId, topicId) => {
    try {
      const msgs = await window.electronAPI.brainstorm.messages(bookId, topicId)
      set({ currentTopicId: topicId, messages: msgs, error: null })
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  renameTopic: async (bookId, topicId, title) => {
    try {
      await window.electronAPI.brainstorm.renameTopic(bookId, topicId, { title })
      set((state) => ({
        topics: state.topics.map((t) => (t.id === topicId ? { ...t, title } : t)),
        error: null,
      }))
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  deleteTopic: async (bookId, topicId) => {
    try {
      await window.electronAPI.brainstorm.deleteTopic(bookId, topicId)
      const isCurrent = get().currentTopicId === topicId
      set((state) => ({
        topics: state.topics.filter((t) => t.id !== topicId),
        currentTopicId: isCurrent ? null : state.currentTopicId,
        messages: isCurrent ? [] : state.messages,
        error: null,
      }))
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  // ─── Message ───

  sendMessage: (params) => {
    const { currentTopicId, currentTab, useThinking, messages } = get()
    if (!currentTopicId) return

    const userMsg: BrainstormMessage = {
      id: `temp-${Date.now()}`,
      topicId: currentTopicId,
      role: 'user',
      content: params.content,
      templateId: params.templateId || null,
      knowledgeRefs: null,
      feedback: null,
      tokenCount: null,
      createdAt: new Date().toISOString(),
    }

    // 添加占位 AI 消息
    const placeholderMsg: BrainstormMessage = {
      id: `temp-ai-${Date.now()}`,
      topicId: currentTopicId,
      role: 'assistant',
      content: '',
      templateId: null,
      knowledgeRefs: null,
      feedback: null,
      tokenCount: null,
      createdAt: new Date().toISOString(),
    }

    set({
      messages: [...messages, userMsg, placeholderMsg],
      streaming: true,
      streamingBuffer: '',
      error: null,
    })

    const history = get().messages
      .filter((m) => m.role !== 'system')
      .slice(-40) // 最近 20 轮
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

    window.electronAPI.brainstorm.sendMessage({
      bookId: (window as any).__bookId__ || params.bookId,
      topicId: currentTopicId,
      content: params.content,
      tab: currentTab,
      useThinking,
      knowledgeEntityIds: params.knowledgeEntityIds,
      conversationHistory: history,
    })
  },

  stopStreaming: () => {
    const { currentTopicId } = get()
    if (currentTopicId) {
      window.electronAPI.brainstorm.stopStream(currentTopicId)
    }
    set({ streaming: false, streamingBuffer: '' })
  },

  handleChunk: (topicId, chunk) => {
    if (topicId !== get().currentTopicId) return
    set((state) => {
      const updated = [...state.messages]
      const last = updated[updated.length - 1]
      if (last && last.role === 'assistant') {
        updated[updated.length - 1] = {
          ...last,
          content: last.content + chunk.content,
        }
      }
      return { messages: updated, streamingBuffer: state.streamingBuffer + chunk.content, streaming: true }
    })
  },

  handleDone: (topicId, _result) => {
    if (topicId !== get().currentTopicId) return
    set({ streaming: false, streamingBuffer: '' })
    // 刷新 topic 列表以更新消息数
    // (简化：直接更新当前 topic 的消息数)
    set((state) => ({
      topics: state.topics.map((t) =>
        t.id === topicId ? { ...t, messageCount: t.messageCount + 2, updatedAt: new Date().toISOString() } : t,
      ),
    }))
  },

  handleError: (topicId, error) => {
    if (topicId !== get().currentTopicId) return
    set({ streaming: false, streamingBuffer: '', error })
  },

  // ─── Template ───

  loadTemplates: async (bookId) => {
    try {
      const templates = await window.electronAPI.brainstorm.templates(bookId)
      set({ templates, error: null })
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  createTemplate: async (bookId, params) => {
    try {
      const tpl = await window.electronAPI.brainstorm.createTemplate(bookId, params)
      set((state) => ({ templates: [...state.templates, tpl], error: null }))
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  deleteTemplate: async (bookId, id) => {
    try {
      await window.electronAPI.brainstorm.deleteTemplate(bookId, id)
      set((state) => ({ templates: state.templates.filter((t) => t.id !== id), error: null }))
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  // ─── Settings ───

  setCurrentTab: (tab) => set({ currentTab: tab }),
  setUseThinking: (val) => set({ useThinking: val }),

  // ─── Merge ───

  mergeToOutline: async (bookId, params) => {
    try {
      await window.electronAPI.brainstorm.mergeToOutline(bookId, params)
      set({ error: null })
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  mergeToEntity: async (bookId, selectedText) => {
    try {
      const result = await window.electronAPI.brainstorm.mergeToEntity(bookId, { selectedText })
      return result
    } catch (err: any) {
      set({ error: err.message })
      return null
    }
  },

  // ─── Feedback ───

  giveFeedback: async (bookId, messageId, fb) => {
    try {
      await window.electronAPI.brainstorm.feedback(bookId, messageId, fb)
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === messageId ? { ...m, feedback: fb } : m,
        ),
      }))
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  // ─── Export ───

  exportTopic: async (bookId, topicId) => {
    try {
      return await window.electronAPI.brainstorm.exportTopic(bookId, topicId)
    } catch (err: any) {
      set({ error: err.message })
      return ''
    }
  },

  reset: () =>
    set({
      topics: [],
      currentTopicId: null,
      messages: [],
      templates: [],
      streaming: false,
      streamingBuffer: '',
      error: null,
    }),
}))
