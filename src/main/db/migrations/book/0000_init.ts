// 0000_init — {book_id}.db 初始建表 + FTS5 虚拟表 + 触发器
// 按 SPEC-02 §4: 全部 12 张业务表

export const INIT_BOOK_SQL = `
-- chapter
CREATE TABLE IF NOT EXISTS chapter (
    id              TEXT PRIMARY KEY,
    chapter_number  INTEGER NOT NULL,
    title           TEXT,
    content         TEXT NOT NULL DEFAULT '',
    word_count      INTEGER DEFAULT 0,
    status          TEXT DEFAULT 'draft',
    created_at      TEXT NOT NULL,
    updated_at      TEXT NOT NULL,
    UNIQUE(chapter_number)
);
CREATE INDEX IF NOT EXISTS idx_chapter_number ON chapter(chapter_number);

-- knowledge
CREATE TABLE IF NOT EXISTS knowledge (
    id                     TEXT PRIMARY KEY,
    entity_name            TEXT NOT NULL,
    entity_type            TEXT,
    attributes             TEXT NOT NULL,
    relations              TEXT,
    source_chapter_number  INTEGER NOT NULL,
    source_span            TEXT,
    valid_from_chapter     INTEGER NOT NULL,
    valid_to_chapter       INTEGER,
    conflict_status        TEXT DEFAULT 'none',
    extraction_batch_id    TEXT,
    is_deleted             INTEGER DEFAULT 0,
    created_at             TEXT NOT NULL,
    updated_at             TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_knowledge_entity ON knowledge(entity_name);
CREATE INDEX IF NOT EXISTS idx_knowledge_chapter ON knowledge(valid_from_chapter, valid_to_chapter);
CREATE INDEX IF NOT EXISTS idx_knowledge_type ON knowledge(entity_type);
CREATE INDEX IF NOT EXISTS idx_knowledge_conflict ON knowledge(conflict_status);

-- knowledge_fts (FTS5 trigram)
CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(
    entity_name,
    entity_type,
    attributes,
    content='knowledge',
    content_rowid='rowid',
    tokenize='trigram'
);

-- FTS5 触发器
CREATE TRIGGER IF NOT EXISTS knowledge_fts_insert AFTER INSERT ON knowledge BEGIN
    INSERT INTO knowledge_fts(rowid, entity_name, entity_type, attributes)
    VALUES (new.rowid, new.entity_name, new.entity_type, new.attributes);
END;

CREATE TRIGGER IF NOT EXISTS knowledge_fts_delete AFTER DELETE ON knowledge BEGIN
    INSERT INTO knowledge_fts(knowledge_fts, rowid, entity_name, entity_type, attributes)
    VALUES ('delete', old.rowid, old.entity_name, old.entity_type, old.attributes);
END;

CREATE TRIGGER IF NOT EXISTS knowledge_fts_update AFTER UPDATE ON knowledge BEGIN
    INSERT INTO knowledge_fts(knowledge_fts, rowid, entity_name, entity_type, attributes)
    VALUES ('delete', old.rowid, old.entity_name, old.entity_type, old.attributes);
    INSERT INTO knowledge_fts(rowid, entity_name, entity_type, attributes)
    VALUES (new.rowid, new.entity_name, new.entity_type, new.attributes);
END;

-- knowledge_alias
CREATE TABLE IF NOT EXISTS knowledge_alias (
    id                TEXT PRIMARY KEY,
    alias_name        TEXT NOT NULL,
    primary_entity_id TEXT NOT NULL,
    created_at        TEXT NOT NULL,
    FOREIGN KEY (primary_entity_id) REFERENCES knowledge(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_alias_unique ON knowledge_alias(alias_name);
CREATE INDEX IF NOT EXISTS idx_alias_entity ON knowledge_alias(primary_entity_id);

-- plot
CREATE TABLE IF NOT EXISTS plot (
    id                     TEXT PRIMARY KEY,
    name                   TEXT NOT NULL,
    description            TEXT,
    chapter_from           INTEGER NOT NULL,
    chapter_to             INTEGER NOT NULL,
    story_time_order       INTEGER,
    narrative_line         TEXT DEFAULT 'main',
    viewpoint_entity_id    TEXT,
    same_event_group_id    TEXT,
    techniques             TEXT,
    foreshadowing          TEXT,
    predecessor_plot_names TEXT,
    internal_graph         TEXT,
    created_at             TEXT NOT NULL,
    updated_at             TEXT NOT NULL,
    FOREIGN KEY (viewpoint_entity_id) REFERENCES knowledge(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_plot_chapter_range ON plot(chapter_from, chapter_to);
CREATE INDEX IF NOT EXISTS idx_plot_narrative_line ON plot(narrative_line);

-- plot_entities
CREATE TABLE IF NOT EXISTS plot_entities (
    plot_id    TEXT NOT NULL,
    entity_id  TEXT NOT NULL,
    PRIMARY KEY (plot_id, entity_id),
    FOREIGN KEY (plot_id) REFERENCES plot(id) ON DELETE CASCADE,
    FOREIGN KEY (entity_id) REFERENCES knowledge(id) ON DELETE CASCADE
) WITHOUT ROWID;

-- plot_chapters
CREATE TABLE IF NOT EXISTS plot_chapters (
    plot_id         TEXT NOT NULL,
    chapter_number  INTEGER NOT NULL,
    PRIMARY KEY (plot_id, chapter_number),
    FOREIGN KEY (plot_id) REFERENCES plot(id) ON DELETE CASCADE
) WITHOUT ROWID;

-- outline_draft
CREATE TABLE IF NOT EXISTS outline_draft (
    id                TEXT PRIMARY KEY,
    title             TEXT NOT NULL,
    description       TEXT,
    target_chapter    INTEGER,
    plot_structure    TEXT,
    entities          TEXT,
    parent_outline_id TEXT,
    sort_order        REAL DEFAULT 0,
    status            TEXT DEFAULT 'planned',
    created_at        TEXT NOT NULL,
    updated_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_outline_sort ON outline_draft(sort_order);
CREATE INDEX IF NOT EXISTS idx_outline_target_chapter ON outline_draft(target_chapter);

-- brainstorm_topic
CREATE TABLE IF NOT EXISTS brainstorm_topic (
    id            TEXT PRIMARY KEY,
    title         TEXT,
    current_tab   TEXT DEFAULT 'brainstorm',
    message_count INTEGER DEFAULT 0,
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_brainstorm_topic_updated ON brainstorm_topic(updated_at DESC);

-- brainstorm_message
CREATE TABLE IF NOT EXISTS brainstorm_message (
    id             TEXT PRIMARY KEY,
    topic_id       TEXT NOT NULL,
    role           TEXT NOT NULL,
    content        TEXT NOT NULL,
    template_id    TEXT,
    knowledge_refs TEXT,
    feedback       INTEGER,
    token_count    INTEGER,
    created_at     TEXT NOT NULL,
    FOREIGN KEY (topic_id) REFERENCES brainstorm_topic(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_brainstorm_msg_topic ON brainstorm_message(topic_id, created_at);

-- brainstorm_template (book-level)
CREATE TABLE IF NOT EXISTS brainstorm_template (
    id           TEXT PRIMARY KEY,
    category     TEXT NOT NULL,
    title        TEXT NOT NULL,
    prompt       TEXT NOT NULL,
    placeholders TEXT,
    sort_order   INTEGER DEFAULT 0,
    created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_brainstorm_tpl_category_book ON brainstorm_template(category, sort_order);

-- todos
CREATE TABLE IF NOT EXISTS todos (
    id           TEXT PRIMARY KEY,
    content      TEXT NOT NULL,
    is_done      INTEGER DEFAULT 0,
    source_type  TEXT DEFAULT 'manual',
    source_id    TEXT,
    sort_order   REAL DEFAULT 0,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL,
    completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_todos_sort ON todos(sort_order);
CREATE INDEX IF NOT EXISTS idx_todos_source ON todos(source_type, source_id);

-- recent_activities
CREATE TABLE IF NOT EXISTS recent_activities (
    id            TEXT PRIMARY KEY,
    activity_type TEXT NOT NULL,
    target_name   TEXT NOT NULL,
    target_id     TEXT NOT NULL,
    created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recent_activities_created ON recent_activities(created_at DESC);
`
