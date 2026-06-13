import { ipcMain } from 'electron'
import { recentActivitiesService } from '../services/recentActivities.service'

export function registerRecentActivitiesIpc(): void {
  ipcMain.handle('recent-activities:list-by-book', async (_event, bookId: string, limit: number) => {
    return recentActivitiesService.listByBook(bookId, limit ?? 10)
  })

  ipcMain.handle('recent-activities:create', async (_event, bookId: string, data) => {
    return recentActivitiesService.create(bookId, data)
  })
}
