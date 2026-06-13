// S8: Compact 模式 — 对话历史压缩
// 超过 maxTurns 轮时 → 取前 N 条消息用 Flash 模型做摘要 → 注入 system message → 保留最后 preserveTurns 轮
import { LLMClient } from './llm-client'
import type { ChatMessage } from './llm-client'

const DEFAULT_MAX_TURNS = 20
const DEFAULT_PRESERVE_TURNS = 4

/**
 * 压缩对话历史
 * @param messages 完整消息列表
 * @param maxTurns 最多保留的对话轮数（默认 20）
 * @param preserveTurns 最近保留不压缩的轮数（默认 4）
 * @returns 压缩后的消息列表
 */
async function compactMessages(
  messages: ChatMessage[],
  maxTurns: number = DEFAULT_MAX_TURNS,
  preserveTurns: number = DEFAULT_PRESERVE_TURNS,
): Promise<ChatMessage[]> {
  // 分离 system message 和对话消息
  const systemMessages = messages.filter((m) => m.role === 'system')
  const dialogMessages = messages.filter((m) => m.role !== 'system')

  const turns = Math.ceil(dialogMessages.length / 2)

  if (turns <= maxTurns) {
    return messages
  }

  // 保留最后 preserveTurns 轮
  const preserveCount = preserveTurns * 2
  const toCompress = dialogMessages.slice(0, -preserveCount)
  const toPreserve = dialogMessages.slice(-preserveCount)

  // 调用 Flash 模型做摘要
  try {
    const summary = await summarizeMessages(toCompress)
    return [
      ...systemMessages,
      { role: 'system', content: `[对话历史摘要]\n${summary}` },
      ...toPreserve,
    ]
  } catch {
    // 压缩失败时，保留最后 maxTurns 轮
    const keepCount = maxTurns * 2
    return [
      ...systemMessages,
      { role: 'system', content: '[对话历史摘要]\n（压缩失败，已截断早期对话）' },
      ...dialogMessages.slice(-keepCount),
    ]
  }
}

/**
 * 使用 Flash 模型对对话历史做摘要
 */
async function summarizeMessages(messages: ChatMessage[]): Promise<string> {
  const text = messages.map((m) => `[${m.role}]: ${m.content}`).join('\n')

  const summaryPrompt = `请将以下对话历史压缩为一段摘要，保留关键实体、决策点和产出。控制在 500 token 以内：\n\n${text.slice(0, 16000)}`

  const client = new LLMClient()

  if (client.isMockMode) {
    // Mock 模式下返回简单摘要
    const userMsgs = messages.filter((m) => m.role === 'user')
    const topics = userMsgs.slice(0, 3).map((m) => m.content.slice(0, 50)).join('；')
    return `对话涉及主题：${topics || '无'}。共 ${messages.length} 条消息。`
  }

  const res = await client.chat(
    [{ role: 'user', content: summaryPrompt }],
    { modelTier: 'flash', maxTokens: 500, temperature: 0 },
  )

  return res.message.content || '（摘要生成失败）'
}

export { compactMessages, summarizeMessages }
