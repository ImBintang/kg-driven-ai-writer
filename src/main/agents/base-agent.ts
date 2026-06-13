// S8: BaseAgent 完整抽象类 — 重试、超时、日志、生命周期钩子
// 向后兼容：S1-S7 的 Agent 子类有自己的 run() override，不受影响
// S9 的 BrainstormAgent 使用新的 execute() 模式

import { LLMClient } from '../lib/llm-client'
import type { ChatMessage } from '../lib/llm-client'

interface AgentInput {
  bookId: string
  chapterIds?: string[]
  chapterContents?: string[]
  entityTypes?: string[]
  existingEntities?: Array<{ entityName: string; entityType: string }>
  extraParams?: Record<string, unknown>
}

interface AgentResult<T = unknown> {
  success: boolean
  data?: T
  error?: string
  modelUsed: string
  tokensUsed: number
  cached: boolean
}

abstract class BaseAgent<TInput = AgentInput, TOutput = unknown> {
  abstract name: string
  abstract description: string
  abstract modelTier: 'flash' | 'pro' | 'thinking'

  /** 最大重试次数 */
  protected maxRetries: number = 1

  /** 重试间隔 (ms) */
  protected retryDelayMs: number = 1000

  // ─── 子类必须实现的方法 ───

  abstract buildSystemPrompt(context: TInput): string
  abstract buildUserPrompt(context: TInput): string
  abstract parseResponse(raw: string): TOutput

  /** 子类必须实现的核心执行逻辑 */
  protected abstract execute(context: TInput): Promise<AgentResult<TOutput>>

  // ─── 可选覆写的生命周期钩子 ───

  protected async beforeRun(context: TInput): Promise<void> {
    // 默认空实现，子类可覆写
  }

  protected async afterRun(context: TInput, result: AgentResult<TOutput>): Promise<void> {
    // 默认空实现，子类可覆写
  }

  protected async onError(context: TInput, error: Error): Promise<void> {
    // 默认空实现，子类可覆写
  }

  // ─── 基类提供的 run 实现（含重试逻辑） ───

  /** S1-S7 兼容：子类可覆写此方法以自定义 mock/real 逻辑 */
  async run(context: TInput): Promise<AgentResult<TOutput>> {
    const startTime = Date.now()

    try {
      await this.beforeRun(context)
    } catch {
      // 钩子错误不阻塞主流程
    }

    let lastError: Error | null = null
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const result = await this.execute(context)

        try {
          await this.afterRun(context, result)
        } catch {
          // 钩子错误不阻塞
        }

        this.log(`完成，耗时 ${Date.now() - startTime}ms，tokens: ${result.tokensUsed}`)
        return result
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err))

        try {
          await this.onError(context, lastError)
        } catch {
          // 钩子错误不阻塞
        }

        if (attempt < this.maxRetries) {
          this.log(`重试 ${attempt + 1}/${this.maxRetries}…`)
          await new Promise((r) => setTimeout(r, this.retryDelayMs))
        }
      }
    }

    return {
      success: false,
      error: lastError?.message || '执行失败',
      modelUsed: 'none',
      tokensUsed: 0,
      cached: false,
    }
  }

  // ─── S1 兼容 helper ───

  /** 从 LLM 响应中提取 JSON（支持 raw JSON 和 markdown code fences） */
  protected extractJSON(raw: string): Record<string, unknown> {
    let cleaned = raw.trim()
    const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/)
    if (fenceMatch) {
      cleaned = fenceMatch[1].trim()
    }
    try {
      return JSON.parse(cleaned)
    } catch {
      throw new Error(`JSON 解析失败，原始内容: ${cleaned.slice(0, 200)}`)
    }
  }

  // ─── 日志 ───

  protected log(message: string): void {
    console.log(`[Agent:${this.name}] ${message}`)
  }
}

export { BaseAgent }
export type { AgentInput, AgentResult }
