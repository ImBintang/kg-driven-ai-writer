import { sqliteTable, text, integer, real, uniqueIndex, index, primaryKey } from 'drizzle-orm/sqlite-core'

// chapter — 章节
export const chapter = sqliteTable('chapter', {
  id: text('id').primaryKey(),
  chapterNumber: integer('chapter_number').notNull(),
  title: text('title'),
  content: text('content').notNull().default(''),
  wordCount: integer('word_count').default(0),
  status: text('status').default('draft'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
}, (table) => ({
  uniqueChapter: uniqueIndex('idx_chapter_number').on(table.chapterNumber),
}))

// knowledge — 实体知识
export const knowledge = sqliteTable('knowledge', {
  id: text('id').primaryKey(),
  entityName: text('entity_name').notNull(),
  entityType: text('entity_type'),
  attributes: text('attributes').notNull(),
  relations: text('relations'),
  sourceChapterNumber: integer('source_chapter_number').notNull(),
  sourceSpan: text('source_span'),
  validFromChapter: integer('valid_from_chapter').notNull(),
  validToChapter: integer('valid_to_chapter'),
  conflictStatus: text('conflict_status').default('none'),
  extractionBatchId: text('extraction_batch_id'),
  isDeleted: integer('is_deleted').default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
}, (table) => ({
  idxEntity: index('idx_knowledge_entity').on(table.entityName),
  idxChapter: index('idx_knowledge_chapter').on(table.validFromChapter, table.validToChapter),
  idxType: index('idx_knowledge_type').on(table.entityType),
  idxConflict: index('idx_knowledge_conflict').on(table.conflictStatus),
}))

// knowledge_alias — 实体别名关联
export const knowledgeAlias = sqliteTable('knowledge_alias', {
  id: text('id').primaryKey(),
  aliasName: text('alias_name').notNull().unique(),
  primaryEntityId: text('primary_entity_id').notNull().references(() => knowledge.id, { onDelete: 'cascade' }),
  createdAt: text('created_at').notNull(),
}, (table) => ({
  idxAliasEntity: index('idx_alias_entity').on(table.primaryEntityId),
}))

// plot — 情节
export const plot = sqliteTable('plot', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  chapterFrom: integer('chapter_from').notNull(),
  chapterTo: integer('chapter_to').notNull(),
  storyTimeOrder: integer('story_time_order'),
  narrativeLine: text('narrative_line').default('main'),
  viewpointEntityId: text('viewpoint_entity_id').references(() => knowledge.id, { onDelete: 'set null' }),
  sameEventGroupId: text('same_event_group_id'),
  techniques: text('techniques'),
  foreshadowing: text('foreshadowing'),
  predecessorPlotNames: text('predecessor_plot_names'),
  internalGraph: text('internal_graph'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
}, (table) => ({
  idxChapterRange: index('idx_plot_chapter_range').on(table.chapterFrom, table.chapterTo),
  idxNarrativeLine: index('idx_plot_narrative_line').on(table.narrativeLine),
}))

// plot_entities — 情节-实体关联
export const plotEntities = sqliteTable('plot_entities', {
  plotId: text('plot_id').notNull().references(() => plot.id, { onDelete: 'cascade' }),
  entityId: text('entity_id').notNull().references(() => knowledge.id, { onDelete: 'cascade' }),
}, (table) => ({
  pk: primaryKey({ columns: [table.plotId, table.entityId] }),
}))

// plot_chapters — 情节-章节精确映射
export const plotChapters = sqliteTable('plot_chapters', {
  plotId: text('plot_id').notNull().references(() => plot.id, { onDelete: 'cascade' }),
  chapterNumber: integer('chapter_number').notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.plotId, table.chapterNumber] }),
}))

// outline_draft — 大纲草稿
export const outlineDraft = sqliteTable('outline_draft', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description'),
  targetChapter: integer('target_chapter'),
  plotStructure: text('plot_structure'),
  entities: text('entities'),
  parentOutlineId: text('parent_outline_id'),
  sortOrder: real('sort_order').default(0),
  status: text('status').default('planned'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
}, (table) => ({
  idxSort: index('idx_outline_sort').on(table.sortOrder),
  idxTargetChapter: index('idx_outline_target_chapter').on(table.targetChapter),
}))

// brainstorm_topic — 脑暴话题
export const brainstormTopic = sqliteTable('brainstorm_topic', {
  id: text('id').primaryKey(),
  title: text('title'),
  currentTab: text('current_tab').default('brainstorm'),
  messageCount: integer('message_count').default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
}, (table) => ({
  idxUpdated: index('idx_brainstorm_topic_updated').on(table.updatedAt),
}))

// brainstorm_message — 脑暴对话消息
export const brainstormMessage = sqliteTable('brainstorm_message', {
  id: text('id').primaryKey(),
  topicId: text('topic_id').notNull().references(() => brainstormTopic.id, { onDelete: 'cascade' }),
  role: text('role').notNull(),
  content: text('content').notNull(),
  templateId: text('template_id'),
  knowledgeRefs: text('knowledge_refs'),
  feedback: integer('feedback'),
  tokenCount: integer('token_count'),
  createdAt: text('created_at').notNull(),
})

// 书籍专属 brainstorm_template
export const bookBrainstormTemplate = sqliteTable('brainstorm_template', {
  id: text('id').primaryKey(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  prompt: text('prompt').notNull(),
  placeholders: text('placeholders'),
  sortOrder: integer('sort_order').default(0),
  createdAt: text('created_at').notNull(),
}, (table) => ({
  idxCategory: index('idx_brainstorm_tpl_category').on(table.category, table.sortOrder),
}))

// todos — 待办事项
export const todos = sqliteTable('todos', {
  id: text('id').primaryKey(),
  content: text('content').notNull(),
  isDone: integer('is_done').default(0),
  sourceType: text('source_type').default('manual'),
  sourceId: text('source_id'),
  sortOrder: real('sort_order').default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  completedAt: text('completed_at'),
}, (table) => ({
  idxSort: index('idx_todos_sort').on(table.sortOrder),
  idxSource: index('idx_todos_source').on(table.sourceType, table.sourceId),
}))

// recent_activities — 最近动态
export const recentActivities = sqliteTable('recent_activities', {
  id: text('id').primaryKey(),
  activityType: text('activity_type').notNull(),
  targetName: text('target_name').notNull(),
  targetId: text('target_id').notNull(),
  createdAt: text('created_at').notNull(),
}, (table) => ({
  idxCreated: index('idx_recent_activities_created').on(table.createdAt),
}))
