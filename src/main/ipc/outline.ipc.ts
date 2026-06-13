import { ipcMain } from 'electron'
import { outlineService } from '../services/outline.service'
import { OutlineToMarkdownAgent } from '../agents/outline-to-markdown'
import type {
  CreateOutlineParams,
  UpdateOutlineParams,
  ReorderItem,
} from '../services/outline.service'

export function registerOutlineIpc(): void {
  // ─── 基础 CRUD ───

  ipcMain.handle('outline:list', (_event, bookId: string) => {
    return outlineService.list(bookId)
  })

  ipcMain.handle('outline:get-by-id', (_event, bookId: string, id: string) => {
    return outlineService.getById(bookId, id)
  })

  ipcMain.handle('outline:create', (_event, bookId: string, params: CreateOutlineParams) => {
    return outlineService.create(bookId, params)
  })

  ipcMain.handle('outline:update', (_event, bookId: string, id: string, params: UpdateOutlineParams) => {
    return outlineService.update(bookId, id, params)
  })

  ipcMain.handle('outline:delete', (_event, bookId: string, id: string) => {
    outlineService.delete(bookId, id)
  })

  // ─── 拖拽排序 ───

  ipcMain.handle('outline:reorder', (_event, bookId: string, orderedItems: ReorderItem[]) => {
    outlineService.reorder(bookId, orderedItems)
  })

  // ─── 大纲生成 Markdown ───

  ipcMain.handle('outline:generate-markdown', async (_event, bookId: string, outlineId: string) => {
    const outline = outlineService.getById(bookId, outlineId)
    if (!outline) throw new Error('大纲不存在')
    const agent = new OutlineToMarkdownAgent()
    const result = await agent.run({
      title: outline.title,
      description: outline.description || '',
    })
    return {
      markdown: result.data,
      modelUsed: result.modelUsed,
    }
  })
}
