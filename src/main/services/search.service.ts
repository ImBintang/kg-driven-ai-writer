// 搜索服务 — FTS5 全文检索 + LLM 重排序

import { openBookDb } from '../db'
import { LLMClient } from '../lib/llm-client'

interface SearchResult {
  id: string
  entityName: string
  entityType: string | null
  attributes: Record<string, string>
  sourceChapterNumber: number
  validFromChapter: number
  validToChapter: number | null
  score: number
  rerankScore?: number
  matchSnippet?: string
}

// ─── FTS5 查询净化 ───

function sanitizeQuery(query: string): string {
  // 移除 FTS5 特殊字符，保留中文和字母数字
  return query.replace(/['"*()@!#$%^&]/g, ' ').trim()
}

// ─── FTS5 搜索 ───

function searchFts5(bookId: string, query: string, limit = 20): SearchResult[] {
  const db = openBookDb(bookId)
  const sanitized = sanitizeQuery(query)
  if (!sanitized) return []

  const rows = db
    .prepare(
      `SELECT k.*, fts.rank AS score
       FROM knowledge k
       JOIN knowledge_fts fts ON k.rowid = fts.rowid
       WHERE knowledge_fts MATCH ?
         AND k.is_deleted = 0
       ORDER BY rank
       LIMIT ?`,
    )
    .all(sanitized, limit) as Array<Record<string, unknown>>

  return rows.map((r) => ({
    id: String(r.id || ''),
    entityName: String(r.entity_name || ''),
    entityType: r.entity_type ? String(r.entity_type) : null,
    attributes: safeParseJSON(String(r.attributes || '{}'), {}),
    sourceChapterNumber: Number(r.source_chapter_number || 0),
    validFromChapter: Number(r.valid_from_chapter || 0),
    validToChapter: r.valid_to_chapter ? Number(r.valid_to_chapter) : null,
    score: Number(r.score || 0),
  }))
}

// ─── LLM 重排 ───

async function searchFts5WithRerank(bookId: string, query: string, limit = 20): Promise<SearchResult[]> {
  // 先 FTS5 取候选（多取一点给 LLM 排序）
  const candidates = searchFts5(bookId, query, 20)
  if (candidates.length <= 1) return candidates

  // 构造 LLM 重排 prompt
  const candidateSummary = candidates.map((c, i) => ({
    index: i,
    id: c.id,
    name: c.entityName,
    type: c.entityType,
    attrs: c.attributes,
  }))

  const prompt = `以下是查询「${query}」的候选实体列表。请按与查询的相关度从高到低重新排序，只返回 JSON 数字索引数组（如 [3,1,0,2]）：\n\n${JSON.stringify(candidateSummary, null, 2)}`

  const client = new LLMClient()
  if (client.isMockMode) {
    // Mock 模式：简单反转顺序当作"重排"
    return candidates.reverse().map((c, i) => ({ ...c, rerankScore: candidates.length - i }))
  }

  try {
    const res = await client.chat(
      [{ role: 'user', content: prompt }],
      { modelTier: 'pro', temperature: 0, maxTokens: 200 },
    )

    // 解析 LLM 返回的索引数组
    const raw = res.message.content.trim()
    const match = raw.match(/\[([\d,\s]+)\]/)
    if (match) {
      const indices = JSON.parse(match[0]) as number[]
      const rankMap = new Map(indices.map((idx, rank) => [idx, rank]))
      return candidates
        .filter((_, i) => rankMap.has(i))
        .sort((a, b) => {
          const ra = rankMap.get(candidates.indexOf(a)) ?? 999
          const rb = rankMap.get(candidates.indexOf(b)) ?? 999
          return ra - rb
        })
        .map((c) => ({ ...c, rerankScore: candidates.indexOf(c) }))
    }
  } catch {
    // LLM 重排失败，返回 FTS5 原始排序
  }

  return candidates
}

// ─── JSON 安全解析 ───

function safeParseJSON<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

export { searchFts5, searchFts5WithRerank }
export type { SearchResult }
