// 字体离线缓存 — 从 Google Fonts API 下载 woff2 文件到本地
import * as https from 'https'
import * as fs from 'fs'
import * as path from 'path'

interface FontSpec {
  family: string
  weights: number[]
}

const FONTS: FontSpec[] = [
  { family: 'Noto+Serif+SC', weights: [400] },
  { family: 'Libre+Baskerville', weights: [400] },
]

function buildGoogleCssUrl(family: string, weights: number[]): string {
  const w = weights.join(';')
  return `https://fonts.googleapis.com/css2?family=${family}:wght@${w}&display=swap`
}

interface FontFile {
  family: string
  weight: number
  url: string
}

function parseCssForUrls(css: string): FontFile[] {
  const files: FontFile[] = []
  // 匹配 @font-face 块中所有 url(...) 和 font-weight
  const blocks = css.split('@font-face')
  for (const block of blocks) {
    if (!block.includes('url(')) continue
    const urlMatch = block.match(/url\((https:\/\/[^)]+)\)/)
    const weightMatch = block.match(/font-weight:\s*(\d+)/)
    const familyMatch = block.match(/font-family:\s*'([^']+)'/)
    if (urlMatch && weightMatch) {
      files.push({
        family: (familyMatch?.[1] || '').replace(/\s+/g, '-').toLowerCase(),
        weight: parseInt(weightMatch[1]),
        url: urlMatch[1],
      })
    }
  }
  return files
}

function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest)
    https.get(url, { headers: { 'User-Agent': 'KG-AI-Writer/1.0' } }, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        const redirectUrl = res.headers.location
        if (redirectUrl) {
          file.close()
          fs.unlinkSync(dest)
          downloadFile(redirectUrl, dest).then(resolve).catch(reject)
          return
        }
      }
      if (res.statusCode !== 200) {
        file.close()
        fs.unlinkSync(dest)
        reject(new Error(`HTTP ${res.statusCode}`))
        return
      }
      res.pipe(file)
      file.on('finish', () => {
        file.close()
        resolve()
      })
    }).on('error', (err) => {
      file.close()
      if (fs.existsSync(dest)) fs.unlinkSync(dest)
      reject(err)
    })
  })
}

export async function ensureFonts(fontsDir: string): Promise<void> {
  fs.mkdirSync(fontsDir, { recursive: true })

  for (const font of FONTS) {
    const cssUrl = buildGoogleCssUrl(font.family, font.weights)
    try {
      const cssContent = await new Promise<string>((resolve, reject) => {
        https.get(cssUrl, { headers: { 'User-Agent': 'KG-AI-Writer/1.0' } }, (res) => {
          let data = ''
          res.on('data', (chunk) => (data += chunk))
          res.on('end', () => resolve(data))
          res.on('error', reject)
        }).on('error', reject)
      })

      const fontFiles = parseCssForUrls(cssContent)
      for (const ff of fontFiles) {
        const fileName = `${ff.family}-${ff.weight}.woff2`
        const destPath = path.join(fontsDir, fileName)
        if (fs.existsSync(destPath)) continue
        try {
          await downloadFile(ff.url, destPath)
        } catch {
          // 单个字体下载失败不影响其他
        }
      }
    } catch {
      // 整个字体族获取失败不阻塞
    }
  }
}
