import { v4 as uuidv4 } from 'uuid'
import { openBookDb } from '../db'

// ─── 类型 ───

type OutlineStatus = 'planned' | 'writing' | 'done'

interface OutlineRow {
  id: string
  title: string
  description: string | null
  target_chapter: number | null
  plot_structure: string | null
  entities: string | null
  parent_outline_id: string | null
  sort_order: number
  status: string
  created_at: string
  updated_at: string
}

interface OutlineDraft {
  id: string
  title: string
  description: string | null
  targetChapter: number | null
  plotStructure: unknown | null
  entities: string[]
  parentOutlineId: string | null
  sortOrder: number
  status: OutlineStatus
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
  status?: OutlineStatus
}

interface UpdateOutlineParams {
  title?: string
  description?: string | null
  targetChapter?: number | null
  plotStructure?: unknown | null
  entities?: string[]
  parentOutlineId?: string | null
  status?: OutlineStatus
}

interface ReorderItem {
  id: string
  sortOrder: number
}

// ─── Mapper ───

function mapOutline(row: OutlineRow): OutlineDraft {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    targetChapter: row.target_chapter,
    plotStructure: row.plot_structure ? JSON.parse(row.plot_structure) : null,
    entities: row.entities ? JSON.parse(row.entities) : [],
    parentOutlineId: row.parent_outline_id,
    sortOrder: row.sort_order,
    status: (row.status as OutlineStatus) || 'planned',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

// ─── Service ───

const outlineService = {
  list(bookId: string): OutlineDraft[] {
    const db = openBookDb(bookId)
    const rows = db.prepare('SELECT * FROM outline_draft ORDER BY sort_order ASC, created_at ASC').all() as OutlineRow[]
    return rows.map(mapOutline)
  },

  getById(bookId: string, id: string): OutlineDraft | null {
    const db = openBookDb(bookId)
    const row = db.prepare('SELECT * FROM outline_draft WHERE id = @id').get({ id }) as OutlineRow | undefined
    return row ? mapOutline(row) : null
  },

  create(bookId: string, params: CreateOutlineParams): OutlineDraft {
    const db = openBookDb(bookId)
    const id = uuidv4()
    const now = new Date().toISOString()

    // sort_order 默认放在末尾
    const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as val FROM outline_draft').get() as { val: number }
    const sortOrder = maxSort.val + 1

    db.prepare(`
      INSERT INTO outline_draft (id, title, description, target_chapter, plot_structure,
        entities, parent_outline_id, sort_order, status, created_at, updated_at)
      VALUES (@id, @title, @description, @targetChapter, @plotStructure,
        @entities, @parentOutlineId, @sortOrder, @status, @createdAt, @updatedAt)
    `).run({
      id,
      title: params.title,
      description: params.description || null,
      targetChapter: params.targetChapter || null,
      plotStructure: params.plotStructure ? JSON.stringify(params.plotStructure) : null,
      entities: params.entities ? JSON.stringify(params.entities) : null,
      parentOutlineId: params.parentOutlineId || null,
      sortOrder,
      status: params.status || 'planned',
      createdAt: now,
      updatedAt: now,
    })

    return this.getById(bookId, id)!
  },

  update(bookId: string, id: string, params: UpdateOutlineParams): OutlineDraft | null {
    const db = openBookDb(bookId)
    const existing = this.getById(bookId, id)
    if (!existing) return null

    const now = new Date().toISOString()
    const sets: string[] = ['updated_at = @updatedAt']
    const values: Record<string, any> = { id, updatedAt: now }

    if (params.title !== undefined) { sets.push('title = @title'); values.title = params.title }
    if (params.description !== undefined) { sets.push('description = @description'); values.description = params.description }
    if (params.targetChapter !== undefined) { sets.push('target_chapter = @targetChapter'); values.targetChapter = params.targetChapter }
    if (params.plotStructure !== undefined) { sets.push('plot_structure = @plotStructure'); values.plotStructure = params.plotStructure ? JSON.stringify(params.plotStructure) : null }
    if (params.entities !== undefined) { sets.push('entities = @entities'); values.entities = params.entities ? JSON.stringify(params.entities) : null }
    if (params.parentOutlineId !== undefined) { sets.push('parent_outline_id = @parentOutlineId'); values.parentOutlineId = params.parentOutlineId }
    if (params.status !== undefined) { sets.push('status = @status'); values.status = params.status }

    db.prepare(`UPDATE outline_draft SET ${sets.join(', ')} WHERE id = @id`).run(values)
    return this.getById(bookId, id)
  },

  delete(bookId: string, id: string): void {
    const db = openBookDb(bookId)
    db.prepare('DELETE FROM outline_draft WHERE id = @id').run({ id })
  },

  /** 批量更新 sort_order */
  reorder(bookId: string, items: ReorderItem[]): void {
    const db = openBookDb(bookId)
    const stmt = db.prepare('UPDATE outline_draft SET sort_order = @sortOrder, updated_at = @updatedAt WHERE id = @id')
    const now = new Date().toISOString()

    const transaction = db.transaction(() => {
      for (const item of items) {
        stmt.run({ id: item.id, sortOrder: item.sortOrder, updatedAt: now })
      }
    })

    transaction()
  },
}

export { outlineService }
export type { OutlineDraft, OutlineStatus, CreateOutlineParams, UpdateOutlineParams, ReorderItem }
