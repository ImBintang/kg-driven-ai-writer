import { ipcMain } from 'electron'
import { knowledgeService } from '../services/knowledge.service'
import { EntityExtractionAgent } from '../agents/entity-extraction'
import { ConflictDetectionAgent } from '../agents/conflict-detection'
import type { ExtractContext } from '../agents/entity-extraction'
import type { ConflictContext } from '../agents/conflict-detection'
import type {
  ListFilters,
  BatchUpsertParams,
  ConflictResolution,
} from '../services/knowledge.service'

export function registerKnowledgeIpc(): void {
  // ─── 基础 CRUD ───

  ipcMain.handle('knowledge:list', (_event, bookId: string, filters?: ListFilters) => {
    return knowledgeService.list(bookId, filters)
  })

  ipcMain.handle('knowledge:get-by-id', (_event, bookId: string, id: string) => {
    return knowledgeService.getById(bookId, id)
  })

  ipcMain.handle('knowledge:get-by-name', (_event, bookId: string, name: string) => {
    return knowledgeService.getByName(bookId, name)
  })

  ipcMain.handle('knowledge:update', (_event, bookId: string, id: string, data: {
    entityName?: string
    entityType?: string | null
    attributes?: Record<string, string>
    relations?: Array<{ targetEntity: string; relation: string; sinceChapter: number }> | null
  }) => {
    return knowledgeService.update(bookId, id, data)
  })

  ipcMain.handle('knowledge:delete', (_event, bookId: string, id: string) => {
    knowledgeService.softDelete(bookId, id)
  })

  // ─── 提取流程 ───

  ipcMain.handle('knowledge:extract', async (_event, bookId: string, params: {
    chapterContents: string[]
  }) => {
    const entityTypes = ['角色', '地点', '功法', '法宝', '丹药', '符箓', '阵法']
    const existingEntities = knowledgeService.getExistingSummaries(bookId)

    const agent = new EntityExtractionAgent()
    const context: ExtractContext = {
      chapterContents: params.chapterContents,
      entityTypes,
      existingEntities,
    }
    return agent.run(context)
  })

  ipcMain.handle('knowledge:batch-upsert', (_event, bookId: string, params: BatchUpsertParams) => {
    return knowledgeService.batchUpsert(bookId, params)
  })

  // ─── 冲突检测与裁决 ───

  ipcMain.handle('knowledge:detect-conflicts', async (_event, bookId: string, params: {
    extractedEntities: Array<{
      tempId: string
      name: string
      type: string
      attributes: Record<string, string>
      sourceSpan: string
    }>
    chapterNumber: number
  }) => {
    const existingEntities = knowledgeService.getExistingForConflict(bookId)

    const agent = new ConflictDetectionAgent()
    const context: ConflictContext = {
      extractedEntities: params.extractedEntities,
      chapterNumber: params.chapterNumber,
      existingEntities,
    }
    return agent.run(context)
  })

  ipcMain.handle('knowledge:resolve-conflicts', (_event, bookId: string, params: {
    resolutions: ConflictResolution[]
  }) => {
    knowledgeService.finalizeResolution(bookId, params.resolutions)
  })

  // ─── 统计 ───

  ipcMain.handle('knowledge:stats', (_event, bookId: string) => {
    return knowledgeService.getStats(bookId)
  })

  // ─── Grep 实时匹配（S5）──

  ipcMain.handle('knowledge:grep', (_event, bookId: string, query: string) => {
    return knowledgeService.grep(bookId, query)
  })

  // ─── 别名管理 ───

  ipcMain.handle('knowledge:add-alias', (_event, bookId: string, aliasName: string, primaryEntityId: string) => {
    return knowledgeService.addAlias(bookId, aliasName, primaryEntityId)
  })

  ipcMain.handle('knowledge:remove-alias', (_event, bookId: string, aliasName: string) => {
    knowledgeService.removeAlias(bookId, aliasName)
  })

  ipcMain.handle('knowledge:list-aliases', (_event, bookId: string, primaryEntityId: string) => {
    return knowledgeService.listAliases(bookId, primaryEntityId)
  })

  // ─── S7: 失效实体管理 ───

  ipcMain.handle('knowledge:list-expired', (_event, bookId: string) => {
    return knowledgeService.listExpired(bookId)
  })

  ipcMain.handle('knowledge:purge-expired', (_event, bookId: string, beforeChapter: number) => {
    return knowledgeService.purgeExpired(bookId, beforeChapter)
  })

  ipcMain.handle('knowledge:purge-single', (_event, bookId: string, id: string) => {
    knowledgeService.purgeSingle(bookId, id)
  })
}
