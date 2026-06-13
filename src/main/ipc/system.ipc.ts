import { ipcMain, dialog, app } from 'electron'
import * as path from 'path'
import { getDataPath } from '../db'
import { migrateDataPath } from '../services/migration.service'

export function registerSystemIpc(): void {
  ipcMain.handle('system:select-directory', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
    })
    if (result.canceled || result.filePaths.length === 0) {
      return null
    }
    return result.filePaths[0]
  })

  ipcMain.handle('system:get-app-version', async () => {
    return app.getVersion()
  })

  ipcMain.handle('system:get-data-path', async () => {
    return getDataPath()
  })

  ipcMain.handle('system:get-fonts-path', async () => {
    return path.join(app.getPath('userData'), 'fonts')
  })

  // ─── S7: TXT 文件选择 ───
  ipcMain.handle('system:select-txt-files', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: '文本文件', extensions: ['txt'] }],
    })
    if (result.canceled || result.filePaths.length === 0) {
      return []
    }
    return result.filePaths.slice(0, 10) // 最多 10 个文件
  })

  // ─── 存储路径迁移 ───
  ipcMain.handle('system:set-data-path', async (event, newPath: string) => {
    const oldPath = getDataPath()
    return migrateDataPath(oldPath, newPath, (pct) => {
      event.sender.send('system:migration-progress', pct)
    })
  })
}
