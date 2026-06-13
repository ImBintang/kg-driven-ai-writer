import { create } from 'zustand'

interface KnowledgeStore {
  // 列表
  entities: KnowledgeEntry[]
  loading: boolean
  error: string | null
  filterType: string | null
  sortBy: 'name' | 'chapter' | 'updated'

  // 提取流程
  extractionResult: ExtractedEntity[] | null
  extractionBusy: boolean
  conflicts: Conflict[]
  conflictResolving: boolean

  // S7: 失效实体
  showExpired: boolean
  expiredEntities: KnowledgeEntry[]

  // 操作
  loadEntities: (bookId: string) => Promise<void>
  setFilterType: (type: string | null) => void
  setSortBy: (sort: 'name' | 'chapter' | 'updated') => void

  startExtraction: (bookId: string, chapterContents: string[]) => Promise<void>
  confirmExtraction: (bookId: string, params: {
    items: ExtractionConfirmItem[]
    chapterNumber: number
    batchId: string
  }) => Promise<{ inserted: number; versioned: number; skipped: number }>
  cancelExtraction: () => void

  startConflictDetection: (bookId: string, extracted: ExtractedEntity[], chapterNumber: number) => Promise<void>
  resolveConflicts: (bookId: string, resolutions: ConflictResolution[]) => Promise<void>
  skipAllConflicts: () => void

  updateEntity: (bookId: string, id: string, data: {
    entityName?: string
    entityType?: string | null
    attributes?: Record<string, string>
    relations?: Relation[] | null
  }) => Promise<void>
  deleteEntity: (bookId: string, id: string) => Promise<void>

  // S7: 失效实体操作
  toggleShowExpired: () => void
  loadExpiredEntities: (bookId: string) => Promise<void>
  purgeSingleExpired: (bookId: string, id: string) => Promise<void>
  purgeExpiredBefore: (bookId: string, beforeChapter: number) => Promise<number>

  reset: () => void
}

function sortEntities(entities: KnowledgeEntry[], sortBy: 'name' | 'chapter' | 'updated'): KnowledgeEntry[] {
  const sorted = [...entities]
  switch (sortBy) {
    case 'name':
      sorted.sort((a, b) => a.entityName.localeCompare(b.entityName, 'zh'))
      break
    case 'chapter':
      sorted.sort((a, b) => a.validFromChapter - b.validFromChapter)
      break
    case 'updated':
      sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      break
  }
  return sorted
}

