// 渲染进程知识库类型定义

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

interface KnowledgeListFilters {
  entityType?: string
  chapterFrom?: number
  chapterTo?: number
  conflictStatus?: 'none' | 'pending' | 'resolved'
}

interface ExtractEntitiesIPCParams {
  chapterIds: string[]
  chapterContents: string[]
}

interface BatchUpsertIPCParams {
  items: ExtractionConfirmItem[]
  chapterNumber: number
  batchId: string
}

interface ResolveConflictsIPCParams {
  resolutions: ConflictResolution[]
}

export type {
  Relation,
  KnowledgeEntry,
  ExtractedEntity,
  ExtractionConfirmItem,
  Conflict,
  ConflictResolution,
  KnowledgeListFilters,
  ExtractEntitiesIPCParams,
  BatchUpsertIPCParams,
  ResolveConflictsIPCParams,
}
