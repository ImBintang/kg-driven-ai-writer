import { ipcMain } from 'electron'
import { plotService } from '../services/plot.service'
import { PlotExtractionAgent } from '../agents/plot-extraction'
import type { ExtractPlotContext } from '../agents/plot-extraction'
import type {
  CreatePlotParams,
  UpdatePlotParams,
  ListFilters,
} from '../services/plot.service'

export function registerPlotIpc(): void {
  // ─── 基础 CRUD ───

  ipcMain.handle('plot:list', (_event, bookId: string, filters?: ListFilters) => {
    return plotService.list(bookId, filters)
  })

  ipcMain.handle('plot:get-by-id', (_event, bookId: string, id: string) => {
    return plotService.getById(bookId, id)
  })

  ipcMain.handle('plot:create', (_event, bookId: string, params: CreatePlotParams) => {
    return plotService.create(bookId, params)
  })

  ipcMain.handle('plot:update', (_event, bookId: string, id: string, params: UpdatePlotParams) => {
    return plotService.update(bookId, id, params)
  })

  ipcMain.handle('plot:delete', (_event, bookId: string, id: string) => {
    plotService.delete(bookId, id)
  })

  // ─── 重叠检测 ───

  ipcMain.handle('plot:check-overlap', (_event, bookId: string, chapterFrom: number, chapterTo: number, excludePlotId?: string) => {
    return plotService.checkOverlap(bookId, chapterFrom, chapterTo, excludePlotId)
  })

  // ─── 批量写入 + 伏笔待办 ───

  ipcMain.handle('plot:batch-create', (_event, bookId: string, params: { plots: CreatePlotParams[] }) => {
    return plotService.batchCreate(bookId, params.plots)
  })

  // ─── 情节提取 Agent ───

  ipcMain.handle('plot:extract', async (_event, bookId: string, params: {
    chapterContents: string[]
    chapterRange: { from: number; to: number }
  }) => {
    // 获取已有实体摘要
    const { openBookDb } = require('../db')
    const db = openBookDb(bookId)
    const existingRows = db.prepare(
      "SELECT entity_name, entity_type FROM knowledge WHERE is_deleted = 0 AND valid_to_chapter IS NULL"
    ).all() as Array<{ entity_name: string; entity_type: string }>
    const existingEntities = existingRows.map(r => ({
      entityName: r.entity_name,
      entityType: r.entity_type,
    }))

    const agent = new PlotExtractionAgent()
    const context: ExtractPlotContext = {
      chapterContents: params.chapterContents,
      chapterRange: params.chapterRange,
      existingEntities,
    }
    return agent.run(context)
  })
}
