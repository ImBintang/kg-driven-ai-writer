import { BaseAgent } from './base-agent'
import type { AgentResult } from './base-agent'
import { mockOutlineToMarkdown } from './mock-data'
import { LLMClient } from '../lib/llm-client'

interface OutlineToMdContext {
  title: string
  description: string
}

class OutlineToMarkdownAgent extends BaseAgent<OutlineToMdContext, string> {
  name = 'outline-to-markdown'
  description = '将大纲草稿转化为结构化 Markdown 写作提纲'

  buildSystemPrompt(_context: OutlineToMdContext): string {
    return `你是一位专业网文编辑，将大纲描述转化为结构化的 Markdown 写作提纲。

请按以下结构组织内容：
- # 标题：大纲标题
- ## 场景N：按时间顺序划分场景，每场景 1-3 段
- ### 关键描写：每场景的描写要点（环境、动作、心理）
- ### 关键对话：该场景的重要对话要点
- ### 世界观铺垫：该场景需要融入的世界观信息
- 使用 - 列表形式列出要点

风格：简洁、可操作，作者拿到后可直接照着写。`
  }

  buildUserPrompt(context: OutlineToMdContext): string {
    return `请将以下大纲转化为 Markdown 写作提纲：

标题：${context.title}
描述：${context.description}`
  }

  parseResponse(raw: string): string {
    return raw
  }

  async run(context: OutlineToMdContext): Promise<AgentResult<string>> {
    const client = new LLMClient()
    if (client.isMockMode) {
      const markdown = mockOutlineToMarkdown()
      return {
        success: true,
        data: markdown,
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
        { modelTier: 'pro', temperature: 0.5 },
      )
      return {
        success: true,
        data: res.message.content,
        modelUsed: res.model,
        tokensUsed: res.tokensUsed,
        cached: false,
      }
    } catch {
      const markdown = mockOutlineToMarkdown()
      return {
        success: true,
        data: markdown,
        modelUsed: 'mock(fallback)',
        tokensUsed: 0,
        cached: false,
      }
    }
  }
}

export { OutlineToMarkdownAgent }
export type { OutlineToMdContext }
