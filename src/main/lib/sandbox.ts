// S8: 沙箱工具集 — 路径安全验证 + 工具执行器
import * as path from 'path'
import * as fs from 'fs'
import { getDataPath } from '../db'

class SandboxPathValidator {
  private basePath: string

  constructor(bookId: string) {
    const dataPath = getDataPath()
    this.basePath = path.join(dataPath, 'workspace', bookId, 'temp')

    // 确保临时目录存在
    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true })
    }
  }

  /** 解析请求路径，防路径穿越，仅允许 .txt/.md */
  resolve(requestedPath: string): string {
    const resolved = path.resolve(this.basePath, requestedPath)

    // 防止路径穿越攻击
    if (!resolved.startsWith(this.basePath)) {
      throw new Error(`路径越界: ${requestedPath}`)
    }

    // 只允许 .txt / .md 文件
    const ext = path.extname(resolved).toLowerCase()
    if (ext !== '.txt' && ext !== '.md') {
      throw new Error(`不允许的文件类型: ${ext}`)
    }

    return resolved.trim()
  }

  get tempDir(): string {
    return this.basePath
  }
}

class ToolExecutor {
  private sandbox: SandboxPathValidator

  constructor(bookId: string) {
    this.sandbox = new SandboxPathValidator(bookId)
  }

  async execute(toolName: string, args: Record<string, any>): Promise<string> {
    switch (toolName) {
      case 'read_file': {
        const filePath = this.sandbox.resolve(args.path)
        if (!fs.existsSync(filePath)) {
          throw new Error(`文件不存在: ${filePath}`)
        }
        return fs.readFileSync(filePath, 'utf-8')
      }
      case 'write_file': {
        const filePath = this.sandbox.resolve(args.path)
        fs.writeFileSync(filePath, String(args.content), 'utf-8')
        return `写入成功: ${filePath}`
      }
      case 'create_temp_file': {
        const filename = path.basename(args.filename)
        const filePath = path.join(this.sandbox.tempDir, filename)
        // 验证扩展名
        const ext = path.extname(filename).toLowerCase()
        if (ext !== '.txt' && ext !== '.md' && ext !== '.json') {
          throw new Error(`不允许的文件类型: ${ext}`)
        }
        fs.writeFileSync(filePath, String(args.content), 'utf-8')
        return filePath
      }
      case 'delete_temp_file': {
        const filePath = this.sandbox.resolve(args.path)
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath)
          return `删除成功: ${filePath}`
        }
        return `文件不存在: ${filePath}`
      }
      case 'list_temp_files': {
        const files = fs.readdirSync(this.sandbox.tempDir)
        return JSON.stringify(files)
      }
      default:
        throw new Error(`未知工具: ${toolName}`)
    }
  }
}

export { SandboxPathValidator, ToolExecutor }