export const useKnowledgeStore = create<KnowledgeStore>((set, get) => ({
  entities: [],
  loading: false,
  error: null,
  filterType: null,
  sortBy: 'updated',

  extractionResult: null,
  extractionBusy: false,
  conflicts: [],
  conflictResolving: false,

  showExpired: false,
  expiredEntities: [],

  loadEntities: async (bookId) => {
    set({ loading: true, error: null })
    try {
      const filters: any = {}
      const { filterType } = get()
      if (filterType) filters.entityType = filterType

      const entities = await window.electronAPI.knowledge.list(bookId, filters)
      set({
        entities: sortEntities(entities, get().sortBy),
        loading: false,
      })
    } catch (err: any) {
      set({ error: err.message, loading: false })
    }
  },

  setFilterType: (type) => {
    set({ filterType: type })
  },

  setSortBy: (sort) => {
    set((state) => ({
      sortBy: sort,
      entities: sortEntities(state.entities, sort),
    }))
  },

  startExtraction: async (bookId, chapterContents) => {
    set({ extractionBusy: true, error: null })
    try {
      const result = await window.electronAPI.knowledge.extract(bookId, { chapterContents })
      if (result.success && Array.isArray(result.data)) {
        set({
          extractionResult: result.data as ExtractedEntity[],
          extractionBusy: false,
        })
      } else {
        set({
          extractionResult: null,
          extractionBusy: false,
          error: result.error || '提取失败',
        })
      }
    } catch (err: any) {
      set({ extractionBusy: false, error: err.message })
    }
  },

  confirmExtraction: async (bookId, params) => {
    set({ loading: true, error: null })
    try {
      const result = await window.electronAPI.knowledge.batchUpsert(bookId, params)
      set({ extractionResult: null, loading: false })

      // 自动触发冲突检测
      const { extractionResult: extracted } = get()
      if (extracted) {
        // 提取已清空，使用刚确认的实体数据做冲突检测
        const currentEntities = await window.electronAPI.knowledge.list(bookId)
        set({ entities: sortEntities(currentEntities, get().sortBy) })
      } else {
        await get().loadEntities(bookId)
      }
      return result
    } catch (err: any) {
      set({ loading: false, error: err.message })
      throw err
    }
  },

  cancelExtraction: () => {
    set({ extractionResult: null, extractionBusy: false })
  },

  startConflictDetection: async (bookId, extracted, chapterNumber) => {
    set({ conflictResolving: true, error: null })
    try {
      const result = await window.electronAPI.knowledge.detectConflicts(bookId, {
        extractedEntities: extracted,
        chapterNumber,
      })
      if (result.success && Array.isArray(result.data)) {
        set({ conflicts: result.data as Conflict[], conflictResolving: false })
      } else {
        set({ conflicts: [], conflictResolving: false, error: result.error || '冲突检测失败' })
      }
    } catch (err: any) {
      set({ conflictResolving: false, error: err.message })
    }
  },

  resolveConflicts: async (bookId, resolutions) => {
    set({ conflictResolving: true })
    try {
      await window.electronAPI.knowledge.resolveConflicts(bookId, { resolutions })
      set({ conflicts: [], conflictResolving: false })
      await get().loadEntities(bookId)
    } catch (err: any) {
      set({ conflictResolving: false, error: err.message })
    }
  },

  skipAllConflicts: () => {
    set({ conflicts: [], conflictResolving: false })
  },

  updateEntity: async (bookId, id, data) => {
    try {
      const updated = await window.electronAPI.knowledge.update(bookId, id, data)
      if (updated) {
        set((state) => ({
          entities: sortEntities(
            state.entities.map((e) => (e.id === id ? updated : e)),
            state.sortBy,
          ),
        }))
      }
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  deleteEntity: async (bookId, id) => {
    try {
      await window.electronAPI.knowledge.delete(bookId, id)
      set((state) => ({
        entities: sortEntities(
          state.entities.filter((e) => e.id !== id),
          state.sortBy,
        ),
      }))
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  toggleShowExpired: () => {
    set((state) => ({ showExpired: !state.showExpired }))
  },

  loadExpiredEntities: async (bookId) => {
    set({ loading: true, error: null })
    try {
      const expired = await window.electronAPI.knowledge.listExpired(bookId)
      set({ expiredEntities: expired, loading: false })
    } catch (err: any) {
      set({ error: err.message, loading: false })
    }
  },

  purgeSingleExpired: async (bookId, id) => {
    try {
      await window.electronAPI.knowledge.purgeSingle(bookId, id)
      set((state) => ({
        expiredEntities: state.expiredEntities.filter((e) => e.id !== id),
      }))
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  purgeExpiredBefore: async (bookId, beforeChapter) => {
    try {
      const count = await window.electronAPI.knowledge.purgeExpired(bookId, beforeChapter)
      // 重新加载失效实体列表
      const expired = await window.electronAPI.knowledge.listExpired(bookId)
      set({ expiredEntities: expired })
      return count
    } catch (err: any) {
      set({ error: err.message })
      throw err
    }
  },

  reset: () => {
    set({
      entities: [],
      loading: false,
      error: null,
      filterType: null,
      extractionResult: null,
      extractionBusy: false,
      conflicts: [],
      conflictResolving: false,
      showExpired: false,
      expiredEntities: [],
    })
  },
}))
