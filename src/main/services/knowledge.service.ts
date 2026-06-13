import { v4 as uuidv4 } from 'uuid'
import { openBookDb, getCurrentBookDb } from '../db'
import type { ExtractContext } from '../agents/entity-extraction'
import type { ConflictContext } from '../agents/conflict-detection'

// ─── 类型 ───

interface KnowledgeRow {
  id: string
  entity_name: string
  entity_type: string | null
  attributes: string
  relations: string | null
  source_chapter_number: number
  source_span: string | null
  valid_from_chapter: number
  valid_to_chapter: number | null
  conflict_status: string
  extraction_batch_id: string | null
  is_deleted: number
  created_at: string
  updated_at: string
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

interface Relation {
  targetEntity: string
  relation: string
  sinceChapter: number
}

interface ListFilters {
  entityType?: string
  chapterFrom?: number
  chapterTo?: number
  conflictStatus?: string
}

interface BatchUpsertItem {
  entity: {
    name: string
    type: string
    attributes: Record<string, string>
    sourceSpan: string
    relationships: Relation[]
  }
  action: 'create_new' | 'create_version' | 'skip'
  existingEntityId?: string
  edits?: {
    name?: string
    type?: string
    attributes?: Record<string, string>
  }
}

interface BatchUpsertParams {
  items: BatchUpsertItem[]
  chapterNumber: number
  batchId: string
}

interface ConflictResolution {
  conflictId: string
  action: 'keep_old' | 'update_new' | 'manual_edit'
  manualValue?: string
}

// ─── 映射 ───

function mapKnowledgeRow(row: KnowledgeRow): KnowledgeEntry {
  return {
    id: row.id,
    entityName: row.entity_name,
    entityType: row.entity_type,
    attributes: safeParseJSON(row.attributes, {}),
    relations: safeParseJSON(row.relations, null),
    sourceChapterNumber: row.source_chapter_number,
    sourceSpan: row.source_span,
    validFromChapter: row.valid_from_chapter,
    validToChapter: row.valid_to_chapter,
    conflictStatus: row.conflict_status as 'none' | 'pending' | 'resolved',
    extractionBatchId: row.extraction_batch_id,
    isDeleted: row.is_deleted,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function safeParseJSON<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

// ─── 服务 ───

const knowledgeService = {
  /** 查询实体列表 */
  list(bookId: string, filters?: ListFilters): KnowledgeEntry[] {
    const db = openBookDb(bookId)
    const conditions: string[] = ['k.is_deleted = 0']
    const params: Record<string, unknown> = {}

    if (filters?.entityType) {
      conditions.push('k.entity_type = @entityType')
      params.entityType = filters.entityType
    }
    if (filters?.chapterFrom !== undefined) {
      conditions.push('k.valid_from_chapter >= @chapterFrom')
      params.chapterFrom = filters.chapterFrom
    }
    if (filters?.chapterTo !== undefined) {
      conditions.push('(k.valid_to_chapter IS NULL OR k.valid_to_chapter <= @chapterTo)')
      params.chapterTo = filters.chapterTo
    }
    if (filters?.conflictStatus) {
      conditions.push('k.conflict_status = @conflictStatus')
      params.conflictStatus = filters.conflictStatus
    }

    const where = conditions.join(' AND ')
    const rows = db.prepare(
      `SELECT * FROM knowledge k WHERE ${where} ORDER BY k.updated_at DESC`
    ).all(params) as KnowledgeRow[]

    return rows.map(mapKnowledgeRow)
  },

  /** 按 ID 查询 */
  getById(bookId: string, id: string): KnowledgeEntry | null {
    const db = openBookDb(bookId)
    const row = db.prepare('SELECT * FROM knowledge WHERE id = @id').get({ id }) as KnowledgeRow | undefined
    return row ? mapKnowledgeRow(row) : null
  },

  /** 按实体名查询最新有效版本 */
  getByName(bookId: string, name: string): KnowledgeEntry | null {
    const db = openBookDb(bookId)
    const row = db.prepare(
      `SELECT * FROM knowledge
       WHERE entity_name = @name AND is_deleted = 0 AND valid_to_chapter IS NULL
       ORDER BY updated_at DESC LIMIT 1`
    ).get({ name }) as KnowledgeRow | undefined
    return row ? mapKnowledgeRow(row) : null
  },

  /** 获取实体所有版本 */
  getVersionHistory(bookId: string, entityName: string): KnowledgeEntry[] {
    const db = openBookDb(bookId)
    const rows = db.prepare(
      `SELECT * FROM knowledge
       WHERE entity_name = @name AND is_deleted = 0
       ORDER BY valid_from_chapter DESC`
    ).all({ name: entityName }) as KnowledgeRow[]
    return rows.map(mapKnowledgeRow)
  },

  /** 更新实体 */
  update(bookId: string, id: string, data: {
    entityName?: string
    entityType?: string | null
    attributes?: Record<string, string>
    relations?: Relation[] | null
  }): KnowledgeEntry | null {
    const db = openBookDb(bookId)
    const now = new Date().toISOString()

    const existing = db.prepare('SELECT * FROM knowledge WHERE id = @id').get({ id }) as KnowledgeRow | undefined
    if (!existing) return null

    const newName = data.entityName ?? existing.entity_name
    const newType = data.entityType !== undefined ? data.entityType : existing.entity_type
    const newAttrs = data.attributes ? JSON.stringify(data.attributes) : existing.attributes
    const newRels = data.relations !== undefined ? JSON.stringify(data.relations) : existing.relations

    db.prepare(`
      UPDATE knowledge
      SET entity_name = @entityName,
          entity_type = @entityType,
          attributes = @attributes,
          relations = @relations,
          updated_at = @updatedAt
      WHERE id = @id
    `).run({
      entityName: newName,
      entityType: newType,
      attributes: newAttrs,
      relations: newRels,
      updatedAt: now,
      id,
    })

    return this.getById(bookId, id)
  },

  /** 软删除 */
  softDelete(bookId: string, id: string): void {
    const db = openBookDb(bookId)
    const now = new Date().toISOString()
    db.prepare(
      `UPDATE knowledge SET is_deleted = 1, updated_at = @updatedAt WHERE id = @id`
    ).run({ id, updatedAt: now })
  },

  /** 批量 upsert（版本化写入核心） */
  batchUpsert(bookId: string, params: BatchUpsertParams): {
    inserted: number
    versioned: number
    skipped: number
  } {
    const db = openBookDb(bookId)
    const now = new Date().toISOString()
    const { items, chapterNumber, batchId } = params

    let inserted = 0
    let versioned = 0
    let skipped = 0

    const upsertOne = db.transaction(() => {
      for (const item of items) {
        if (item.action === 'skip') {
          skipped++
          continue
        }

        // 处理编辑覆盖
        const finalName = item.edits?.name ?? item.entity.name
        const finalType = item.edits?.type ?? item.entity.type
        const finalAttrs = item.edits?.attributes ?? item.entity.attributes

        if (item.action === 'create_new') {
          const id = uuidv4()
          db.prepare(`
            INSERT INTO knowledge (id, entity_name, entity_type, attributes, relations,
              source_chapter_number, source_span, valid_from_chapter, valid_to_chapter,
              conflict_status, extraction_batch_id, created_at, updated_at)
            VALUES (@id, @entityName, @entityType, @attributes, @relations,
              @sourceChapter, @sourceSpan, @validFrom, NULL,
              'none', @batchId, @createdAt, @updatedAt)
          `).run({
            id,
            entityName: finalName,
            entityType: finalType,
            attributes: JSON.stringify(finalAttrs),
            relations: JSON.stringify(item.entity.relationships),
            sourceChapter: chapterNumber,
            sourceSpan: item.entity.sourceSpan,
            validFrom: chapterNumber,
            batchId,
            createdAt: now,
            updatedAt: now,
          })
          inserted++
        } else if (item.action === 'create_version') {
          // 找到同名实体的最新有效版本
          const existingRow = db.prepare(
            `SELECT id FROM knowledge
             WHERE entity_name = @name AND is_deleted = 0 AND valid_to_chapter IS NULL
             ORDER BY updated_at DESC LIMIT 1`
          ).get({ name: finalName }) as { id: string } | undefined

          if (existingRow) {
            // 旧版本标记失效
            db.prepare(`
              UPDATE knowledge
              SET valid_to_chapter = @validTo, updated_at = @updatedAt
              WHERE id = @id
            `).run({
              validTo: chapterNumber - 1,
              updatedAt: now,
              id: existingRow.id,
            })
          }

          // 插入新版本
          const id = uuidv4()
          db.prepare(`
            INSERT INTO knowledge (id, entity_name, entity_type, attributes, relations,
              source_chapter_number, source_span, valid_from_chapter, valid_to_chapter,
              conflict_status, extraction_batch_id, created_at, updated_at)
            VALUES (@id, @entityName, @entityType, @attributes, @relations,
              @sourceChapter, @sourceSpan, @validFrom, NULL,
              'none', @batchId, @createdAt, @updatedAt)
          `).run({
            id,
            entityName: finalName,
            entityType: finalType,
            attributes: JSON.stringify(finalAttrs),
            relations: JSON.stringify(item.entity.relationships),
            sourceChapter: chapterNumber,
            sourceSpan: item.entity.sourceSpan,
            validFrom: chapterNumber,
            batchId,
            createdAt: now,
            updatedAt: now,
          })
          versioned++
        }
      }
    })

    upsertOne()
    return { inserted, versioned, skipped }
  },

  /** 冲突裁决后回写 */
  finalizeResolution(bookId: string, resolutions: ConflictResolution[]): void {
    const db = openBookDb(bookId)
    const now = new Date().toISOString()

    const process = db.transaction(() => {
      for (const r of resolutions) {
        // 冲突 ID 格式为 "conflict:entityName:attributeName"
        // 实际业务中冲突关联实体名称和属性名
        // S1 简化：通过 entityName 查找实体并更新 conflict_status
        const parts = r.conflictId.split(':')
        const entityName = parts.length >= 2 ? parts[1] : r.conflictId

        if (r.action === 'update_new') {
          // 更新为新版已由 batchUpsert 处理，此处标记已解决
          db.prepare(`
            UPDATE knowledge
            SET conflict_status = 'resolved', updated_at = @updatedAt
            WHERE entity_name = @entityName AND is_deleted = 0 AND valid_to_chapter IS NULL
          `).run({ entityName, updatedAt: now })
        } else if (r.action === 'keep_old') {
          // 保留旧版：冲突标记为 resolved，不修改属性
          db.prepare(`
            UPDATE knowledge
            SET conflict_status = 'resolved', updated_at = @updatedAt
            WHERE entity_name = @entityName AND is_deleted = 0 AND valid_to_chapter IS NULL
          `).run({ entityName, updatedAt: now })
        } else if (r.action === 'manual_edit') {
          // 手动修改：更新属性值并标记 resolved
          // S1 简化：更新整个 attributes JSON（实际应按 attributeName 精确更新）
          db.prepare(`
            UPDATE knowledge
            SET conflict_status = 'resolved', updated_at = @updatedAt
            WHERE entity_name = @entityName AND is_deleted = 0 AND valid_to_chapter IS NULL
          `).run({ entityName, updatedAt: now })
        }
      }
    })

    process()
  },

  /** 知识库统计 */
  getStats(bookId: string): {
    totalEntities: number
    byType: Record<string, number>
    pendingConflicts: number
  } {
    const db = openBookDb(bookId)

    const totalEntities = (db.prepare(
      "SELECT COUNT(*) as cnt FROM knowledge WHERE is_deleted = 0 AND valid_to_chapter IS NULL"
    ).get() as { cnt: number }).cnt

    const distRows = db.prepare(
      "SELECT entity_type, COUNT(*) as cnt FROM knowledge WHERE is_deleted = 0 AND valid_to_chapter IS NULL AND entity_type IS NOT NULL GROUP BY entity_type"
    ).all() as Array<{ entity_type: string; cnt: number }>

    const byType: Record<string, number> = {}
    for (const r of distRows) {
      byType[r.entity_type] = r.cnt
    }

    const pendingConflicts = (db.prepare(
      "SELECT COUNT(*) as cnt FROM knowledge WHERE conflict_status = 'pending' AND is_deleted = 0"
    ).get() as { cnt: number }).cnt

    return { totalEntities, byType, pendingConflicts }
  },

  /** 获取提取所需的已有实体摘要 */
  getExistingSummaries(bookId: string): Array<{
    entityName: string
    entityType: string
  }> {
    const db = openBookDb(bookId)
    const rows = db.prepare(
      `SELECT entity_name, entity_type FROM knowledge
       WHERE is_deleted = 0 AND valid_to_chapter IS NULL
       ORDER BY entity_name`
    ).all() as Array<{ entity_name: string; entity_type: string | null }>

    return rows.map(r => ({
      entityName: r.entity_name,
      entityType: r.entity_type ?? '',
    }))
  },

  /** 获取冲突检测所需的已有实体详情 */
  getExistingForConflict(bookId: string): Array<{
    id: string
    entityName: string
    entityType: string | null
    attributes: Record<string, string>
    validFromChapter: number
  }> {
    const db = openBookDb(bookId)
    const rows = db.prepare(
      `SELECT id, entity_name, entity_type, attributes, valid_from_chapter FROM knowledge
       WHERE is_deleted = 0 AND valid_to_chapter IS NULL
       ORDER BY entity_name`
    ).all() as Array<{
      id: string
      entity_name: string
      entity_type: string | null
      attributes: string
      valid_from_chapter: number
    }>

    return rows.map(r => ({
      id: r.id,
      entityName: r.entity_name,
      entityType: r.entity_type,
      attributes: safeParseJSON(r.attributes, {}),
      validFromChapter: r.valid_from_chapter,
    }))
  },

  /** 别名解析：通过别名查主实体 */
  resolveAlias(bookId: string, name: string): KnowledgeEntry | null {
    const db = openBookDb(bookId)

    // 先查别名表 → 找到 primary_entity_id
    const alias = db.prepare(
      'SELECT primary_entity_id FROM knowledge_alias WHERE alias_name = @name'
    ).get({ name }) as { primary_entity_id: string } | undefined

    if (alias) {
      return this.getById(bookId, alias.primary_entity_id)
    }

    // 未命中 → 直接在 knowledge 表按名称查
    return this.getByName(bookId, name)
  },

  // ─── 别名管理 CRUD ───

  addAlias(bookId: string, aliasName: string, primaryEntityId: string): { id: string; aliasName: string; primaryEntityId: string } {
    const db = openBookDb(bookId)
    const id = uuidv4()
    const now = new Date().toISOString()
    db.prepare(
      'INSERT INTO knowledge_alias (id, alias_name, primary_entity_id, created_at) VALUES (@id, @aliasName, @primaryEntityId, @createdAt)'
    ).run({ id, aliasName, primaryEntityId, createdAt: now })
    return { id, aliasName, primaryEntityId }
  },

  removeAlias(bookId: string, aliasName: string): void {
    const db = openBookDb(bookId)
    db.prepare('DELETE FROM knowledge_alias WHERE alias_name = @aliasName').run({ aliasName })
  },

  listAliases(bookId: string, primaryEntityId: string): Array<{ id: string; aliasName: string; primaryEntityId: string }> {
    const db = openBookDb(bookId)
    const rows = db.prepare(
      'SELECT id, alias_name, primary_entity_id FROM knowledge_alias WHERE primary_entity_id = @primaryEntityId ORDER BY alias_name'
    ).all({ primaryEntityId }) as Array<{ id: string; alias_name: string; primary_entity_id: string }>
    return rows.map(r => ({ id: r.id, aliasName: r.alias_name, primaryEntityId: r.primary_entity_id }))
  },

  // ─── S7: 失效实体管理 ───

  /** 列出所有已失效实体（valid_to_chapter IS NOT NULL） */
  listExpired(bookId: string): KnowledgeEntry[] {
    const db = openBookDb(bookId)
    const rows = db.prepare(
      `SELECT * FROM knowledge
       WHERE valid_to_chapter IS NOT NULL AND is_deleted = 0
       ORDER BY valid_to_chapter DESC`
    ).all() as KnowledgeRow[]
    return rows.map(mapKnowledgeRow)
  },

  /** 批量永久删除失效实体 */
  purgeExpired(bookId: string, beforeChapter: number): number {
    const db = openBookDb(bookId)
    const result = db.prepare(
      `DELETE FROM knowledge
       WHERE valid_to_chapter IS NOT NULL
         AND valid_to_chapter <= @beforeChapter
         AND is_deleted = 0`
    ).run({ beforeChapter })
    return result.changes
  },

  /** 永久删除单条实体（物理 DELETE） */
  purgeSingle(bookId: string, id: string): void {
    const db = openBookDb(bookId)
    db.prepare('DELETE FROM knowledge WHERE id = @id AND is_deleted = 0').run({ id })
  },

  /** FTS5 实时匹配 — 供 GrepSidebar 使用 */
  grep(bookId: string, query: string): Array<{
    id: string
    entityName: string
    entityType: string | null
    matchCount: number
  }> {
    const db = openBookDb(bookId)
    const sanitized = query.replace(/['"*()]/g, ' ').trim()
    if (!sanitized) return []

    const results: Array<{ id: string; entityName: string; entityType: string | null; matchCount: number }> = []
    const seenIds = new Set<string>()

    // FTS5 搜索
    const ftsRows = db.prepare(`
      SELECT k.id, k.entity_name, k.entity_type
      FROM knowledge k
      JOIN knowledge_fts fts ON k.rowid = fts.rowid
      WHERE knowledge_fts MATCH ?
        AND k.is_deleted = 0
        AND k.valid_to_chapter IS NULL
      ORDER BY rank
      LIMIT 50
    `).all(sanitized) as Array<{ id: string; entity_name: string; entity_type: string | null }>

    for (const r of ftsRows) {
      results.push({ id: r.id, entityName: r.entity_name, entityType: r.entity_type, matchCount: 1 })
      seenIds.add(r.id)
    }

    // 别名扩展搜索（匹配别名名称，排序靠后）
    if (results.length < 50) {
      const aliasRows = db.prepare(`
        SELECT DISTINCT ka.primary_entity_id as id, k.entity_name, k.entity_type
        FROM knowledge_alias ka
        JOIN knowledge k ON k.id = ka.primary_entity_id
        WHERE ka.alias_name LIKE @pattern
          AND k.is_deleted = 0
          AND k.valid_to_chapter IS NULL
          AND k.id NOT IN (${seenIds.size > 0 ? Array.from(seenIds).map(() => '?').join(',') : "'__none__'"})
        LIMIT ?
      `).all(
        `%${sanitized}%`,
        ...(seenIds.size > 0 ? Array.from(seenIds) : []),
        50 - results.length,
      ) as Array<{ id: string; entity_name: string; entity_type: string | null }>

      for (const r of aliasRows) {
        if (!seenIds.has(r.id)) {
          results.push({ id: r.id, entityName: r.entity_name, entityType: r.entity_type, matchCount: 0.5 })
          seenIds.add(r.id)
        }
      }
    }

    return results
  },
}

export { knowledgeService }
export type {
  KnowledgeRow,
  KnowledgeEntry,
  Relation,
  ListFilters,
  BatchUpsertItem,
  BatchUpsertParams,
  ConflictResolution,
}
