// 0000_init — app.db 初始建表 + 默认数据
// 按 SPEC-02 §4: book, api_config, llm_cache, brainstorm_template (global)

export const INIT_GLOBAL_SQL = `
CREATE TABLE IF NOT EXISTS book (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL,
    cover_path  TEXT,
    model_config     TEXT,
    noun_categories  TEXT,
    description      TEXT,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS api_config (
    id                  INTEGER PRIMARY KEY DEFAULT 1 CHECK(id = 1),
    api_url             TEXT NOT NULL,
    api_key             TEXT NOT NULL,
    flash_model         TEXT NOT NULL DEFAULT 'qwen-1.8b',
    pro_model           TEXT NOT NULL DEFAULT 'gpt-4o-mini',
    thinking_model      TEXT,
    flash_backup_models TEXT,
    pro_backup_models   TEXT,
    degradation_enabled INTEGER DEFAULT 1,
    created_at          TEXT NOT NULL,
    updated_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS llm_cache (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    request_hash  TEXT NOT NULL UNIQUE,
    response_json TEXT NOT NULL,
    model_used    TEXT,
    tokens_used   INTEGER,
    created_at    TEXT NOT NULL,
    expires_at    TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_llm_cache_hash ON llm_cache(request_hash);
CREATE INDEX IF NOT EXISTS idx_llm_cache_expires ON llm_cache(expires_at);

CREATE TABLE IF NOT EXISTS brainstorm_template (
    id           TEXT PRIMARY KEY,
    category     TEXT NOT NULL,
    title        TEXT NOT NULL,
    prompt       TEXT NOT NULL,
    placeholders TEXT,
    sort_order   INTEGER DEFAULT 0,
    created_at   TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_brainstorm_tpl_category ON brainstorm_template(category, sort_order);
`
