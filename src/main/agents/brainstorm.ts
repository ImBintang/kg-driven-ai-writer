// S9: BrainstormAgent — 创作脑暴对话，支持 SSE 流式输出
import { BaseAgent } from './base-agent'
import type { AgentInput, AgentResult } from './base-agent'
import { LLMClient } from '../lib/llm-client'
import type { ChatMessage } from '../lib/llm-client'

interface SSEChunk {
  content: string
  finishReason: 'stop' | 'length' | null
}

interface StreamAgentResult {
  tokensUsed: number
  model: string
}

class BrainstormAgent extends BaseAgent<AgentInput, string> {
  name = 'brainstorm'
  description = '创作脑暴对话，支持知识库查询和流式输出'
  modelTier: 'flash' | 'pro' | 'thinking' = 'pro'

  buildSystemPrompt(context: AgentInput): string {
    let prompt = '你是一位中国网络小说创作助手，擅长玄幻/修仙/都市等题材。风格要求：想象力丰富、逻辑自洽、文风符合国风美学。你的回答应直接、有创意、避免冗长说教。'

    if (context.entityTypes && context.entityTypes.length > 0) {
      prompt += `\n\n当前小说的设定类型包括：${context.entityTypes.join('、')}。`
    }

    if (context.extraParams?.knowledgeContext) {
      prompt += `\n\n以下是你小说中已有的设定（基于已写章节）：\n${context.extraParams.knowledgeContext}`
      prompt += '\n在回答问题时，请优先基于以上设定。如果设定中不存在相关信息，请明确说明。'
    }

    return prompt
  }

  buildUserPrompt(context: AgentInput): string {
    if (context.extraParams?.userMessage) {
      return String(context.extraParams.userMessage)
    }
    return ''
  }

  parseResponse(raw: string): string {
    return raw
  }

  protected async execute(_context: AgentInput): Promise<AgentResult<string>> {
    // BrainstormAgent 使用 streamChat 方法，不通过 execute
    return { success: false, error: '请使用 streamChat 方法', modelUsed: 'none', tokensUsed: 0, cached: false }
  }

  /**
   * SSE 流式 chat 调用
   * 复用 LLMClient 的降级链路和缓存层
   */
  async streamChat(
    messages: ChatMessage[],
    onChunk: (chunk: SSEChunk) => void,
    options?: { useThinking?: boolean },
  ): Promise<StreamAgentResult> {
    const client = new LLMClient()
    const tier = options?.useThinking ? 'thinking' : this.modelTier

    if (client.isMockMode) {
      // Mock 模式：模拟流式输出
      const mockText = this.getMockResponse(messages)
      let i = 0
      const chunkSize = 3
      while (i < mockText.length) {
        const chunk = mockText.slice(i, i + chunkSize)
        onChunk({ content: chunk, finishReason: null })
        i += chunkSize
        await new Promise((r) => setTimeout(r, 80))
      }
      onChunk({ content: '', finishReason: 'stop' })
      return { tokensUsed: mockText.length, model: 'mock-brainstorm' }
    }

    // 真实 API 流式调用
    try {
      const config = this.getConfig(client)
      const model = options?.useThinking
        ? config.thinkingModel || config.proModel
        : config.proModel

      const controller = new AbortController()
      const timeoutMs = options?.useThinking ? 120000 : 30000
      const timeout = setTimeout(() => controller.abort(), timeoutMs)

      const res = await fetch(`${config.apiUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
          temperature: 0.7,
          max_tokens: 4096,
          stream: true,
        }),
        signal: controller.signal,
      })

      clearTimeout(timeout)

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error('AUTH: 认证失败')
        }
        throw new Error(`API 调用失败 (${res.status})`)
      }

      const reader = res.body?.getReader()
      if (!reader) {
        throw new Error('无法读取响应流')
      }

      const decoder = new TextDecoder()
      let buffer = ''
      let tokensUsed = 0

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed || trimmed === 'data: [DONE]' || !trimmed.startsWith('data: ')) continue

          try {
            const json = JSON.parse(trimmed.slice(6))
            const delta = json.choices?.[0]?.delta
            if (delta?.content) {
              onChunk({
                content: delta.content,
                finishReason: json.choices?.[0]?.finish_reason || null,
              })
            }
            if (json.usage?.total_tokens) {
              tokensUsed = json.usage.total_tokens
            }
          } catch {
            // 跳过解析失败的行
          }
        }
      }

      // 处理残留 buffer
      if (buffer.trim() && buffer.trim() !== 'data: [DONE]' && buffer.trim().startsWith('data: ')) {
        try {
          const json = JSON.parse(buffer.trim().slice(6))
          const delta = json.choices?.[0]?.delta
          if (delta?.content) {
            onChunk({ content: delta.content, finishReason: 'stop' })
          }
        } catch {
          // ignore
        }
      }

      onChunk({ content: '', finishReason: 'stop' })
      return { tokensUsed, model }
    } catch (err) {
      // 流式失败 → 降级到非流式
      this.log(`流式失败，降级到非流式: ${err instanceof Error ? err.message : String(err)}`)
      try {
        const res = await client.chat(messages, {
          modelTier: tier,
          temperature: 0.7,
          maxTokens: 4096,
        })
        if (res.message.content) {
          // 模拟流式输出非流式结果
          const text = res.message.content
          const chunkSize = 5
          for (let i = 0; i < text.length; i += chunkSize) {
            onChunk({ content: text.slice(i, i + chunkSize), finishReason: null })
            await new Promise((r) => setTimeout(r, 30))
          }
          onChunk({ content: '', finishReason: 'stop' })
        }
        return { tokensUsed: res.tokensUsed || 0, model: res.model || 'unknown' }
      } catch (fallbackErr) {
        throw fallbackErr
      }
    }
  }

  private getConfig(client: LLMClient): {
    apiUrl: string
    apiKey: string
    flashModel: string
    proModel: string
    thinkingModel: string | null
  } {
    // 通过 LLMClient 的内部 config 获取
    const clientAny = client as any
    const config = clientAny.config
    return {
      apiUrl: config?.apiUrl || '',
      apiKey: config?.apiKey || '',
      flashModel: config?.flashModel || 'qwen-1.8b',
      proModel: config?.proModel || 'gpt-4o-mini',
      thinkingModel: config?.thinkingModel || null,
    }
  }

  private getMockResponse(messages: ChatMessage[]): string {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')
    const topic = lastUser?.content.slice(0, 30) || '这个话题'
    return `好的，关于「${topic}」这个问题，以下是我的思考：

1. **设定分析**：基于你的小说世界观，我建议从以下几个角度考虑……

2. **角色发展**：主角林风目前处于金丹期，他的成长轨迹可以有多种分支……

3. **情节推进**：考虑到已有的伏笔和情节线，以下走向比较合理……

4. **写作建议**：这部分可以适当增加细节描写，让读者更有代入感……

希望这些建议对你有帮助！如果有特定方向需要深入探讨，随时告诉我。`
  }
}

export { BrainstormAgent }
export type { SSEChunk, StreamAgentResult }
