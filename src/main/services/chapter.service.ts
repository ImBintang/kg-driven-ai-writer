import { v4 as uuidv4 } from 'uuid'
import { openBookDb, getCurrentBookDb } from '../db'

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

const chapterService = {
  list(bookId: string) {
    const db = openBookDb(bookId)
    const rows = db.prepare(
      'SELECT * FROM chapter ORDER BY chapter_number ASC'
    ).all() as any[]
    return rows.map(mapChapter)
  },

  getById(bookId: string, id: string) {
    const db = getCurrentBookDb() || openBookDb(bookId)
    const row = db.prepare('SELECT * FROM chapter WHERE id = @id').get({ id }) as any
    return row ? mapChapter(row) : null
  },

  getByChapterNumber(bookId: string, chapterNumber: number) {
    const db = getCurrentBookDb() || openBookDb(bookId)
    const row = db.prepare(
      'SELECT * FROM chapter WHERE chapter_number = @chapterNumber'
    ).get({ chapterNumber }) as any
    return row ? mapChapter(row) : null
  },

  getMaxChapterNumber(bookId: string): number {
    const db = getCurrentBookDb() || openBookDb(bookId)
    const row = db.prepare(
      'SELECT COALESCE(MAX(chapter_number), 0) as val FROM chapter'
    ).get() as any
    return row.val as number
  },

  create(bookId: string, params: CreateChapterParams) {
    const db = getCurrentBookDb() || openBookDb(bookId)
    const id = uuidv4()
    const now = new Date().toISOString()
    const title = params.title || `第${params.chapterNumber}章`
    const wordCount = params.content.replace(/\s/g, '').length

    db.prepare(`
      INSERT INTO chapter (id, chapter_number, title, content, word_count, status, created_at, updated_at)
      VALUES (@id, @chapterNumber, @title, @content, @wordCount, 'draft', @createdAt, @updatedAt)
    `).run({
      id,
      chapterNumber: params.chapterNumber,
      title,
      content: params.content,
      wordCount,
      createdAt: now,
      updatedAt: now,
    })

    const row = db.prepare('SELECT * FROM chapter WHERE id = @id').get({ id }) as any
    return mapChapter(row)
  },

  update(bookId: string, id: string, params: UpdateChapterParams) {
    const db = getCurrentBookDb() || openBookDb(bookId)
    const now = new Date().toISOString()

    const sets: string[] = ['updated_at = @updatedAt']
    const values: Record<string, any> = { id, updatedAt: now }

    if (params.title !== undefined) {
      sets.push('title = @title')
      values.title = params.title
    }
    if (params.content !== undefined) {
      sets.push('content = @content')
      values.content = params.content
      sets.push('word_count = @wordCount')
      values.wordCount = params.content.replace(/\s/g, '').length
    }
    if (params.status !== undefined) {
      sets.push('status = @status')
      values.status = params.status
    }

    db.prepare(`UPDATE chapter SET ${sets.join(', ')} WHERE id = @id`).run(values)
    const row = db.prepare('SELECT * FROM chapter WHERE id = @id').get({ id }) as any
    return row ? mapChapter(row) : null
  },

  delete(bookId: string, id: string) {
    const db = getCurrentBookDb() || openBookDb(bookId)
    db.prepare('DELETE FROM chapter WHERE id = @id').run({ id })
  },

  // ─── S7: TXT 导入覆盖写入 ───

  /**
   * 覆盖导入章节 + 级联清理
   * 在事务中：DELETE 重叠章节 → INSERT 新章节 → 级联失效 knowledge
   */
  overwriteChapters(
    bookId: string,
    params: {
      items: Array<{ chapterNumber: number; title: string; content: string }>
      overlapAction: 'overwrite' | 'skip'
      overlapChapters: number[]
    },
  ): {
    inserted: number
    skipped: number
    deleted: number
    knowledgeInvalidated: number
    entitiesDeleted: number
  } {
    const db = getCurrentBookDb() || openBookDb(bookId)
    const now = new Date().toISOString()
    const { items, overlapAction, overlapChapters } = params

    let inserted = 0
    let skipped = 0
    let deleted = 0
    let knowledgeInvalidated = 0
    let entitiesDeleted = 0

    const minOverlap = overlapChapters.length > 0 ? Math.min(...overlapChapters) : 0
    const maxOverlap = overlapChapters.length > 0 ? Math.max(...overlapChapters) : 0

    const doImport = db.transaction(() => {
      if (overlapAction === 'overwrite' && overlapChapters.length > 0) {
        // 删除被覆盖的章节
        const delResult = db.prepare(
          'DELETE FROM chapter WHERE chapter_number BETWEEN @min AND @max',
        ).run({ min: minOverlap, max: maxOverlap })
        deleted = delResult.changes

        // 级联清理 knowledge
        const cascadeResult = db.prepare(`
          UPDATE knowledge
          SET valid_to_chapter = NULL,
              updated_at = datetime('now')
          WHERE source_chapter_number BETWEEN @min AND @max
            AND valid_to_chapter IS NULL
            AND is_deleted = 0
        `).run({ min: minOverlap, max: maxOverlap })
        // 将失效版本标记为 valid_to_chapter
        db.prepare(`
          UPDATE knowledge
          SET valid_to_chapter = source_chapter_number,
              updated_at = datetime('now')
          WHERE source_chapter_number BETWEEN @min AND @max
            AND valid_to_chapter IS NULL
            AND is_deleted = 0
        `).run({ min: minOverlap, max: maxOverlap })
        knowledgeInvalidated = cascadeResult.changes

        // 删除仅在被覆盖范围内有版本的孤儿实体
        const orphanResult = db.prepare(`
          DELETE FROM knowledge
          WHERE source_chapter_number BETWEEN @min AND @max
            AND id NOT IN (
              SELECT k2.id FROM knowledge k2
              WHERE k2.entity_name IN (
                SELECT entity_name FROM knowledge
                WHERE source_chapter_number BETWEEN @min AND @max
              )
              AND k2.source_chapter_number NOT BETWEEN @min AND @max
            )
            AND is_deleted = 0
        `).run({ min: minOverlap, max: maxOverlap })
        entitiesDeleted = orphanResult.changes
      }

      // 插入章节
      for (const item of items) {
        if (item.chapterNumber >= minOverlap && item.chapterNumber <= maxOverlap && overlapAction === 'overwrite') {
          skipped++
          continue
        }
        // 再次检查跳过策略
        if (item.chapterNumber >= minOverlap && item.chapterNumber <= maxOverlap && overlapAction === 'skip') {
          skipped++
          continue
        }

        // 只在 overwrite 模式下插入非重叠部分，或在 skip 模式下插入非重叠章节
        if (item.chapterNumber >= minOverlap && item.chapterNumber <= maxOverlap) {
          if (overlapAction === 'skip') {
            skipped++
            continue
          }
        }

        // 实际插入
        const id = uuidv4()
        const title = item.title || `第${item.chapterNumber}章`
        const wordCount = item.content.replace(/\s/g, '').length
        db.prepare(`
          INSERT INTO chapter (id, chapter_number, title, content, word_count, status, created_at, updated_at)
          VALUES (@id, @chapterNumber, @title, @content, @wordCount, 'draft', @createdAt, @updatedAt)
        `).run({
          id,
          chapterNumber: item.chapterNumber,
          title,
          content: item.content,
          wordCount,
          createdAt: now,
          updatedAt: now,
        })
        inserted++
      }
    })

    doImport()
    return { inserted, skipped, deleted, knowledgeInvalidated, entitiesDeleted }
  },

  /**
   * 级联清理（批量覆盖导入）
   * 将覆盖范围内的 knowledge 版本标记失效，删除孤儿实体
   */
  cascadeCleanupOnOverwrite(bookId: string, fromChapter: number, toChapter: number): {
    knowledgeInvalidated: number
    entitiesDeleted: number
  } {
    const db = getCurrentBookDb() || openBookDb(bookId)

    const invalidated = db.prepare(`
      UPDATE knowledge
      SET valid_to_chapter = source_chapter_number,
          updated_at = datetime('now')
      WHERE source_chapter_number BETWEEN @min AND @max
        AND valid_to_chapter IS NULL
        AND is_deleted = 0
    `).run({ min: fromChapter, max: toChapter })

    const deleted = db.prepare(`
      DELETE FROM knowledge
      WHERE source_chapter_number BETWEEN @min AND @max
        AND id NOT IN (
          SELECT k2.id FROM knowledge k2
          WHERE k2.entity_name IN (
            SELECT entity_name FROM knowledge
            WHERE source_chapter_number BETWEEN @min AND @max
          )
          AND k2.source_chapter_number NOT BETWEEN @min AND @max
        )
        AND is_deleted = 0
    `).run({ min: fromChapter, max: toChapter })

    return { knowledgeInvalidated: invalidated.changes, entitiesDeleted: deleted.changes }
  },

  /**
   * 修订旧章时级联失效 knowledge 版本
   * 将 source_chapter_number 等于指定章号的有效版本标记为失效
   */
  cascadeKnowledgeVersions(bookId: string, chapterNumber: number): number {
    const db = getCurrentBookDb() || openBookDb(bookId)
    const result = db.prepare(`
      UPDATE knowledge
      SET valid_to_chapter = @chapterNumber,
          updated_at = datetime('now')
      WHERE source_chapter_number = @chapterNumber
        AND valid_to_chapter IS NULL
        AND is_deleted = 0
    `).run({ chapterNumber })
    return result.changes
  },
}

function mapChapter(row: any) {
  return {
    id: row.id,
    chapterNumber: row.chapter_number,
    title: row.title,
    content: row.content,
    wordCount: row.word_count,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export { chapterService }
export type { CreateChapterParams, UpdateChapterParams }
