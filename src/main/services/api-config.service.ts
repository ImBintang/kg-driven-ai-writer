// api-config 服务 — api_config 表 CRUD + SafeStorage 加密 + 缓存管理

import { getAppDb } from '../db'
import { safeStorage } from 'electron'
import { createHash, randomBytes, createCipheriv, createDecipheriv } from 'crypto'
import * as path from 'path'
import * as fs from 'fs'

interface ApiConfigData {
  apiUrl: string
  apiKey: string
  flashModel: string
  proModel: string
  thinkingModel: string
  flashBackupModels: string
  proBackupModels: string
  degradationEnabled: boolean
}

interface ApiConfigMasked {
  apiUrl: string
  apiKeyMasked: string     // 脱敏显示：****前4后4
  flashModel: string
  proModel: string
  thinkingModel: string | null
  flashBackupModels: string | null
  proBackupModels: string | null
  degradationEnabled: boolean
}

interface CacheStats {
  total: number
  totalSize: number
}

// ─── SafeStorage 加密/解密 ───

let _encryptionKeyPath: string | null = null

function getEncryptionKeyPath(): string {
  if (_encryptionKeyPath) return _encryptionKeyPath
  // 从 dataPath 推导，使用 app.db 同级目录存储加密密钥
  try {
    const { getDataPath } = require('../db') as { getDataPath: () => string }
    _encryptionKeyPath = path.join(getDataPath(), '.kg-key')
  } catch {
    _encryptionKeyPath = path.join(process.cwd(), '.kg-key')
  }
  return _encryptionKeyPath
}

function encryptApiKey(plainKey: string): string {
  // 优先使用 Electron safeStorage
  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(plainKey)
    return `SAFE:${encrypted.toString('base64')}`
  }

  // 降级：PBKDF2 + AES-256-GCM
  const keyPath = getEncryptionKeyPath()
  let key: Buffer

  if (fs.existsSync(keyPath)) {
    key = Buffer.from(fs.readFileSync(keyPath), 'hex')
  } else {
    key = randomBytes(32)
    fs.writeFileSync(keyPath, key.toString('hex'), { mode: 0o600 })
  }

  const iv = randomBytes(16)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plainKey, 'utf-8'), cipher.final()])
  const tag = cipher.getAuthTag()

  // 格式: AES:base64(iv):base64(tag):base64(encrypted)
  return `AES:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`
}

function decryptApiKey(encryptedKey: string): string {
  if (encryptedKey.startsWith('SAFE:')) {
    if (safeStorage.isEncryptionAvailable()) {
      const buf = Buffer.from(encryptedKey.slice(5), 'base64')
      return safeStorage.decryptString(buf)
    }
    throw new Error('SafeStorage 不可用，无法解密')
  }

  if (encryptedKey.startsWith('AES:')) {
    const parts = encryptedKey.slice(4).split(':')
    if (parts.length !== 3) throw new Error('加密格式错误')

    const keyPath = getEncryptionKeyPath()
    if (!fs.existsSync(keyPath)) throw new Error('加密密钥不存在')

    const key = Buffer.from(fs.readFileSync(keyPath), 'hex')
    const iv = Buffer.from(parts[0], 'base64')
    const tag = Buffer.from(parts[1], 'base64')
    const encrypted = Buffer.from(parts[2], 'base64')

    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf-8')
  }

  // 未加密的明文（首次迁移场景）
  return encryptedKey
}

// ─── CRUD ───

function getConfig(): ApiConfigMasked | null {
  const db = getAppDb()
  const row = db
    .prepare('SELECT * FROM api_config WHERE id = 1')
    .get() as Record<string, unknown> | null

  if (!row) return null

  const apiKey = String(row.api_key || '')
  let masked = '****'
  if (apiKey.length > 8) {
    masked = apiKey.slice(0, 4) + '****' + apiKey.slice(-4)
  } else if (apiKey.length > 0) {
    masked = '****'
  }

  return {
    apiUrl: String(row.api_url || ''),
    apiKeyMasked: masked,
    flashModel: String(row.flash_model || 'qwen-1.8b'),
    proModel: String(row.pro_model || 'gpt-4o-mini'),
    thinkingModel: row.thinking_model ? String(row.thinking_model) : null,
    flashBackupModels: row.flash_backup_models ? String(row.flash_backup_models) : null,
    proBackupModels: row.pro_backup_models ? String(row.pro_backup_models) : null,
    degradationEnabled: Number(row.degradation_enabled || 1) === 1,
  }
}

