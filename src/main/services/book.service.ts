import { v4 as uuidv4 } from 'uuid'
import { getAppDb, getDataPath, initBookDatabase, openBookDb, getCurrentBookDb, closeBookDb, deleteBookDatabase, getDbPath } from '../db'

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

const bookService = {
  create(params: CreateBookParams) {
    const appDb = getAppDb()
    const id = uuidv4()
    const now = new Date().toISOString()

    appDb.prepare(`
      INSERT INTO book (id, title, description, noun_categories, created_at, updated_at)
      VALUES (@id, @title, @description, @nounCategories, @createdAt, @updatedAt)
    `).run({
      id,
      title: params.title,
      description: params.description || null,
      nounCategories: params.nounCategories ? JSON.stringify(params.nounCategories) : null,
      createdAt: now,
      updatedAt: now,
    })

    // 初始化书籍独立数据库
    initBookDatabase(id)

    return {
      id,
      title: params.title,
      coverPath: null,
      modelConfig: null,
      nounCategories: params.nounCategories || [],
      description: params.description || null,
      createdAt: now,
      updatedAt: now,
    }
  },

  list() {
    const appDb = getAppDb()
    const rows = appDb.prepare('SELECT * FROM book ORDER BY updated_at DESC').all() as any[]
    return rows.map(mapBook)
  },

  getById(id: string) {
    const appDb = getAppDb()
    const row = appDb.prepare('SELECT * FROM book WHERE id = @id').get({ id }) as any
    return row ? mapBook(row) : null
  },

  update(id: string, params: UpdateBookParams) {
    const appDb = getAppDb()
    const now = new Date().toISOString()

    const sets: string[] = ['updated_at = @updatedAt']
    const values: Record<string, any> = { id, updatedAt: now }

    if (params.title !== undefined) {
      sets.push('title = @title')
      values.title = params.title
    }
    if (params.description !== undefined) {
      sets.push('description = @description')
      values.description = params.description
    }
    if (params.coverPath !== undefined) {
      sets.push('cover_path = @coverPath')
      values.coverPath = params.coverPath
    }
    if (params.nounCategories !== undefined) {
      sets.push('noun_categories = @nounCategories')
      values.nounCategories = JSON.stringify(params.nounCategories)
    }
    if (params.modelConfig !== undefined) {
      sets.push('model_config = @modelConfig')
      values.modelConfig = JSON.stringify(params.modelConfig)
    }

    appDb.prepare(`UPDATE book SET ${sets.join(', ')} WHERE id = @id`).run(values)
    return this.getById(id)
  },

  delete(id: string) {
    const appDb = getAppDb()
    // 先关闭连接再删文件
    if (getCurrentBookDb()) {
      closeBookDb()
    }
    deleteBookDatabase(id)

    // 清理 workspace
    const fs = require('fs')
    const path = require('path')
    const workspacePath = path.join(getDataPath(), 'workspace', id)
    if (fs.existsSync(workspacePath)) {
      fs.rmSync(workspacePath, { recursive: true, force: true })
    }

    appDb.prepare('DELETE FROM book WHERE id = @id').run({ id })
  },

  /**
   * 首页统计面板数据聚合查询
   * 打开书籍 db，执行多语句聚合，返回 StatsPanelData
   */
  getStats(bookId: string): StatsPanelData {
    // 临时打开书籍 db（如果当前不是该书籍的话）
    const currentDb = getCurrentBookDb()
    const needClose = !currentDb || getDbPath(bookId) !== getDbPath('_') // 简化判断：始终 openBookDb（内部处理关闭）
    const db = openBookDb(bookId)

    try {
      const totalWords = (db.prepare('SELECT COALESCE(SUM(word_count), 0) as val FROM chapter').get() as any).val as number
      const totalChapters = (db.prepare('SELECT COUNT(*) as val FROM chapter').get() as any).val as number
      const totalEntities = (db.prepare("SELECT COUNT(*) as val FROM knowledge WHERE is_deleted = 0 AND valid_to_chapter IS NULL").get() as any).val as number
      const totalPlots = (db.prepare('SELECT COUNT(*) as val FROM plot').get() as any).val as number
      const pendingForeshadowingTodos = (db.prepare("SELECT COUNT(*) as val FROM todos WHERE source_type = 'foreshadowing' AND is_done = 0").get() as any).val as number
      const pendingConflicts = (db.prepare("SELECT COUNT(*) as val FROM knowledge WHERE conflict_status = 'pending'").get() as any).val as number

      // 实体分布
      const distRows = db.prepare(
        "SELECT entity_type, COUNT(*) as cnt FROM knowledge WHERE is_deleted = 0 AND valid_to_chapter IS NULL AND entity_type IS NOT NULL GROUP BY entity_type"
      ).all() as any[]
      const entityDistribution: Record<string, number> = {}
      for (const r of distRows) {
        entityDistribution[r.entity_type] = r.cnt
      }

      // 图谱概览（节点 = 有效实体数，边 = 从 relations JSON 提取）
      const nodes = totalEntities
      let edges = 0
      const relRows = db.prepare("SELECT relations FROM knowledge WHERE is_deleted = 0 AND valid_to_chapter IS NULL AND relations IS NOT NULL").all() as any[]
      for (const r of relRows) {
        try {
          const rels = JSON.parse(r.relations)
          if (Array.isArray(rels)) edges += rels.length
        } catch { /* ignore parse errors */ }
      }
      const graphStats = { nodes, edges }

      return {
        totalWords,
        totalChapters,
        totalEntities,
        totalPlots,
        pendingForeshadowingTodos,
        entityDistribution,
        graphStats,
        pendingConflicts,
      }
    } finally {
      // 如果之前有另外的书籍 db 在连接，恢复之
      if (needClose) closeBookDb()
      // Note: 简化处理——如果之前有 different book 打开，不做恢复（S0 暂不涉及多书切换的复杂场景）
    }
  },
}

function mapBook(row: any) {
  return {
    id: row.id,
    title: row.title,
    coverPath: row.cover_path || null,
    modelConfig: row.model_config ? JSON.parse(row.model_config) : null,
    nounCategories: row.noun_categories ? JSON.parse(row.noun_categories) : [],
    description: row.description || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export { bookService }
export type { CreateBookParams, UpdateBookParams, StatsPanelData }
