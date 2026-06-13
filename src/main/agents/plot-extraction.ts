import { BaseAgent } from './base-agent'
import type { AgentResult } from './base-agent'
import { mockExtractedPlots } from './mock-data'
import { LLMClient } from '../lib/llm-client'

interface EntitySummary {
  entityName: string
  entityType: string
}

interface ExtractPlotContext {
  chapterContents: string[]
  chapterRange: { from: number; to: number }
  existingEntities: EntitySummary[]
}

interface ExtractedPlot {
  tempId: string
  name: string
  description: string
  chapterFrom: number
  chapterTo: number
  storyTimeOrder: number
  narrativeLine: 'main' | 'subplot' | 'background'
  viewpointEntityName: string | null
  sameEventGroup: string | null
  entities: string[]
  techniques: string[]
  foreshadowing: Array<{ title: string; detail: string }> | null
  predecessorPlotNames: string[]
  internalGraph: {
    nodes: Array<{ id: string; label: string }>
    edges: Array<{ from: string; to: string }>
  } | null
}

class PlotExtractionAgent extends BaseAgent<ExtractPlotContext, ExtractedPlot[]> {
  name = 'plot-extraction'
  description = '从选定章节范围提取情节信息、叙事结构、关联实体'

  buildSystemPrompt(context: ExtractPlotContext): string {
    const chapterRange = `第${context.chapterRange.from}章 - 第${context.chapterRange.to}章`

    return `你是一位专业网文编辑，擅长分析叙事结构。请从以下章节中提取所有独立情节。

章节范围：${chapterRange}

对每个情节，请识别：
- name: 情节名称（简洁准确）
- description: 情节描述（50-200字概括）
- chapterFrom/chapterTo: 起止章节编号
- storyTimeOrder: 故事内时间顺序编号（从 1 开始）
- narrativeLine: 叙事线类型 —— main(主线，推动核心剧情) / subplot(支线，辅助性情节) / background(背景线，世界观/暗线铺垫)
- viewpointEntityName: 视角角色实体名（可为 null）
- sameEventGroup: 同一事件分组名（多视角叙事时使用，可为 null）
- entities: 参与该情节的实体名列表
- techniques: 叙事技法列表，可选值：linear(线性叙事)、flashback(倒叙)、multi-perspective(多视角)
- foreshadowing: 伏笔列表，每项含 title(伏笔标题) 和 detail(具体说明)。无可为 null。
- predecessorPlotNames: 前置情节名称列表（按故事时间顺序发生在当前情节之前的情节名）
- internalGraph: 情节内部节点-边图，nodes 含 id/label，edges 含 from/to。简单的线性情节可设 2-4 个节点。可为 null。

规则：
1. 一条情节可以跨多个章节，chapterFrom 和 chapterTo 表示起始和结束章节
2. 叙事线类型按情节对主线的推动程度判断
3. 伏笔是作者埋下但尚未回收的暗示或铺垫
4. 实体名优先从已有的知识实体列表中选择

输出格式：严格的 JSON，包含 plots 数组。`
  }

  buildUserPrompt(context: ExtractPlotContext): string {
    const existingNames = context.existingEntities.map(e => e.entityName).join('、')
    const text = context.chapterContents.join('\n\n')

    return `已有知识实体：${existingNames || '（无）'}

请从以下章节文本中提取情节（章节范围：第${context.chapterRange.from}-${context.chapterRange.to}章）：

---
${text}
---`
  }

  parseResponse(raw: string): ExtractedPlot[] {
    const parsed = this.extractJSON(raw)
    if (parsed.plots && Array.isArray(parsed.plots)) {
      return parsed.plots as ExtractedPlot[]
    }
    // 兼容直接返回数组的情况
    if (Array.isArray(parsed)) {
      return parsed as ExtractedPlot[]
    }
    throw new Error('情节提取结果格式错误：缺少 plots 数组')
  }

  async run(context: ExtractPlotContext): Promise<AgentResult<ExtractedPlot[]>> {
    const client = new LLMClient()
    if (client.isMockMode) {
      const plots = mockExtractedPlots()
      return {
        success: true,
        data: plots,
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
        { modelTier: 'pro', temperature: 0.3 },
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
      const plots = mockExtractedPlots()
      return {
        success: true,
        data: plots,
        modelUsed: 'mock(fallback)',
        tokensUsed: 0,
        cached: false,
      }
    }
  }
}

export { PlotExtractionAgent }
export type { ExtractPlotContext, ExtractedPlot, EntitySummary }
