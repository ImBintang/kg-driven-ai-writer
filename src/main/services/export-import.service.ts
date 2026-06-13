// S8: .ai-book 导出/导入服务
// 格式：ZIP 包含 metadata.json + data.db + cover.jpg + workspace/
import * as fs from 'fs'
import * as path from 'path'
import archiver from 'archiver'
import * as unzipper from 'unzipper'
import { v4 as uuidv4 } from 'uuid'
import { getAppDb, openBookDb, getDataPath } from '../db'
import { INIT_BOOK_SQL } from '../db/migrations/book/0000_init'

// ─── 导出 ───

async function exportBook(bookId: string, destPath: string): Promise<void> {
  const appDb = getAppDb()
  const dataPath = getDataPath()

  // 读取 book 元数据
  const bookRow = appDb
    .prepare('SELECT * FROM book WHERE id = ?')
    .get(bookId) as Record<string, unknown> | undefined
  if (!bookRow) {
    throw new Error(`书籍 ${bookId} 不存在`)
  }

  const bookTitle = String(bookRow.title || 'untitled')
  const bookDbPath = path.join(dataPath, 'books', `${bookId}.db`)

  // 关闭 book db 连接（避免文件锁定）
  const bookDb = openBookDb(bookId)
  bookDb.close()

  // 生成 metadata.json
  const metadata = {
    title: bookRow.title,
    description: bookRow.description || null,
    nounCategories: bookRow.noun_categories ? JSON.parse(String(bookRow.noun_categories)) : [],
    exportedAt: new Date().toISOString(),
    version: '1.0',
    appVersion: '1.0.0',
  }

  // 创建 zip
  const output = fs.createWriteStream(destPath)
  const archive = archiver('zip', { zlib: { level: 9 } })

  const finished = new Promise<void>((resolve, reject) => {
    output.on('close', resolve)
    archive.on('error', reject)
  })

  archive.pipe(output)

  // 添加 metadata.json
  archive.append(JSON.stringify(metadata, null, 2), { name: 'metadata.json' })

  // 添加 data.db
  if (fs.existsSync(bookDbPath)) {
    archive.file(bookDbPath, { name: 'data.db' })
  }

  // 添加 cover（如果存在）
  const coverPath = bookRow.cover_path ? String(bookRow.cover_path) : null
  if (coverPath && fs.existsSync(coverPath)) {
    const ext = path.extname(coverPath) || '.jpg'
    archive.file(coverPath, { name: `cover${ext}` })
  }

  // 添加 workspace
  const workspaceDir = path.join(dataPath, 'workspace', bookId)
  if (fs.existsSync(workspaceDir)) {
    archive.directory(workspaceDir, 'workspace')
  }

  await archive.finalize()
  await finished

  // 重新打开 book db（恢复连接）
  openBookDb(bookId)
}

// ─── 导入 ───

async function importBook(filePath: string): Promise<{
  id: string
  title: string
}> {
  const appDb = getAppDb()
  const dataPath = getDataPath()

  // 读取 zip → 临时目录
  const tmpDir = path.join(dataPath, 'temp_import', uuidv4())
  fs.mkdirSync(tmpDir, { recursive: true })

  try {
    // 解压
    await new Promise<void>((resolve, reject) => {
      fs.createReadStream(filePath)
        .pipe(unzipper.Extract({ path: tmpDir }))
        .on('close', resolve)
        .on('error', reject)
    })

    // 读取 metadata.json
    const metadataPath = path.join(tmpDir, 'metadata.json')
    if (!fs.existsSync(metadataPath)) {
      throw new Error('缺少 metadata.json，文件可能已损坏')
    }
    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'))

    // 验证版本兼容性
    if (metadata.version && metadata.version !== '1.0') {
      throw new Error(`不支持的 .ai-book 版本: ${metadata.version}`)
    }

    // 生成新 book_id
    const newBookId = uuidv4()
    const now = new Date().toISOString()

    // 复制 data.db
    const srcDbPath = path.join(tmpDir, 'data.db')
    const destDbPath = path.join(dataPath, 'books', `${newBookId}.db`)

    if (fs.existsSync(srcDbPath)) {
      fs.copyFileSync(srcDbPath, destDbPath)

      // 打开新 db 运行 DDL 补齐
      const BetterSQLite3 = require('better-sqlite3')
      const newDb = new BetterSQLite3(destDbPath)
      newDb.pragma('journal_mode = WAL')
      newDb.exec(INIT_BOOK_SQL)
      newDb.close()
    } else {
      // 无 data.db 时创建空 db
      const BetterSQLite3 = require('better-sqlite3')
      const newDb = new BetterSQLite3(destDbPath)
      newDb.pragma('journal_mode = WAL')
      newDb.exec(INIT_BOOK_SQL)
      newDb.close()
    }

    // 处理 cover
    let coverPath: string | null = null
    const coverFiles = fs
      .readdirSync(tmpDir)
      .filter(
        (f) => f.startsWith('cover.') && ['.jpg', '.png', '.jpeg'].includes(path.extname(f)),
      )
    if (coverFiles.length > 0) {
      const coverDest = path.join(dataPath, 'covers', `${newBookId}${path.extname(coverFiles[0])}`)
      if (!fs.existsSync(path.dirname(coverDest))) {
        fs.mkdirSync(path.dirname(coverDest), { recursive: true })
      }
      fs.copyFileSync(path.join(tmpDir, coverFiles[0]), coverDest)
      coverPath = coverDest
    }

    // 处理 workspace
    const workspaceDest = path.join(dataPath, 'workspace', newBookId)
    const workspaceSrc = path.join(tmpDir, 'workspace')
    if (fs.existsSync(workspaceSrc)) {
      if (!fs.existsSync(workspaceDest)) {
        fs.mkdirSync(workspaceDest, { recursive: true })
      }
      copyDirectory(workspaceSrc, workspaceDest)
    }

    // INSERT 到 app.db.book 表
    const nounCategories = metadata.nounCategories || []
    appDb
      .prepare(
        `INSERT INTO book (id, title, description, cover_path, noun_categories, model_config, created_at, updated_at)
       VALUES (@id, @title, @description, @coverPath, @nounCategories, @modelConfig, @createdAt, @updatedAt)`,
      )
      .run({
        id: newBookId,
        title: metadata.title || '导入的书籍',
        description: metadata.description || null,
        coverPath,
        nounCategories: JSON.stringify(nounCategories),
        modelConfig: null,
        createdAt: now,
        updatedAt: now,
      })

    return { id: newBookId, title: metadata.title || '导入的书籍' }
  } finally {
    // 清理临时目录
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    } catch {
      // 忽略清理失败
    }
  }
}

// ─── 辅助 ───

function copyDirectory(src: string, dest: string): void {
  const entries = fs.readdirSync(src, { withFileTypes: true })
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      if (!fs.existsSync(destPath)) {
        fs.mkdirSync(destPath, { recursive: true })
      }
      copyDirectory(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

export { exportBook, importBook }
