// 存储路径迁移服务
import * as fs from 'fs'
import * as path from 'path'
import { initAppDatabase } from '../db'

export async function migrateDataPath(
  oldPath: string,
  newPath: string,
  onProgress: (pct: number) => void,
): Promise<{ success: boolean; error?: string }> {
  // 检查源路径存在
  if (!fs.existsSync(oldPath)) {
    return { success: false, error: '原始数据路径不存在' }
  }

  // 检查新路径是否与旧路径相同
  if (path.resolve(oldPath) === path.resolve(newPath)) {
    return { success: false, error: '新路径与当前路径相同' }
  }

  // 确保新路径目录存在
  try {
    fs.mkdirSync(newPath, { recursive: true })
  } catch {
    return { success: false, error: '无法创建目标路径' }
  }

  // 计算总字节数以估算进度
  let totalBytes = 0
  function countBytes(dir: string): void {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    for (const ent of entries) {
      const full = path.join(dir, ent.name)
      if (ent.isDirectory()) {
        countBytes(full)
      } else {
        try {
          totalBytes += fs.statSync(full).size
        } catch { /* ignore stat errors */ }
      }
    }
  }
  try {
    countBytes(oldPath)
  } catch {
    // 无法计算大小时直接复制
  }
  onProgress(0)

  let copiedBytes = 0

  function copyDir(src: string, dest: string): void {
    fs.mkdirSync(dest, { recursive: true })
    const entries = fs.readdirSync(src, { withFileTypes: true })
    for (const ent of entries) {
      const srcFull = path.join(src, ent.name)
      const destFull = path.join(dest, ent.name)
      if (ent.isDirectory()) {
        copyDir(srcFull, destFull)
      } else {
        fs.copyFileSync(srcFull, destFull)
        try {
          copiedBytes += fs.statSync(srcFull).size
        } catch { /* ignore */ }
        if (totalBytes > 0) {
          onProgress(Math.min(99, Math.round((copiedBytes / totalBytes) * 100)))
        }
      }
    }
  }

  try {
    copyDir(oldPath, newPath)
  } catch (err: any) {
    return { success: false, error: '文件复制失败: ' + (err.message || '') }
  }

  // 更新 config.json 中的 dataPath
  const configFile = path.join(oldPath, '..', 'config.json')
  try {
    const config = JSON.parse(fs.readFileSync(configFile, 'utf-8'))
    config.dataPath = newPath
    // 写入新路径下的 config.json 的同级目录
    const newConfigFile = path.join(path.dirname(newPath), 'config.json')
    fs.writeFileSync(newConfigFile, JSON.stringify(config, null, 2))
  } catch {
    // config.json 更新失败不阻塞迁移
  }

  // 初始化新路径的数据库连接
  try {
    initAppDatabase(newPath)
  } catch (err: any) {
    return { success: false, error: '数据库初始化失败: ' + (err.message || '') }
  }

  onProgress(100)
  return { success: true }
}
