// S4: 真实 LLM 客户端 — 支持 API 调用、缓存、降级、连接测试
// 当 api_config 表无有效 api_key 时保持 mock 模式（向后兼容）

import { createHash } from 'crypto'
import { getAppDb } from '../db'

// ─── 类型定义 ───

interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface ChatOptions {
  modelTier?: 'flash' | 'pro' | 'thinking'
  temperature?: number
  maxTokens?: number
  modelOverride?: string
}

interface LLMResponse {
  message: ChatMessage
  tokensUsed: number
  model: string
  finishReason: 'stop' | 'length' | 'error'
}

interface TestResult {
  success: boolean
  modelName: string
  latencyMs: number
  error?: string
  errorCode?: 'network' | 'auth' | 'model_not_found' | 'timeout' | 'unknown'
}

interface ApiConfigRow {
  apiUrl: string
  apiKey: string
  flashModel: string
  proModel: string
  thinkingModel: string | null
  flashBackupModels: string | null  // JSON array string
  proBackupModels: string | null    // JSON array string
  degradationEnabled: number        // 0 or 1
}

// ─── 超时配置 ───

const TIMEOUT_MS: Record<string, number> = {
  flash: 15000,
  pro: 30000,
  thinking: 120000,
}

// ─── 降级路径 ───

const DEGRADATION_PATHS: Record<string, string[]> = {
  thinking: ['thinking', 'pro', 'flash'],
  pro: ['pro', 'flash'],
  flash: ['flash'],
}

class LLMClient {
  private config: ApiConfigRow | null
  private mockMode: boolean

  constructor() {
    this.config = null
    this.mockMode = true

    try {
      const db = getAppDb()
      if (db) {
        const row = db
          .prepare('SELECT * FROM api_config WHERE id = 1')
          .get() as Record<string, unknown> | undefined
        if (row && row.api_key && String(row.api_key).trim() !== '') {
          this.config = {
            apiUrl: String(row.api_url || ''),
            apiKey: String(row.api_key),
            flashModel: String(row.flash_model || 'qwen-1.8b'),
            proModel: String(row.pro_model || 'gpt-4o-mini'),
            thinkingModel: row.thinking_model ? String(row.thinking_model) : null,
            flashBackupModels: row.flash_backup_models ? String(row.flash_backup_models) : null,
            proBackupModels: row.pro_backup_models ? String(row.pro_backup_models) : null,
            degradationEnabled: row.degradation_enabled !== undefined ? Number(row.degradation_enabled) : 1,
          }
          this.mockMode = false
        }
      }
    } catch {
      // db 未初始化或读取失败，保持 mock
    }
  }

  get isMockMode(): boolean {
    return this.mockMode
  }

  // ─── 主 API 调用 ───

  async chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<LLMResponse> {
    if (this.mockMode || !this.config) {
      return this.mockError()
    }

    const tier = options.modelTier || 'pro'
    const targetModel = options.modelOverride || this.getPrimaryModel(tier)
    const cacheKey = this.getCacheKey(messages, targetModel)

    // 查缓存
    const cached = this.checkCache(cacheKey)
    if (cached) {
      return cached
    }

    // 降级调用
    try {
      const result = await this.callWithDegradation(messages, tier, options)
      // 写入缓存
      this.setCache(cacheKey, result)
      return result
    } catch (err) {
      return {
        message: { role: 'assistant', content: '' },
        tokensUsed: 0,
        model: targetModel,
        finishReason: 'error',
      }
    }
  }

  // ─── 连接测试 ───

  async testConnection(modelTier: 'flash' | 'pro' | 'thinking'): Promise<TestResult> {
    if (!this.config) {
      return {
        success: false,
        modelName: '',
        latencyMs: 0,
        error: '未配置 API',
        errorCode: 'auth',
      }
    }

    const model = this.getPrimaryModel(modelTier)
    const start = Date.now()

    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS[modelTier] || 30000)

