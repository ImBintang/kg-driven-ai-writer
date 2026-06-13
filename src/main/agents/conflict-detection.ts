import { BaseAgent } from './base-agent'
import type { AgentResult } from './base-agent'
import type { Conflict } from '../../renderer/types/knowledge'
import { mockConflicts, mockProReviewedConflicts } from './mock-data'
import { LLMClient } from '../lib/llm-client'

interface ConflictContext {
  extractedEntities: Array<{
    tempId: string
    name: string
    type: string
    attributes: Record<string, string>
    sourceSpan: string
  }>
  chapterNumber: number
  existingEntities: Array<{
    id: string
    entityName: string
    entityType: string | null
    attributes: Record<string, string>
    validFromChapter: number
  }>
}

class ConflictDetectionAgent extends BaseAgent<ConflictContext, Conflict[]> {
  name = 'conflict-detection'
  description = '检测新提取的实体知识与已有版本的属性矛盾，低置信度时升级 Pro 复核'

  buildSystemPrompt(_context: ConflictContext): string {
    return `你是一位网文设定一致性审查专家。请比较新旧实体属性，检测矛盾或可疑进展。

对于每个冲突，请评估：
- conflictType: "progression"（合理进展）或 "contradiction"（矛盾）
- confidence: "high" / "medium" / "low"
- reason: 简短分析理由

规则：
1. 属性值相同 → 不报告
2. 章节跨度 ≥ 10 且语义合理 → "progression"
3. 章节跨度 < 3 或语义矛盾 → "contradiction"
4. 不确定时标记 "low" 置信度

输出格式：JSON 数组`
  }

  buildUserPrompt(context: ConflictContext): string {
    const existing = context.existingEntities.map(e => ({
      name: e.entityName,
      type: e.entityType,
      attributes: e.attributes,
      sourceChapter: e.validFromChapter,
    }))

    const extracted = context.extractedEntities.map(e => ({
      name: e.name,
      type: e.type,
      attributes: e.attributes,
    }))

    return `已有实体知识：
${JSON.stringify(existing, null, 2)}

新提取的实体：
${JSON.stringify(extracted, null, 2)}

当前章节号：${context.chapterNumber}

请检测属性矛盾并返回冲突列表。`
  }

  parseResponse(raw: string): Conflict[] {
    const parsed = this.extractJSON(raw)
    if (!Array.isArray(parsed)) {
      throw new Error('冲突检测结果不是数组格式')
    }
    return parsed as Conflict[]
  }

  async run(context: ConflictContext): Promise<AgentResult<Conflict[]>> {
    const client = new LLMClient()
    if (client.isMockMode) {
      return this.mockRun()
    }

    try {
      // 第一步：Flash 模型判断
      const flashPrompt = this.buildSystemPrompt(context)
      const flashUser = this.buildUserPrompt(context)
      const flashRes = await client.chat(
        [
          { role: 'system', content: flashPrompt },
          { role: 'user', content: flashUser },
        ],
        { modelTier: 'flash', temperature: 0.3 },
      )
      const conflicts = this.parseResponse(flashRes.message.content)
      const hasLowConfidence = conflicts.some(c => c.confidence === 'low')

      if (!hasLowConfidence) {
        return {
          success: true,
          data: conflicts,
          modelUsed: flashRes.model,
          tokensUsed: flashRes.tokensUsed,
          cached: false,
        }
      }

      // 第二步：低置信度 → Pro 复核
      const proRes = await client.chat(
        [
          { role: 'system', content: flashPrompt + '\n请特别注意低置信度案例，给出更精确的判断。' },
          { role: 'user', content: flashUser },
        ],
        { modelTier: 'pro', temperature: 0.2 },
      )
      const proConflicts = this.parseResponse(proRes.message.content)
      return {
        success: true,
        data: proConflicts,
        modelUsed: proRes.model,
        tokensUsed: flashRes.tokensUsed + proRes.tokensUsed,
        cached: false,
      }
    } catch {
      return this.mockRun()
    }
  }

  private mockRun(): AgentResult<Conflict[]> {
    const hasLowConfidence = mockConflicts().some(c => c.confidence === 'low')
    let conflicts: Conflict[]
    if (hasLowConfidence) {
      conflicts = mockProReviewedConflicts()
    } else {
      conflicts = mockConflicts()
    }
    return {
      success: true,
      data: conflicts,
      modelUsed: 'mock',
      tokensUsed: 0,
      cached: false,
    }
  }
}

export { ConflictDetectionAgent }
export type { ConflictContext }