function getDecryptedConfig(): ApiConfigData | null {
  const db = getAppDb()
  const row = db
    .prepare('SELECT * FROM api_config WHERE id = 1')
    .get() as Record<string, unknown> | null

  if (!row) return null

  const encryptedKey = String(row.api_key || '')
  let apiKey = ''
  if (encryptedKey) {
    try {
      apiKey = decryptApiKey(encryptedKey)
    } catch {
      // 解密失败，可能是首次明文存储或格式不正确
      apiKey = encryptedKey
    }
  }

  return {
    apiUrl: String(row.api_url || ''),
    apiKey,
    flashModel: String(row.flash_model || 'qwen-1.8b'),
    proModel: String(row.pro_model || 'gpt-4o-mini'),
    thinkingModel: String(row.thinking_model || ''),
    flashBackupModels: String(row.flash_backup_models || ''),
    proBackupModels: String(row.pro_backup_models || ''),
    degradationEnabled: Number(row.degradation_enabled || 1) === 1,
  }
}

interface UpdateConfigParams {
  apiUrl?: string
  apiKey?: string       // 明文 key，服务端加密存储
  flashModel?: string
  proModel?: string
  thinkingModel?: string
  flashBackupModels?: string
  proBackupModels?: string
  degradationEnabled?: boolean
}

function updateConfig(params: UpdateConfigParams): ApiConfigMasked {
  const db = getAppDb()

  // 获取当前配置
  const existing = db
    .prepare('SELECT * FROM api_config WHERE id = 1')
    .get() as Record<string, unknown> | undefined

  // 处理 apiKey：如果传入了新 key，加密存储；否则保持原值
  let apiKeyValue: string
  if (params.apiKey !== undefined && params.apiKey !== '') {
    apiKeyValue = encryptApiKey(params.apiKey)
  } else if (existing) {
    apiKeyValue = String(existing.api_key || '')
  } else {
    apiKeyValue = ''
  }

  const now = new Date().toISOString()
  const flashModel = params.flashModel ?? (existing ? String(existing.flash_model || 'qwen-1.8b') : 'qwen-1.8b')
  const proModel = params.proModel ?? (existing ? String(existing.pro_model || 'gpt-4o-mini') : 'gpt-4o-mini')
  const thinkingModel = params.thinkingModel !== undefined
    ? params.thinkingModel
    : (existing?.thinking_model ? String(existing.thinking_model) : null)
  const apiUrl = params.apiUrl ?? (existing ? String(existing.api_url || '') : '')
  const flashBackupModels = params.flashBackupModels !== undefined
    ? params.flashBackupModels
    : (existing?.flash_backup_models ? String(existing.flash_backup_models) : null)
  const proBackupModels = params.proBackupModels !== undefined
    ? params.proBackupModels
    : (existing?.pro_backup_models ? String(existing.pro_backup_models) : null)
  const degradationEnabled = params.degradationEnabled !== undefined
    ? (params.degradationEnabled ? 1 : 0)
    : (existing ? Number(existing.degradation_enabled ?? 1) : 1)

  if (existing) {
    db.prepare(`
      UPDATE api_config
      SET api_url = ?, api_key = ?, flash_model = ?, pro_model = ?, thinking_model = ?,
          flash_backup_models = ?, pro_backup_models = ?, degradation_enabled = ?, updated_at = ?
      WHERE id = 1
    `).run(
      apiUrl, apiKeyValue, flashModel, proModel, thinkingModel,
      flashBackupModels, proBackupModels, degradationEnabled, now,
    )
  } else {
    db.prepare(`
      INSERT INTO api_config (id, api_url, api_key, flash_model, pro_model, thinking_model,
        flash_backup_models, pro_backup_models, degradation_enabled, created_at, updated_at)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      apiUrl, apiKeyValue, flashModel, proModel, thinkingModel,
      flashBackupModels, proBackupModels, degradationEnabled, now, now,
    )
  }

  return getConfig()!
}

// ─── 缓存管理 ───

function clearCache(): void {
  const db = getAppDb()
  db.prepare('DELETE FROM llm_cache').run()
}

function clearExpiredCache(): { cleared: number } {
  const db = getAppDb()
  const result = db
    .prepare("DELETE FROM llm_cache WHERE expires_at <= datetime('now')")
    .run()
  return { cleared: result.changes }
}

function getCacheStats(): CacheStats {
  const db = getAppDb()
  const row = db
    .prepare('SELECT COUNT(*) as total, COALESCE(SUM(LENGTH(response_json)), 0) as totalSize FROM llm_cache')
    .get() as { total: number; totalSize: number }
  return { total: row.total, totalSize: row.totalSize }
}

export {
  getConfig,
  getDecryptedConfig,
  updateConfig,
  clearCache,
  clearExpiredCache,
  getCacheStats,
}
export type { ApiConfigMasked, ApiConfigData, UpdateConfigParams, CacheStats }
