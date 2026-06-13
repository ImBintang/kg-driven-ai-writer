export {}

declare global {
  interface CreateBookParams {
    title: string
    description?: string
    nounCategories?: string[]
  }

  interface UpdateBookParams {
    title?: string
    description?: string
    modelConfig?: Record<string, string>
    coverPath?: string
    nounCategories?: string[]
  }

  interface Book {
    id: string
    title: string
    coverPath: string | null
    modelConfig: Record<string, string> | null
    nounCategories: string[]
    description: string | null
    createdAt: string
    updatedAt: string
  }

  interface StatsPanelData {
    totalWords: number
    totalChapters: number
    totalEntities: number
    totalPlots: number
    pendingForeshadowingTodos: number
    entityDistribution: Record<string, number>
    graphStats: { nodes: number; edges: number }
    pendingConflicts: number
  }

  interface Todo {
    id: string
    content: string
    isDone: boolean
    sourceType: string
    sourceId: string | null
    sortOrder: number
    createdAt: string
    updatedAt: string
    completedAt: string | null
  }

  interface RecentActivity {
    id: string
    activityType: string
    targetName: string
    targetId: string
    createdAt: string
  }

  // ─── Knowledge 类型 ───
  interface Relation {
    targetEntity: string
    relation: string
    sinceChapter: number
  }

  interface KnowledgeEntry {
    id: string
    entityName: string
    entityType: string | null
    attributes: Record<string, string>
    relations: Relation[] | null
    sourceChapterNumber: number
    sourceSpan: string | null
    validFromChapter: number
    validToChapter: number | null
    conflictStatus: 'none' | 'pending' | 'resolved'
    extractionBatchId: string | null
    isDeleted: number
    createdAt: string
    updatedAt: string
  }

  interface ExtractedEntity {
    tempId: string
    name: string
    type: string
    attributes: Record<string, string>
    sourceSpan: string
    relationships: Relation[]
  }

  interface ExtractionConfirmItem {
    entity: ExtractedEntity
    action: 'create_new' | 'create_version' | 'skip'
    existingEntityId?: string
    edits?: Partial<ExtractedEntity>
  }

  interface Conflict {
    id: string
    entityName: string
    attributeName: string
    oldValue: string
    newValue: string
    oldChapterNumber: number
    newChapterNumber: number
    chapterSpan: number
    conflictType: 'progression' | 'contradiction'
    confidence: 'high' | 'medium' | 'low'
    suggestedAction: 'auto_version' | 'ask_author'
    reason: string
    modelUsed: 'flash' | 'pro'
  }

  interface ConflictResolution {
    conflictId: string
    action: 'keep_old' | 'update_new' | 'manual_edit'
    manualValue?: string
  }

  interface AgentResult {
    success: boolean
    data?: any
    error?: string
    modelUsed: string
    tokensUsed: number
    cached: boolean
  }

  // ─── Plot 类型 ───

  interface PlotForeshadowingItem {
    title: string
    detail: string
  }

  interface PlotInternalGraph {
    nodes: Array<{ id: string; label: string }>
    edges: Array<{ from: string; to: string }>
  }

  interface PlotEntry {
    id: string
    name: string
    description: string | null
    chapterFrom: number
    chapterTo: number
    storyTimeOrder: number | null
    narrativeLine: 'main' | 'subplot' | 'background'
    viewpointEntityId: string | null
    sameEventGroupId: string | null
    techniques: string[]
    foreshadowing: PlotForeshadowingItem[] | null
    predecessorPlotNames: string[]
    internalGraph: PlotInternalGraph | null
    entityIds: string[]
    chapterNumbers: number[]
    createdAt: string
    updatedAt: string
  }

  interface ExtractedPlot {
    tempId: string
    name: string
    description: string
    chapterFrom: number
    chapterTo: number
    storyTimeOrder: number
    narrativeLine: 'main' | 'subplot' | 'background'
    viewpointEntityName: string | null
    sameEventGroup: string | null
    entities: string[]
    techniques: string[]
    foreshadowing: PlotForeshadowingItem[] | null
    predecessorPlotNames: string[]
    internalGraph: PlotInternalGraph | null
  }

  interface PlotOverlapCheck {
    existingPlotName: string
    overlapType: 'full' | 'partial' | 'none'
    suggestion: 'update_existing' | 'adjust_range' | 'none'
  }

  interface CreatePlotParams {
    name: string
    description?: string
    chapterFrom: number
    chapterTo: number
    storyTimeOrder?: number
    narrativeLine?: 'main' | 'subplot' | 'background'
    viewpointEntityId?: string
    sameEventGroupId?: string
    techniques?: string[]
    foreshadowing?: PlotForeshadowingItem[]
    predecessorPlotNames?: string[]
    internalGraph?: PlotInternalGraph
    entityIds?: string[]
    chapterNumbers?: number[]
  }

  // ─── Outline 类型 ───

  interface OutlineDraft {
    id: string
    title: string
    description: string | null
    targetChapter: number | null
    plotStructure: unknown | null
    entities: string[]
    parentOutlineId: string | null
    sortOrder: number
    status: 'planned' | 'writing' | 'done'
    createdAt: string
    updatedAt: string
  }

  interface CreateOutlineParams {
    title: string
    description?: string
    targetChapter?: number
    plotStructure?: unknown
    entities?: string[]
    parentOutlineId?: string
    status?: 'planned' | 'writing' | 'done'
  }

  interface UpdateOutlineParams {
    title?: string
    description?: string | null
    targetChapter?: number | null
    plotStructure?: unknown | null
    entities?: string[]
    parentOutlineId?: string | null
    status?: 'planned' | 'writing' | 'done'
  }

  interface ReorderItem {
    id: string
    sortOrder: number
  }

  // ─── Chapter 类型 ───

  interface ChapterEntry {
    id: string
    chapterNumber: number
    title: string | null
    content: string
    wordCount: number
    status: string
    createdAt: string
    updatedAt: string
  }

  interface CreateChapterParams {
    chapterNumber: number
    title?: string
    content: string
  }

  interface UpdateChapterParams {
    title?: string
    content?: string
    status?: string
  }

  // ─── Outline Markdown 类型 ───

  interface OutlineMarkdownResult {
    markdown: string
    modelUsed: string
  }

  // ─── API 配置类型 ───

  interface ApiConfigMasked {
    apiUrl: string
    apiKeyMasked: string
    flashModel: string
    proModel: string
    thinkingModel: string | null
    flashBackupModels: string | null
    proBackupModels: string | null
    degradationEnabled: boolean
  }

  interface ApiConfigUpdateParams {
    apiUrl?: string
    apiKey?: string
    flashModel?: string
    proModel?: string
    thinkingModel?: string
    flashBackupModels?: string
    proBackupModels?: string
    degradationEnabled?: boolean
  }

  interface TestResult {
    success: boolean
    modelName: string
    latencyMs: number
    error?: string
    errorCode?: 'network' | 'auth' | 'model_not_found' | 'timeout' | 'unknown'
  }

  interface CacheStats {
    total: number
    totalSize: number
  }

  // ─── 搜索类型 ───

  interface SearchResultItem {
    entity: KnowledgeEntry
    score: number
    rerankScore?: number
    matchSnippet?: string
  }

  // ─── S7 TXT 导入类型 ───

  interface SplitResultItem {
    order: number
    matchedTitle: string
    chapterNumber: number
    content: string
    preview: string
    isOverlap: boolean
  }

  interface ImportConflict {
    type: 'full_overlap' | 'partial_overlap' | 'gap' | 'not_start_from_1'
    description: string
    conflictingRange: { from: number; to: number }
    existingRange: { from: number; to: number }
  }

  interface ImportPreviewResult {
    items: SplitResultItem[]
    existingChapters: number[]
    conflicts: ImportConflict[]
    totalChapters: number
    hasGap: boolean
    startsFromChapter1: boolean
  }

  interface ImportConfirmParams {
    items: SplitResultItem[]
    overlapAction: 'overwrite' | 'skip'
  }

  interface ImportConfirmResult {
    inserted: number
    skipped: number
    deleted: number
    knowledgeInvalidated: number
    entitiesDeleted: number
  }

  interface PurgeExpiredResult {
    count: number
  }

  // ─── S9 脑暴类型 ───

  interface BrainstormTopic {
    id: string
    title: string | null
    currentTab: string
    messageCount: number
    createdAt: string
    updatedAt: string
  }

  interface BrainstormMessage {
    id: string
    topicId: string
    role: string
    content: string
    templateId: string | null
    knowledgeRefs: string | null
    feedback: number | null
    tokenCount: number | null
    createdAt: string
  }

  interface BrainstormTemplate {
    id: string
    category: string
    title: string
    prompt: string
    placeholders: string[]
    sortOrder: number
    createdAt: string
  }

  interface BrainstormChunk {
    topicId: string
    content: string
    finishReason: 'stop' | 'length' | null
  }

  interface Window {
    electronAPI: {
      book: {
        create(params: CreateBookParams): Promise<Book>
        list(): Promise<Book[]>
        getById(id: string): Promise<Book | null>
        update(id: string, params: UpdateBookParams): Promise<Book>
        delete(id: string): Promise<void>
        getStats(bookId: string): Promise<StatsPanelData>
        export(bookId: string): Promise<{ success: boolean; path?: string; error?: string }>
        import(): Promise<{ success: boolean; book?: { id: string; title: string }; error?: string }>
      }
      todos: {
        listByBook(bookId: string): Promise<Todo[]>
        create(bookId: string, data: { content: string; sourceType?: string; sourceId?: string }): Promise<Todo>
        update(bookId: string, id: string, data: { content?: string; isDone?: boolean; sortOrder?: number; completedAt?: string | null }): Promise<Todo>
        delete(bookId: string, id: string): Promise<void>
        reorder(bookId: string, orderedIds: string[]): Promise<void>
      }
      recentActivities: {
        listByBook(bookId: string, limit?: number): Promise<RecentActivity[]>
        create(bookId: string, data: { activityType: string; targetName: string; targetId: string }): Promise<RecentActivity>
      }
      system: {
        selectDirectory(): Promise<string | null>
        selectTxtFiles(): Promise<string[]>
        getAppVersion(): Promise<string>
        getDataPath(): Promise<string>
        getFontsPath(): Promise<string>
        setDataPath(newPath: string): Promise<{ success: boolean; error?: string }>
      }
      knowledge: {
        list(bookId: string, filters?: { entityType?: string; chapterFrom?: number; chapterTo?: number; conflictStatus?: string }): Promise<KnowledgeEntry[]>
        getById(bookId: string, id: string): Promise<KnowledgeEntry | null>
        getByName(bookId: string, name: string): Promise<KnowledgeEntry | null>
        update(bookId: string, id: string, data: { entityName?: string; entityType?: string; attributes?: Record<string, string>; relations?: Relation[] | null }): Promise<KnowledgeEntry | null>
        delete(bookId: string, id: string): Promise<void>
        extract(bookId: string, params: { chapterContents: string[] }): Promise<AgentResult>
        batchUpsert(bookId: string, params: { items: ExtractionConfirmItem[]; chapterNumber: number; batchId: string }): Promise<{ inserted: number; versioned: number; skipped: number }>
        detectConflicts(bookId: string, params: { extractedEntities: ExtractedEntity[]; chapterNumber: number }): Promise<AgentResult>
        resolveConflicts(bookId: string, params: { resolutions: ConflictResolution[] }): Promise<void>
        stats(bookId: string): Promise<{ totalEntities: number; byType: Record<string, number>; pendingConflicts: number }>
        grep(bookId: string, query: string): Promise<Array<{ id: string; entityName: string; entityType: string | null; matchCount: number }>>
        listExpired(bookId: string): Promise<KnowledgeEntry[]>
        purgeExpired(bookId: string, beforeChapter: number): Promise<number>
        purgeSingle(bookId: string, id: string): Promise<void>
        addAlias(bookId: string, aliasName: string, primaryEntityId: string): Promise<{ id: string; aliasName: string; primaryEntityId: string }>
        removeAlias(bookId: string, aliasName: string): Promise<void>
        listAliases(bookId: string, primaryEntityId: string): Promise<Array<{ id: string; aliasName: string; primaryEntityId: string }>>
      }
      plot: {
        list(bookId: string, filters?: { narrativeLine?: string; chapterFrom?: number; chapterTo?: number }): Promise<PlotEntry[]>
        getById(bookId: string, id: string): Promise<PlotEntry | null>
        create(bookId: string, data: CreatePlotParams): Promise<PlotEntry>
        update(bookId: string, id: string, data: any): Promise<PlotEntry | null>
        delete(bookId: string, id: string): Promise<void>
        extract(bookId: string, params: { chapterContents: string[]; chapterRange: { from: number; to: number } }): Promise<AgentResult>
        checkOverlap(bookId: string, chapterFrom: number, chapterTo: number, excludePlotId?: string): Promise<PlotOverlapCheck>
        batchCreate(bookId: string, params: { plots: CreatePlotParams[] }): Promise<{ inserted: number; foreshadowingTodos: number }>
      }
      outline: {
        list(bookId: string): Promise<OutlineDraft[]>
        getById(bookId: string, id: string): Promise<OutlineDraft | null>
        create(bookId: string, data: CreateOutlineParams): Promise<OutlineDraft>
        update(bookId: string, id: string, data: UpdateOutlineParams): Promise<OutlineDraft | null>
        delete(bookId: string, id: string): Promise<void>
        reorder(bookId: string, orderedItems: ReorderItem[]): Promise<void>
        generateMarkdown(bookId: string, outlineId: string): Promise<OutlineMarkdownResult>
      }
      chapter: {
        list(bookId: string): Promise<ChapterEntry[]>
        getById(bookId: string, id: string): Promise<ChapterEntry | null>
        getByNumber(bookId: string, chapterNumber: number): Promise<ChapterEntry | null>
        getMaxNumber(bookId: string): Promise<number>
        create(bookId: string, params: CreateChapterParams): Promise<ChapterEntry>
        update(bookId: string, id: string, params: UpdateChapterParams): Promise<ChapterEntry | null>
        delete(bookId: string, id: string): Promise<void>
        cascadeKnowledge(bookId: string, chapterNumber: number): Promise<number>
        importTxtPreview(bookId: string, filePaths: string[]): Promise<ImportPreviewResult>
        importTxtConfirm(bookId: string, params: ImportConfirmParams): Promise<ImportConfirmResult>
      }
      apiConfig: {
        get(): Promise<{ success: boolean; data?: ApiConfigMasked; error?: string }>
        update(params: ApiConfigUpdateParams): Promise<{ success: boolean; data?: ApiConfigMasked; error?: string }>
        testConnection(modelTier: 'flash' | 'pro' | 'thinking'): Promise<TestResult>
      }
      cache: {
        clear(): Promise<{ success: boolean; error?: string }>
        clearExpired(): Promise<{ success: boolean; cleared?: number; error?: string }>
        stats(): Promise<{ success: boolean; data?: CacheStats; error?: string }>
      }
      search: {
        fts5(bookId: string, query: string): Promise<SearchResultItem[]>
        fts5Llm(bookId: string, query: string): Promise<SearchResultItem[]>
      }
      brainstorm: {
        topics(bookId: string): Promise<BrainstormTopic[]>
        createTopic(bookId: string, params: { title?: string; currentTab?: string }): Promise<BrainstormTopic>
        renameTopic(bookId: string, id: string, params: { title?: string }): Promise<BrainstormTopic | null>
        deleteTopic(bookId: string, id: string): Promise<void>
        messages(bookId: string, topicId: string): Promise<BrainstormMessage[]>
        sendMessage(params: { bookId: string; topicId: string; content: string; tab: string; useThinking?: boolean; knowledgeEntityIds?: string[]; conversationHistory?: Array<{ role: string; content: string }> }): void
        stopStream(topicId: string): void
        feedback(bookId: string, messageId: string, fb: 1 | -1): Promise<void>
        templates(bookId: string): Promise<BrainstormTemplate[]>
        createTemplate(bookId: string, params: { category: string; title: string; prompt: string; placeholders: string[] }): Promise<BrainstormTemplate>
        deleteTemplate(bookId: string, id: string): Promise<void>
        exportTemplate(bookId: string, template: { category: string; title: string; prompt: string; placeholders: string[] }): Promise<string>
        importTemplate(bookId: string, json: string): Promise<BrainstormTemplate>
        exportTopic(bookId: string, topicId: string): Promise<string>
        mergeToOutline(bookId: string, params: { title: string; description: string; targetChapter?: number }): Promise<any>
        mergeToEntity(bookId: string, params: { selectedText: string }): Promise<AgentResult>
      }
      on(channel: string, callback: (...args: unknown[]) => void): () => void
    }
  }
}
