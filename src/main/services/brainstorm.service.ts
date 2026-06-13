// S9: BrainstormService — 话题/消息/模板 CRUD
import { v4 as uuidv4 } from 'uuid'
import { openBookDb, getAppDb } from '../db'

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

const brainstormService = {
  // ─── Topic ───

  createTopic(
    bookId: string,
    params: { title?: string; currentTab?: string },
  ): BrainstormTopic {
    const db = openBookDb(bookId)
    const id = uuidv4()
    const now = new Date().toISOString()
    const title = params.title || `新话题 ${now.slice(5, 10)} ${now.slice(11, 16)}`
    const currentTab = params.currentTab || 'brainstorm'

    db.prepare(`
      INSERT INTO brainstorm_topic (id, title, current_tab, message_count, created_at, updated_at)
      VALUES (@id, @title, @currentTab, 0, @createdAt, @updatedAt)
    `).run({ id, title, currentTab, createdAt: now, updatedAt: now })

    return { id, title, currentTab, messageCount: 0, createdAt: now, updatedAt: now }
  },

  listTopics(bookId: string): BrainstormTopic[] {
    const db = openBookDb(bookId)
    const rows = db.prepare(
      'SELECT * FROM brainstorm_topic ORDER BY updated_at DESC',
    ).all() as Record<string, unknown>[]
    return rows.map(mapTopic)
  },

  getTopic(bookId: string, id: string): BrainstormTopic | null {
    const db = openBookDb(bookId)
    const row = db.prepare('SELECT * FROM brainstorm_topic WHERE id = @id').get({ id }) as Record<string, unknown> | undefined
    return row ? mapTopic(row) : null
  },

  updateTopic(bookId: string, id: string, params: { title?: string }): BrainstormTopic | null {
    const db = openBookDb(bookId)
    const now = new Date().toISOString()
    if (params.title !== undefined) {
      db.prepare(
        'UPDATE brainstorm_topic SET title = @title, updated_at = @now WHERE id = @id',
      ).run({ title: params.title, now, id })
    }
    return this.getTopic(bookId, id)
  },

  deleteTopic(bookId: string, id: string): void {
    const db = openBookDb(bookId)
    db.prepare('DELETE FROM brainstorm_topic WHERE id = @id').run({ id })
  },

  // ─── Message ───

  addMessage(
    bookId: string,
    params: {
      topicId: string
      role: string
      content: string
      templateId?: string
      tokenCount?: number
    },
  ): BrainstormMessage {
    const db = openBookDb(bookId)
    const id = uuidv4()
    const now = new Date().toISOString()

    db.prepare(`
      INSERT INTO brainstorm_message (id, topic_id, role, content, template_id, created_at)
      VALUES (@id, @topicId, @role, @content, @templateId, @createdAt)
    `).run({
      id,
      topicId: params.topicId,
      role: params.role,
      content: params.content,
      templateId: params.templateId || null,
      createdAt: now,
    })

    // 更新 topic 的消息数和时间
    db.prepare(`
      UPDATE brainstorm_topic
      SET message_count = message_count + 1,
          updated_at = @now
      WHERE id = @topicId
    `).run({ now, topicId: params.topicId })

    return {
      id,
      topicId: params.topicId,
      role: params.role,
      content: params.content,
      templateId: params.templateId || null,
      knowledgeRefs: null,
      feedback: null,
      tokenCount: params.tokenCount || null,
      createdAt: now,
    }
  },

  listMessages(bookId: string, topicId: string): BrainstormMessage[] {
    const db = openBookDb(bookId)
    const rows = db.prepare(
      'SELECT * FROM brainstorm_message WHERE topic_id = @topicId ORDER BY created_at ASC',
    ).all({ topicId }) as Record<string, unknown>[]
    return rows.map(mapMessage)
  },

  updateFeedback(bookId: string, messageId: string, feedback: 1 | -1): void {
    const db = openBookDb(bookId)
    db.prepare(
      'UPDATE brainstorm_message SET feedback = @feedback WHERE id = @id',
    ).run({ feedback, id: messageId })
  },

  // ─── Template ───

  listTemplates(bookId: string): BrainstormTemplate[] {
    const appDb = getAppDb()
    const bookDb = openBookDb(bookId)

    // 合并 app.db 全局模板 + book 级模板
    const globalRows = appDb
      .prepare('SELECT * FROM brainstorm_template ORDER BY sort_order ASC')
      .all() as Record<string, unknown>[]
    const bookRows = bookDb
      .prepare('SELECT * FROM brainstorm_template ORDER BY sort_order ASC')
      .all() as Record<string, unknown>[]

    return [...globalRows.map(mapTemplate), ...bookRows.map(mapTemplate)]
  },

  createTemplate(
    bookId: string,
    params: { category: string; title: string; prompt: string; placeholders: string[] },
  ): BrainstormTemplate {
    const db = openBookDb(bookId)
    const id = uuidv4()
    const now = new Date().toISOString()

    const maxOrder = db
      .prepare('SELECT COALESCE(MAX(sort_order), 0) as val FROM brainstorm_template')
      .get() as { val: number }
    const sortOrder = maxOrder.val + 1

    db.prepare(`
      INSERT INTO brainstorm_template (id, category, title, prompt, placeholders, sort_order, created_at)
      VALUES (@id, @cat, @title, @prompt, @placeholders, @sortOrder, @createdAt)
    `).run({
      id,
      cat: params.category,
      title: params.title,
      prompt: params.prompt,
      placeholders: JSON.stringify(params.placeholders),
      sortOrder,
      createdAt: now,
    })

    return { id, category: params.category, title: params.title, prompt: params.prompt, placeholders: params.placeholders, sortOrder, createdAt: now }
  },

  deleteTemplate(bookId: string, id: string): void {
    const db = openBookDb(bookId)
    db.prepare('DELETE FROM brainstorm_template WHERE id = @id').run({ id })
  },

  // ─── Export ───

  exportTopicToMarkdown(bookId: string, topicId: string): string {
    const topic = this.getTopic(bookId, topicId)
    const messages = this.listMessages(bookId, topicId)

    let md = `# ${topic?.title || '构思讨论'}\n`
    md += `> 创建于 ${topic?.createdAt || ''}\n\n---\n\n`

    for (const msg of messages) {
      const role = msg.role === 'user' ? '**我**' : '**AI**'
      const time = new Date(msg.createdAt).toLocaleString('zh-CN')
      md += `### ${role} (${time})\n\n${msg.content}\n\n---\n\n`
    }

    return md
  },

  exportTemplate(template: BrainstormTemplate): string {
    return JSON.stringify(
      {
        category: template.category,
        title: template.title,
        prompt: template.prompt,
        placeholders: template.placeholders,
      },
      null,
      2,
    )
  },

  importTemplate(
    bookId: string,
    json: string,
  ): BrainstormTemplate {
    const parsed = JSON.parse(json)
    if (!parsed.title || !parsed.prompt) {
      throw new Error('模板格式不正确：缺少 title 或 prompt')
    }
    return this.createTemplate(bookId, {
      category: parsed.category || '自定义',
      title: parsed.title,
      prompt: parsed.prompt,
      placeholders: parsed.placeholders || [],
    })
  },
}

