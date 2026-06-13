import { contextBridge, ipcRenderer } from 'electron'

const electronAPI = {
  // ─── 书籍管理 ───
  book: {
    create: (params: any) => ipcRenderer.invoke('book:create', params),
    list: () => ipcRenderer.invoke('book:list'),
    getById: (id: string) => ipcRenderer.invoke('book:get-by-id', id),
    update: (id: string, params: any) => ipcRenderer.invoke('book:update', id, params),
    delete: (id: string) => ipcRenderer.invoke('book:delete', id),
    getStats: (bookId: string) => ipcRenderer.invoke('book:stats', bookId),
    export: (bookId: string) => ipcRenderer.invoke('book:export', bookId),
    import: () => ipcRenderer.invoke('book:import'),
  },

  // ─── 待办事项 ───
  todos: {
    listByBook: (bookId: string) => ipcRenderer.invoke('todos:list-by-book', bookId),
    create: (bookId: string, data: any) => ipcRenderer.invoke('todos:create', bookId, data),
    update: (bookId: string, id: string, data: any) => ipcRenderer.invoke('todos:update', bookId, id, data),
    delete: (bookId: string, id: string) => ipcRenderer.invoke('todos:delete', bookId, id),
    reorder: (bookId: string, orderedIds: string[]) => ipcRenderer.invoke('todos:reorder', bookId, orderedIds),
  },

  // ─── 最近动态 ───
  recentActivities: {
    listByBook: (bookId: string, limit?: number) => ipcRenderer.invoke('recent-activities:list-by-book', bookId, limit ?? 10),
    create: (bookId: string, data: any) => ipcRenderer.invoke('recent-activities:create', bookId, data),
  },

  // ─── 系统 ───
  system: {
    selectDirectory: () => ipcRenderer.invoke('system:select-directory'),
    selectTxtFiles: () => ipcRenderer.invoke('system:select-txt-files'),
    getAppVersion: () => ipcRenderer.invoke('system:get-app-version'),
    getDataPath: () => ipcRenderer.invoke('system:get-data-path'),
    getFontsPath: () => ipcRenderer.invoke('system:get-fonts-path'),
    setDataPath: (newPath: string) => ipcRenderer.invoke('system:set-data-path', newPath),
  },

  // ─── 知识库 ───
  knowledge: {
    list: (bookId: string, filters?: any) => ipcRenderer.invoke('knowledge:list', bookId, filters),
    getById: (bookId: string, id: string) => ipcRenderer.invoke('knowledge:get-by-id', bookId, id),
    getByName: (bookId: string, name: string) => ipcRenderer.invoke('knowledge:get-by-name', bookId, name),
    update: (bookId: string, id: string, data: any) => ipcRenderer.invoke('knowledge:update', bookId, id, data),
    delete: (bookId: string, id: string) => ipcRenderer.invoke('knowledge:delete', bookId, id),
    extract: (bookId: string, params: any) => ipcRenderer.invoke('knowledge:extract', bookId, params),
    batchUpsert: (bookId: string, params: any) => ipcRenderer.invoke('knowledge:batch-upsert', bookId, params),
    detectConflicts: (bookId: string, params: any) => ipcRenderer.invoke('knowledge:detect-conflicts', bookId, params),
    resolveConflicts: (bookId: string, params: any) => ipcRenderer.invoke('knowledge:resolve-conflicts', bookId, params),
    stats: (bookId: string) => ipcRenderer.invoke('knowledge:stats', bookId),
    grep: (bookId: string, query: string) => ipcRenderer.invoke('knowledge:grep', bookId, query),
    listExpired: (bookId: string) => ipcRenderer.invoke('knowledge:list-expired', bookId),
    purgeExpired: (bookId: string, beforeChapter: number) => ipcRenderer.invoke('knowledge:purge-expired', bookId, beforeChapter),
    purgeSingle: (bookId: string, id: string) => ipcRenderer.invoke('knowledge:purge-single', bookId, id),
    addAlias: (bookId: string, aliasName: string, primaryEntityId: string) =>
      ipcRenderer.invoke('knowledge:add-alias', bookId, aliasName, primaryEntityId),
    removeAlias: (bookId: string, aliasName: string) =>
      ipcRenderer.invoke('knowledge:remove-alias', bookId, aliasName),
    listAliases: (bookId: string, primaryEntityId: string) =>
      ipcRenderer.invoke('knowledge:list-aliases', bookId, primaryEntityId),
  },

  // ─── 情节管理 ───
  plot: {
    list: (bookId: string, filters?: any) => ipcRenderer.invoke('plot:list', bookId, filters),
    getById: (bookId: string, id: string) => ipcRenderer.invoke('plot:get-by-id', bookId, id),
    create: (bookId: string, data: any) => ipcRenderer.invoke('plot:create', bookId, data),
    update: (bookId: string, id: string, data: any) => ipcRenderer.invoke('plot:update', bookId, id, data),
    delete: (bookId: string, id: string) => ipcRenderer.invoke('plot:delete', bookId, id),
    extract: (bookId: string, params: any) => ipcRenderer.invoke('plot:extract', bookId, params),
    checkOverlap: (bookId: string, chapterFrom: number, chapterTo: number, excludePlotId?: string) =>
      ipcRenderer.invoke('plot:check-overlap', bookId, chapterFrom, chapterTo, excludePlotId),
    batchCreate: (bookId: string, params: any) => ipcRenderer.invoke('plot:batch-create', bookId, params),
  },

  // ─── 大纲管理 ───
  outline: {
    list: (bookId: string) => ipcRenderer.invoke('outline:list', bookId),
    getById: (bookId: string, id: string) => ipcRenderer.invoke('outline:get-by-id', bookId, id),
    create: (bookId: string, data: any) => ipcRenderer.invoke('outline:create', bookId, data),
    update: (bookId: string, id: string, data: any) => ipcRenderer.invoke('outline:update', bookId, id, data),
    delete: (bookId: string, id: string) => ipcRenderer.invoke('outline:delete', bookId, id),
    reorder: (bookId: string, orderedItems: any[]) => ipcRenderer.invoke('outline:reorder', bookId, orderedItems),
    generateMarkdown: (bookId: string, outlineId: string) => ipcRenderer.invoke('outline:generate-markdown', bookId, outlineId),
  },

  // ─── 章节管理 ───
  chapter: {
    list: (bookId: string) => ipcRenderer.invoke('chapter:list', bookId),
    getById: (bookId: string, id: string) => ipcRenderer.invoke('chapter:get-by-id', bookId, id),
    getByNumber: (bookId: string, chapterNumber: number) => ipcRenderer.invoke('chapter:get-by-number', bookId, chapterNumber),
    getMaxNumber: (bookId: string) => ipcRenderer.invoke('chapter:get-max-number', bookId),
    create: (bookId: string, params: any) => ipcRenderer.invoke('chapter:create', bookId, params),
    update: (bookId: string, id: string, params: any) => ipcRenderer.invoke('chapter:update', bookId, id, params),
    delete: (bookId: string, id: string) => ipcRenderer.invoke('chapter:delete', bookId, id),
    cascadeKnowledge: (bookId: string, chapterNumber: number) => ipcRenderer.invoke('chapter:cascade-knowledge', bookId, chapterNumber),
    importTxtPreview: (bookId: string, filePaths: string[]) => ipcRenderer.invoke('chapter:import-txt-preview', bookId, filePaths),
    importTxtConfirm: (bookId: string, params: any) => ipcRenderer.invoke('chapter:import-txt-confirm', bookId, params),
  },

  // ─── API 配置 ───
  apiConfig: {
    get: () => ipcRenderer.invoke('api-config:get'),
    update: (params: any) => ipcRenderer.invoke('api-config:update', params),
    testConnection: (modelTier: 'flash' | 'pro' | 'thinking') => ipcRenderer.invoke('api-config:test-connection', { modelTier }),
  },

  // ─── 缓存管理 ───
  cache: {
    clear: () => ipcRenderer.invoke('cache:clear'),
    clearExpired: () => ipcRenderer.invoke('cache:clear-expired'),
    stats: () => ipcRenderer.invoke('cache:stats'),
  },

  // ─── 搜索 ───
  search: {
    fts5: (bookId: string, query: string) => ipcRenderer.invoke('search:fts5', bookId, query),
    fts5Llm: (bookId: string, query: string) => ipcRenderer.invoke('search:fts5-llm', bookId, query),
  },

  // ─── S9: 构思讨论 ───
  brainstorm: {
    topics: (bookId: string) => ipcRenderer.invoke('brainstorm:topics', bookId),
    createTopic: (bookId: string, params: any) => ipcRenderer.invoke('brainstorm:create-topic', bookId, params),
    renameTopic: (bookId: string, id: string, params: any) => ipcRenderer.invoke('brainstorm:rename-topic', bookId, id, params),
    deleteTopic: (bookId: string, id: string) => ipcRenderer.invoke('brainstorm:delete-topic', bookId, id),
    messages: (bookId: string, topicId: string) => ipcRenderer.invoke('brainstorm:messages', bookId, topicId),
    sendMessage: (params: any) => ipcRenderer.send('brainstorm:send-message', params),
    stopStream: (topicId: string) => ipcRenderer.send('brainstorm:stop-stream', topicId),
    feedback: (bookId: string, messageId: string, fb: 1 | -1) => ipcRenderer.invoke('brainstorm:feedback', bookId, messageId, fb),
    templates: (bookId: string) => ipcRenderer.invoke('brainstorm:templates', bookId),
    createTemplate: (bookId: string, params: any) => ipcRenderer.invoke('brainstorm:create-template', bookId, params),
    deleteTemplate: (bookId: string, id: string) => ipcRenderer.invoke('brainstorm:delete-template', bookId, id),
    exportTemplate: (bookId: string, template: any) => ipcRenderer.invoke('brainstorm:export-template', bookId, template),
    importTemplate: (bookId: string, json: string) => ipcRenderer.invoke('brainstorm:import-template', bookId, json),
    exportTopic: (bookId: string, topicId: string) => ipcRenderer.invoke('brainstorm:export-topic', bookId, topicId),
    mergeToOutline: (bookId: string, params: any) => ipcRenderer.invoke('brainstorm:merge-to-outline', bookId, params),
    mergeToEntity: (bookId: string, params: any) => ipcRenderer.invoke('brainstorm:merge-to-entity', bookId, params),
  },

  // ─── 事件订阅 ───
  on: (channel: string, callback: (...args: unknown[]) => void) => {
    const handler = (_event: any, ...args: unknown[]) => callback(...args)
    ipcRenderer.on(channel, handler)
    return () => {
      ipcRenderer.removeListener(channel, handler)
    }
  },
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)
