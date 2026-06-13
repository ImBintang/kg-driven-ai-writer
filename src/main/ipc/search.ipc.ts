// search IPC 通道 — FTS5 搜索 + LLM 重排

import { ipcMain } from 'electron'
import { searchFts5, searchFts5WithRerank } from '../services/search.service'

export function registerSearchIpc(): void {
  ipcMain.handle('search:fts5', (_event, bookId: string, query: string) => {
    try {
      return searchFts5(bookId, query)
    } catch (err) {
      return []
    }
  })

  ipcMain.handle('search:fts5-llm', async (_event, bookId: string, query: string) => {
    try {
      return await searchFts5WithRerank(bookId, query)
    } catch (err) {
      return []
    }
  })
}
