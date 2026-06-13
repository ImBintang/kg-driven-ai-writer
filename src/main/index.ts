import { app, BrowserWindow, dialog, protocol, net } from 'electron'
import * as path from 'path'
import * as fs from 'fs'
import { initAppDatabase, getDataPath, closeAllDb } from './db'
import { registerAllIpcHandlers } from './ipc'

let mainWindow: BrowserWindow | null = null

function getDefaultDataPath(): string {
  return path.join(app.getPath('userData'), 'data')
}

async function setupDataPath(): Promise<string> {
  // 检查是否有已保存的数据路径
  const configFile = path.join(app.getPath('userData'), 'config.json')
  let dataPath = getDefaultDataPath()

  try {
    if (fs.existsSync(configFile)) {
      const config = JSON.parse(fs.readFileSync(configFile, 'utf-8'))
      if (config.dataPath && fs.existsSync(config.dataPath)) {
        dataPath = config.dataPath
      }
    }
  } catch {
    // ignore config read error
  }

  // 如果默认路径不存在，提示用户选择
  if (!fs.existsSync(dataPath)) {
    const result = await dialog.showOpenDialog({
      title: '选择数据存储路径',
      properties: ['openDirectory', 'createDirectory'],
    })
    if (!result.canceled && result.filePaths.length > 0) {
      dataPath = result.filePaths[0]
    }
  }

  // 持久化配置
  fs.mkdirSync(path.dirname(configFile), { recursive: true })
  fs.writeFileSync(configFile, JSON.stringify({ dataPath }, null, 2))

  return dataPath
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1280,
    minHeight: 720,
    title: 'KG AI Writer',
    frame: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // 开发环境加载 vite dev server
  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  const dataPath = await setupDataPath()

  // 初始化全局数据库
  initAppDatabase(dataPath)

  // 注册全部 IPC 处理函数
  registerAllIpcHandlers()

  // 注册本地字体 protocol
  const fontsPath = path.join(app.getPath('userData'), 'fonts')
  fs.mkdirSync(fontsPath, { recursive: true })
  protocol.handle('app-font', (request) => {
    const fileName = request.url.slice('app-font://'.length)
    const filePath = path.join(fontsPath, fileName)
    return net.fetch('file:///' + filePath.replace(/\\/g, '/'))
  })

  // 异步下载字体（不阻塞窗口启动）
  import('./lib/font-downloader').then(({ ensureFonts }) => {
    ensureFonts(fontsPath).catch(() => { /* 字体下载失败不影响启动 */ })
  })

  // 创建窗口
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  closeAllDb()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  closeAllDb()
})