// ─── 映射函数 ───

function mapTopic(row: Record<string, unknown>): BrainstormTopic {
  return {
    id: String(row.id),
    title: row.title as string | null,
    currentTab: String(row.current_tab || 'brainstorm'),
    messageCount: Number(row.message_count || 0),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

function mapMessage(row: Record<string, unknown>): BrainstormMessage {
  return {
    id: String(row.id),
    topicId: String(row.topic_id),
    role: String(row.role),
    content: String(row.content),
    templateId: row.template_id as string | null,
    knowledgeRefs: row.knowledge_refs as string | null,
    feedback: row.feedback as number | null,
    tokenCount: row.token_count as number | null,
    createdAt: String(row.created_at),
  }
}

function mapTemplate(row: Record<string, unknown>): BrainstormTemplate {
  let placeholders: string[] = []
  if (row.placeholders) {
    try {
      placeholders = JSON.parse(String(row.placeholders))
    } catch {
      placeholders = []
    }
  }
  return {
    id: String(row.id),
    category: String(row.category),
    title: String(row.title),
    prompt: String(row.prompt),
    placeholders,
    sortOrder: Number(row.sort_order || 0),
    createdAt: String(row.created_at),
  }
}

export { brainstormService }
export type { BrainstormTopic, BrainstormMessage, BrainstormTemplate }
