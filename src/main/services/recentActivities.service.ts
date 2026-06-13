import { v4 as uuidv4 } from 'uuid'
import { openBookDb } from '../db'

interface CreateActivityInput {
  activityType: string
  targetName: string
  targetId: string
}

const recentActivitiesService = {
  listByBook(bookId: string, limit: number = 10) {
    const db = openBookDb(bookId)
    const rows = db.prepare(
      'SELECT * FROM recent_activities ORDER BY created_at DESC LIMIT @limit'
    ).all({ limit }) as any[]
    return rows.map(mapActivity)
  },

  create(bookId: string, data: CreateActivityInput) {
    const db = openBookDb(bookId)
    const id = uuidv4()
    const now = new Date().toISOString()

    db.prepare(`
      INSERT INTO recent_activities (id, activity_type, target_name, target_id, created_at)
      VALUES (@id, @activityType, @targetName, @targetId, @createdAt)
    `).run({
      id,
      activityType: data.activityType,
      targetName: data.targetName,
      targetId: data.targetId,
      createdAt: now,
    })

    const row = db.prepare('SELECT * FROM recent_activities WHERE id = @id').get({ id }) as any
    return mapActivity(row)
  },
}

function mapActivity(row: any) {
  return {
    id: row.id,
    activityType: row.activity_type,
    targetName: row.target_name,
    targetId: row.target_id,
    createdAt: row.created_at,
  }
}

export { recentActivitiesService }
export type { CreateActivityInput }
