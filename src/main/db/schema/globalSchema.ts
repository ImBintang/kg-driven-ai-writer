import { sqliteTable, text, integer, primaryKey } from 'drizzle-orm/sqlite-core'

// app.db — 全局书籍注册表
export const book = sqliteTable('book', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  coverPath: text('cover_path'),
  modelConfig: text('model_config'),
  nounCategories: text('noun_categories'),
  description: text('description'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
})

// api_config — 全局单行
export const apiConfig = sqliteTable('api_config', {
  id: integer('id').primaryKey().default(1),
  apiUrl: text('api_url').notNull(),
  apiKey: text('api_key').notNull(),
  flashModel: text('flash_model').notNull().default('qwen-1.8b'),
  proModel: text('pro_model').notNull().default('gpt-4o-mini'),
  thinkingModel: text('thinking_model'),
  flashBackupModels: text('flash_backup_models'),
  proBackupModels: text('pro_backup_models'),
  degradationEnabled: integer('degradation_enabled').default(1),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
})

// llm_cache — LLM 响应缓存
export const llmCache = sqliteTable('llm_cache', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  requestHash: text('request_hash').notNull().unique(),
  responseJson: text('response_json').notNull(),
  modelUsed: text('model_used'),
  tokensUsed: integer('tokens_used'),
  createdAt: text('created_at').notNull(),
  expiresAt: text('expires_at').notNull(),
})

// 全局 brainstorm_template（预设模板，cross-book）
export const globalBrainstormTemplate = sqliteTable('brainstorm_template', {
  id: text('id').primaryKey(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  prompt: text('prompt').notNull(),
  placeholders: text('placeholders'),
  sortOrder: integer('sort_order').default(0),
  createdAt: text('created_at').notNull(),
})
