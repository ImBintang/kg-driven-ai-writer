import Database from 'better-sqlite3'
import { v4 as uuidv4 } from 'uuid'

/**
 * 插入 app.db 默认数据：
 * - api_config 默认行 (id=1)
 * - 5 条内置 brainstorm_template
 */
export function insertDefaultData(db: Database): void {
  // api_config 默认行
  const existingConfig = db.prepare('SELECT id FROM api_config WHERE id = 1').get()
  if (!existingConfig) {
    db.prepare(`
      INSERT INTO api_config (id, api_url, api_key, flash_model, pro_model, thinking_model, flash_backup_models, pro_backup_models, degradation_enabled, created_at, updated_at)
      VALUES (1, '', '', 'qwen-1.8b', 'gpt-4o-mini', NULL, '["deepseek-v2-lite"]', '["claude-3-haiku"]', 1, datetime('now'), datetime('now'))
    `).run()
  }

  // 5 条内置预设模板
  const existingTemplates = db.prepare('SELECT COUNT(*) as cnt FROM brainstorm_template').get() as { cnt: number }
  if (existingTemplates.cnt === 0) {
    const now = new Date().toISOString()
    const tpls = [
      {
        id: uuidv4(),
        category: '创作脑暴',
        title: '起名助手',
        prompt: '我正在写一本{genre}小说。请基于以下已有设定风格，为{target_type}起 5 个名字：\n设定风格参考：{style_ref}\n要求：{requirements}',
        placeholders: JSON.stringify(['genre', 'target_type', 'style_ref', 'requirements']),
        sortOrder: 1,
        createdAt: now,
      },
      {
        id: uuidv4(),
        category: '创作脑暴',
        title: '设定讨论',
        prompt: '请基于我小说中已有的设定，分析以下设定的合理性和可能存在的逻辑矛盾：\n{setting_description}',
        placeholders: JSON.stringify(['setting_description']),
        sortOrder: 2,
        createdAt: now,
      },
      {
        id: uuidv4(),
        category: '创作脑暴',
        title: '剧情推演',
        prompt: '假设以下事件发生：\n{event_description}\n\n请推演可能产生的连锁反应，包括：\n1. 对主角的影响\n2. 对配角的反应\n3. 对世界格局的改变\n4. 可能的剧情分支',
        placeholders: JSON.stringify(['event_description']),
        sortOrder: 3,
        createdAt: now,
      },
      {
        id: uuidv4(),
        category: '创作脑暴',
        title: '灵感碰撞',
        prompt: '我在写以下场景时卡住了：\n{scene_description}\n\n请给我 3 个不同的发展方向，每个方向包含：\n- 走向概述\n- 优缺点\n- 对后续剧情的影响',
        placeholders: JSON.stringify(['scene_description']),
        sortOrder: 4,
        createdAt: now,
      },
      {
        id: uuidv4(),
        category: '知识问答',
        title: '设定自检',
        prompt: '请检查我小说中与「{topic}」相关的所有设定，列出：\n1. 当前已有的设定条目\n2. 是否存在矛盾或不一致\n3. 建议补充的设定',
        placeholders: JSON.stringify(['topic']),
        sortOrder: 5,
        createdAt: now,
      },
    ]

    const insertTpl = db.prepare(`
      INSERT INTO brainstorm_template (id, category, title, prompt, placeholders, sort_order, created_at)
      VALUES (@id, @category, @title, @prompt, @placeholders, @sortOrder, @createdAt)
    `)

    for (const tpl of tpls) {
      insertTpl.run(tpl)
    }
  }
}
