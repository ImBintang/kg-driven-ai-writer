import { ipcMain, dialog } from 'electron'
import { bookService } from '../services/book.service'
import { exportBook, importBook } from '../services/export-import.service'

export function registerBookIpc(): void {
  ipcMain.handle('book:create', async (_event, params) => {
    return bookService.create(params)
  })

  ipcMain.handle('book:list', async () => {
    return bookService.list()
  })

  ipcMain.handle('book:get-by-id', async (_event, id: string) => {
    return bookService.getById(id)
  })

  ipcMain.handle('book:update', async (_event, id: string, params) => {
    return bookService.update(id, params)
  })

  ipcMain.handle('book:delete', async (_event, id: string) => {
    bookService.delete(id)
  })

  ipcMain.handle('book:stats', async (_event, bookId: string) => {
    return bookService.getStats(bookId)
  })

  // ─── S8: .ai-book 导出/导入 ───

  ipcMain.handle('book:export', async (_event, bookId: string) => {
    const result = await dialog.showSaveDialog({
      title: '导出 .ai-book',
      defaultPath: `book-${bookId.slice(0, 8)}.aibook`,
      filters: [{ name: '.ai-book 文件', extensions: ['aibook'] }],
    })
    if (result.canceled || !result.filePath) {
      return { success: false, error: '用户取消' }
    }
    try {
      await exportBook(bookId, result.filePath)
      return { success: true, path: result.filePath }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('book:import', async (_event) => {
    const result = await dialog.showOpenDialog({
      title: '导入 .ai-book',
      filters: [{ name: '.ai-book 文件', extensions: ['aibook'] }],
      properties: ['openFile'],
    })
    if (result.canceled || result.filePaths.length === 0) {
      return { success: false, error: '用户取消' }
    }
    try {
      const book = await importBook(result.filePaths[0])
      return { success: true, book }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })
}
