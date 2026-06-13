import { v4 as uuidv4 } from 'uuid'
import { openBookDb, getCurrentBookDb } from '../db'

interface CreateTodoInput {
  content: string
  sourceType?: string
  sourceId?: string
}

interface UpdateTodoInput {
  content?: string
  isDone?: boolean
  sortOrder?: number
  completedAt?: string | null
}

const todosService = {
  listByBook(bookId: string) {
    const db = openBookDb(bookId)
    const rows = db.prepare('SELECT * FROM todos ORDER BY is_done ASC, sort_order ASC, created_at DESC').all() as any[]
    return rows.map(mapTodo)
  },

  create(bookId: string, data: CreateTodoInput) {
    const db = getCurrentBookDb() || openBookDb(bookId)
    const id = uuidv4()
    const now = new Date().toISOString()

    db.prepare(`
      INSERT INTO todos (id, content, is_done, source_type, source_id, sort_order, created_at, updated_at)
      VALUES (@id, @content, 0, @sourceType, @sourceId, 0, @createdAt, @updatedAt)
    `).run({
      id,
      content: data.content,
      sourceType: data.sourceType || 'manual',
      sourceId: data.sourceId || null,
      createdAt: now,
      updatedAt: now,
    })

    const row = db.prepare('SELECT * FROM todos WHERE id = @id').get({ id }) as any
    return mapTodo(row)
  },

  update(bookId: string, id: string, data: UpdateTodoInput) {
    const db = openBookDb(bookId)
    const now = new Date().toISOString()

    const sets: string[] = ['updated_at = @updatedAt']
    const values: Record<string, any> = { id, updatedAt: now }

    if (data.content !== undefined) {
      sets.push('content = @content')
      values.content = data.content
    }
    if (data.isDone !== undefined) {
      sets.push('is_done = @isDone')
      values.isDone = data.isDone ? 1 : 0
      if (data.isDone) {
        sets.push('completed_at = @completedAt')
        values.completedAt = now
      } else {
        sets.push('completed_at = NULL')
      }
    }
    if (data.completedAt !== undefined) {
      sets.push('completed_at = @completedAt')
      values.completedAt = data.completedAt || null
    }
    if (data.sortOrder !== undefined) {
      sets.push('sort_order = @sortOrder')
      values.sortOrder = data.sortOrder
    }

    db.prepare(`UPDATE todos SET ${sets.join(', ')} WHERE id = @id`).run(values)
    const row = db.prepare('SELECT * FROM todos WHERE id = @id').get({ id }) as any
    return mapTodo(row)
  },

  delete(bookId: string, id: string) {
    const db = openBookDb(bookId)
    db.prepare('DELETE FROM todos WHERE id = @id').run({ id })
  },

  reorder(bookId: string, orderedIds: string[]) {
    const db = openBookDb(bookId)
    const stmt = db.prepare('UPDATE todos SET sort_order = @sortOrder, updated_at = @updatedAt WHERE id = @id')
    const now = new Date().toISOString()
    const transaction = db.transaction((ids: string[]) => {
      for (let i = 0; i < ids.length; i++) {
        stmt.run({ id: ids[i], sortOrder: i, updatedAt: now })
      }
    })
    transaction(orderedIds)
  },
}

function mapTodo(row: any) {
  return {
    id: row.id,
    content: row.content,
    isDone: row.is_done === 1,
    sourceType: row.source_type,
    sourceId: row.source_id || null,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at || null,
  }
}

export { todosService }
export type { CreateTodoInput, UpdateTodoInput }