      const res = await fetch(`${this.config.apiUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 5,
          temperature: 0,
        }),
        signal: controller.signal,
      })

      clearTimeout(timeout)
      const latencyMs = Date.now() - start

      if (res.ok) {
        return { success: true, modelName: model, latencyMs }
      }

      if (res.status === 401 || res.status === 403) {
        return { success: false, modelName: model, latencyMs, error: '认证失败，请检查 API Key', errorCode: 'auth' }
      }
      if (res.status === 404) {
        return { success: false, modelName: model, latencyMs, error: `模型 ${model} 不存在`, errorCode: 'model_not_found' }
      }
      return { success: false, modelName: model, latencyMs, error: `HTTP ${res.status}`, errorCode: 'unknown' }
    } catch (err: unknown) {
      const latencyMs = Date.now() - start
      if (err instanceof Error && err.name === 'AbortError') {
        return { success: false, modelName: model, latencyMs, error: '连接超时', errorCode: 'timeout' }
      }
      return {
        success: false,
        modelName: model,
        latencyMs,
        error: err instanceof Error ? err.message : '未知网络错误',
        errorCode: 'network',
      }
    }
  }

  // ─── 降级调用实现 ───

  private async callWithDegradation(
    messages: ChatMessage[],
    targetTier: string,
    options: ChatOptions,
  ): Promise<LLMResponse> {
    const tiers = DEGRADATION_PATHS[targetTier] || [targetTier]
    const degradationEnabled = this.config?.degradationEnabled !== 0

    for (const tier of tiers) {
      const models = this.getModelsForTier(tier)
      for (const model of models) {
        try {
          return await this.callModel(messages, model, tier, options)
        } catch (err) {
          // 认证失败 / 模型不存在 不重试
          if (err instanceof Error && err.message.includes('AUTH')) {
            throw err
          }
          // 其他错误继续下一个模型
        }
      }

      // 同层模型全部失败，下一层
      if (!degradationEnabled) break
    }

    throw new Error(`全部模型调用失败，路径：${tiers.join('→')}`)
  }

  private async callModel(
    messages: ChatMessage[],
    model: string,
    tier: string,
    options: ChatOptions,
  ): Promise<LLMResponse> {
    if (!this.config) {
      throw new Error('AUTH: 未配置 API')
    }

    const controller = new AbortController()
    const timeoutMs = TIMEOUT_MS[tier] || 30000
    const timeout = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const res = await fetch(`${this.config.apiUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
          temperature: options.temperature ?? 0.3,
          max_tokens: options.maxTokens ?? 4096,
        }),
        signal: controller.signal,
      })

      clearTimeout(timeout)

      if (res.status === 401 || res.status === 403) {
        throw new Error('AUTH: 认证失败')
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '')
        throw new Error(`API 调用失败 (${res.status}): ${errText.slice(0, 200)}`)
      }

      const body = await res.json() as {
        choices: Array<{ message: { role: string; content: string }; finish_reason: string }>
        usage?: { total_tokens: number }
        model: string
      }

      return {
        message: {
          role: body.choices[0]?.message?.role as 'assistant' || 'assistant',
          content: body.choices[0]?.message?.content || '',
        },
        tokensUsed: body.usage?.total_tokens || 0,
        model: body.model || model,
        finishReason: (body.choices[0]?.finish_reason as LLMResponse['finishReason']) || 'stop',
      }
    } catch (err) {
      clearTimeout(timeout)
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(`模型 ${model} 超时 (${timeoutMs}ms)`)
      }
      throw err
    }
  }

  // ─── 模型选择 ───

  private getPrimaryModel(tier: string): string {
    if (!this.config) return ''
    switch (tier) {
      case 'flash':
        return this.config.flashModel
      case 'pro':
        return this.config.proModel
      case 'thinking':
        return this.config.thinkingModel || this.config.proModel
      default:
        return this.config.proModel
    }
  }

  private getModelsForTier(tier: string): string[] {
    const primary = this.getPrimaryModel(tier)
    if (!primary) return []

    const models: string[] = [primary]

    // 追加备用模型（JSON 数组格式，如 '["gpt-4o-mini","deepseek-v2"]'）
    let backupJSON: string | null = null
    if (tier === 'flash') {
      backupJSON = this.config?.flashBackupModels || null
    } else if (tier === 'pro') {
      backupJSON = this.config?.proBackupModels || null
    }

    if (backupJSON) {
      try {
        const parsed = JSON.parse(backupJSON)
        if (Array.isArray(parsed)) {
          for (const m of parsed) {
            if (typeof m === 'string' && m.trim() && !models.includes(m.trim())) {
              models.push(m.trim())
            }
          }
        }
      } catch {
        // 备用模型 JSON 解析失败，忽略
      }
    }

    return models
  }

  // ─── 缓存 ───

  private getCacheKey(messages: ChatMessage[], model: string): string {
    const payload = JSON.stringify({ messages, model })
    return createHash('sha256').update(payload).digest('hex')
  }

  private checkCache(hash: string): LLMResponse | null {
    try {
      const db = getAppDb()
      const row = db
        .prepare(
          `SELECT response_json, model_used, tokens_used FROM llm_cache
           WHERE request_hash = ? AND expires_at > datetime('now')`,
        )
        .get(hash) as { response_json: string; model_used: string; tokens_used: number } | undefined

      if (row) {
        const parsed = JSON.parse(row.response_json)
        return {
          message: parsed.message,
          tokensUsed: parsed.tokensUsed || row.tokens_used,
          model: row.model_used || '',
          finishReason: 'stop',
        }
      }
    } catch {
      // 缓存读取失败，忽略
    }
    return null
  }

  private setCache(hash: string, response: LLMResponse): void {
    try {
      const db = getAppDb()
      db.prepare(
        `INSERT OR REPLACE INTO llm_cache (request_hash, response_json, model_used, tokens_used, created_at, expires_at)
         VALUES (?, ?, ?, ?, datetime('now'), datetime('now', '+7 days'))`,
      ).run(hash, JSON.stringify(response), response.model, response.tokensUsed)
    } catch {
      // 缓存写入失败，忽略
    }
  }

  // ─── Mock fallback ───

  private mockError(): LLMResponse {
    return {
      message: { role: 'assistant', content: '' },
      tokensUsed: 0,
      model: 'mock',
      finishReason: 'error',
    }
  }
}

export { LLMClient }
export type { ChatMessage, ChatOptions, LLMResponse, TestResult }
