import Database from 'better-sqlite3'
import * as path from 'path'
import * as fs from 'fs'
import { INIT_GLOBAL_SQL } from './migrations/global/0000_init'
import { INIT_BOOK_SQL } from './migrations/book/0000_init'
import { insertDefaultData } from './seed'

let appDb: Database | null = null
let currentBookDb: Database | null = null
let dataPath: string | null = null

/**
 * 初始化全局 app.db
 */
export function initAppDatabase(dp: string): Database {
  dataPath = dp

  // 确保目录存在
  fs.mkdirSync(dp, { recursive: true })
  fs.mkdirSync(path.join(dp, 'books'), { recursive: true })
  fs.mkdirSync(path.join(dp, 'workspace'), { recursive: true })
  fs.mkdirSync(path.join(dp, 'exports'), { recursive: true })
  fs.mkdirSync(path.join(dp, 'logs'), { recursive: true })

  const dbPath = path.join(dp, 'app.db')
  appDb = new Database(dbPath)
  appDb.pragma('journal_mode = WAL')
  appDb.pragma('foreign_keys = ON')

  // 执行全局迁移
  appDb.exec(INIT_GLOBAL_SQL)

  // 插入默认数据
  insertDefaultData(appDb)

  return appDb
}

/** 获取全局 app.db 连接（单例） */
export function getAppDb(): Database {
  if (!appDb) {
    throw new Error('app.db 尚未初始化，请先调用 initAppDatabase()')
  }
  return appDb
}

/** 获取当前数据路径 */
export function getDataPath(): string {
  if (!dataPath) {
    throw new Error('dataPath 尚未设置')
  }
  return dataPath
}

/** 获取指定书籍的 db 文件路径 */
export function getDbPath(bookId: string): string {
  return path.join(getDataPath(), 'books', `${bookId}.db`)
}

/**
 * 初始化新的书籍独立数据库
 */
export function initBookDatabase(bookId: string): Database {
  const dbPath = getDbPath(bookId)
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  // 执行书籍 db 建表 SQL（含 FTS5 虚拟表和触发器）
  db.exec(INIT_BOOK_SQL)

  return db
}

/**
 * 打开已有书籍数据库（lazy open）
 */
export function openBookDb(bookId: string): Database {
  // 先关闭当前书籍数据库
  closeBookDb()

  const dbPath = getDbPath(bookId)
  if (!fs.existsSync(dbPath)) {
    throw new Error(`书籍数据库不存在: ${dbPath}`)
  }

  currentBookDb = new Database(dbPath)
  currentBookDb.pragma('journal_mode = WAL')
  currentBookDb.pragma('foreign_keys = ON')

  return currentBookDb
}

/**
 * 获取当前书籍 db 连接
 */
export function getCurrentBookDb(): Database | null {
  return currentBookDb
}

/**
 * 确保当前书籍 db 已打开（用于需要 db 的操作）
 */
export function requireBookDb(): Database {
  if (!currentBookDb) {
    throw new Error('当前未打开任何书籍数据库')
  }
  return currentBookDb
}

/**
 * 关闭当前书籍数据库连接
 */
export function closeBookDb(): void {
  if (currentBookDb) {
    currentBookDb.close()
    currentBookDb = null
  }
}

/**
 * 关闭所有数据库连接
 */
export function closeAllDb(): void {
  closeBookDb()
  if (appDb) {
    appDb.close()
    appDb = null
  }
}

/**
 * 删除书籍数据库文件
 */
export function deleteBookDatabase(bookId: string): void {
  const dbPath = getDbPath(bookId)
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath)
  }
  // 清理 wal/shm 文件
  for (const ext of ['-wal', '-shm']) {
    const walPath = dbPath + ext
    if (fs.existsSync(walPath)) {
      fs.unlinkSync(walPath)
    }
  }
}
