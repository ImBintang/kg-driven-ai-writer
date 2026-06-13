import { BaseAgent } from './base-agent'
import type { AgentInput, AgentResult } from './base-agent'
import type { ExtractedEntity } from '../../renderer/types/knowledge'
import { mockExtractedEntities } from './mock-data'
import { LLMClient } from '../lib/llm-client'

interface ExtractContext {
  chapterContents: string[]
  entityTypes: string[]
  existingEntities: Array<{ entityName: string; entityType: string }>
}

class EntityExtractionAgent extends BaseAgent<ExtractContext, ExtractedEntity[]> {
  name = 'entity-extraction'
  description = '从章节文本中提取实体（角色、地点、功法、法宝等）、属性及关系'

  buildSystemPrompt(context: ExtractContext): string {
    const typeList = context.entityTypes.length > 0
      ? context.entityTypes.join('、')
      : '角色、地点、功法、法宝、丹药、符箓、阵法'

    return `你是一位专业网文设定分析专家。请从以下章节文本中提取实体。

实体类型包括但不限于：${typeList}

对于每个提取到的实体，请提供：
- name: 实体名称
- type: 实体类型（从上述列表中选择最匹配的）
- attributes: 属性键值对（如修为、性别、年龄、品级、功效等）
- sourceSpan: 来源标注（如"第N章 第X-Y段"）
- relationships: 与其他实体的关系数组

规则：
1. 仅提取小说世界中的专有名词，不提取普通角色称呼
2. 属性值应直接引用原文，不编造
3. 关系必须明确原文依据

输出格式：严格的 JSON 数组`
  }

  buildUserPrompt(context: ExtractContext): string {
    const existingNames = context.existingEntities.map(e => e.entityName).join('、')
    const text = context.chapterContents.join('\n\n')

    return `已有实体：${existingNames || '（无）'}

请从以下章节文本中提取新实体，如与已有实体同名则标注为版本更新（不改名）：

---
${text}
---`
  }

  parseResponse(raw: string): ExtractedEntity[] {
    const parsed = this.extractJSON(raw)
    if (!Array.isArray(parsed)) {
      throw new Error('提取结果不是数组格式')
    }
    return parsed as ExtractedEntity[]
  }

  async run(context: ExtractContext): Promise<AgentResult<ExtractedEntity[]>> {
    const client = new LLMClient()
    if (client.isMockMode) {
      const entities = mockExtractedEntities()
      return {
        success: true,
        data: entities,
        modelUsed: 'mock',
        tokensUsed: 0,
        cached: false,
      }
    }

    try {
      const systemPrompt = this.buildSystemPrompt(context)
      const userPrompt = this.buildUserPrompt(context)
      const res = await client.chat(
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        { modelTier: 'flash', temperature: 0.3 },
      )
      const data = this.parseResponse(res.message.content)
      return {
        success: true,
        data,
        modelUsed: res.model,
        tokensUsed: res.tokensUsed,
        cached: false,
      }
    } catch {
      // 降级到 mock
      const entities = mockExtractedEntities()
      return {
        success: true,
        data: entities,
        modelUsed: 'mock(fallback)',
        tokensUsed: 0,
        cached: false,
      }
    }
  }
}

export { EntityExtractionAgent }
export type { ExtractContext }
