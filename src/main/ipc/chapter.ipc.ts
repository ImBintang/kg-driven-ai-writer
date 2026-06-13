import { ipcMain } from 'electron'
import { chapterService } from '../services/chapter.service'
import { txtImportService } from '../services/txt-import.service'

export function registerChapterIpc(): void {
  ipcMain.handle('chapter:list', async (_event, bookId: string) => {
    return chapterService.list(bookId)
  })

  ipcMain.handle('chapter:get-by-id', async (_event, bookId: string, id: string) => {
    return chapterService.getById(bookId, id)
  })

  ipcMain.handle('chapter:get-by-number', async (_event, bookId: string, chapterNumber: number) => {
    return chapterService.getByChapterNumber(bookId, chapterNumber)
  })

  ipcMain.handle('chapter:get-max-number', async (_event, bookId: string) => {
    return chapterService.getMaxChapterNumber(bookId)
  })

  ipcMain.handle('chapter:create', async (_event, bookId: string, params) => {
    return chapterService.create(bookId, params)
  })

  ipcMain.handle('chapter:update', async (_event, bookId: string, id: string, params) => {
    return chapterService.update(bookId, id, params)
  })

  ipcMain.handle('chapter:delete', async (_event, bookId: string, id: string) => {
    chapterService.delete(bookId, id)
  })

  ipcMain.handle('chapter:cascade-knowledge', async (_event, bookId: string, chapterNumber: number) => {
    return chapterService.cascadeKnowledgeVersions(bookId, chapterNumber)
  })

  // ─── S7: TXT 导入 ───

  ipcMain.handle('chapter:import-txt-preview', async (_event, bookId: string, filePaths: string[]) => {
    return txtImportService.preview(bookId, filePaths)
  })

  ipcMain.handle('chapter:import-txt-confirm', async (_event, bookId: string, params: {
    items: Array<{ order: number; matchedTitle: string; chapterNumber: number; content: string; preview: string; isOverlap: boolean }>
    overlapAction: 'overwrite' | 'skip'
  }) => {
    return txtImportService.confirm(bookId, params)
  })
}
