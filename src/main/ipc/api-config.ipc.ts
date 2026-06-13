// api-config IPC 通道 — API 配置获取/保存/测试 + 缓存管理

import { ipcMain } from 'electron'
import { getConfig, updateConfig, clearCache, clearExpiredCache, getCacheStats } from '../services/api-config.service'
import { LLMClient } from '../lib/llm-client'

export function registerApiConfigIpc(): void {
  // ─── 配置读取 ───
  ipcMain.handle('api-config:get', () => {
    try {
      const config = getConfig()
      return { success: true, data: config }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : '读取配置失败' }
    }
  })

  // ─── 配置保存 ───
  ipcMain.handle('api-config:update', (_event, params: Record<string, unknown>) => {
    try {
      const config = updateConfig({
        apiUrl: params.apiUrl as string | undefined,
        apiKey: params.apiKey as string | undefined,
        flashModel: params.flashModel as string | undefined,
        proModel: params.proModel as string | undefined,
        thinkingModel: params.thinkingModel as string | undefined,
        flashBackupModels: params.flashBackupModels as string | undefined,
        proBackupModels: params.proBackupModels as string | undefined,
        degradationEnabled: params.degradationEnabled as boolean | undefined,
      })
      return { success: true, data: config }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : '保存配置失败' }
    }
  })

  // ─── 连接测试 ───
  ipcMain.handle('api-config:test-connection', async (_event, params: { modelTier: 'flash' | 'pro' | 'thinking' }) => {
    try {
      const client = new LLMClient()
      if (client.isMockMode) {
        return {
          success: false,
          error: '请先保存 API 配置',
          errorCode: 'auth',
        }
      }
      const result = await client.testConnection(params.modelTier)
      return result
    } catch (err) {
      return {
        success: false,
        modelName: '',
        latencyMs: 0,
        error: err instanceof Error ? err.message : '测试连接失败',
        errorCode: 'unknown',
      }
    }
  })

  // ─── 缓存管理 ───
  ipcMain.handle('cache:clear', () => {
    try {
      clearCache()
      return { success: true }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : '清空缓存失败' }
    }
  })

  ipcMain.handle('cache:clear-expired', () => {
    try {
      const result = clearExpiredCache()
      return { success: true, cleared: result.cleared }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : '清除过期缓存失败' }
    }
  })

  ipcMain.handle('cache:stats', () => {
    try {
      const stats = getCacheStats()
      return { success: true, data: stats }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : '获取缓存统计失败' }
    }
  })
}
