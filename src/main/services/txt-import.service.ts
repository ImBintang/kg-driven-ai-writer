// S7: TXT 导入 — 编码检测、正则拆分、冲突检测
import * as fs from 'fs'
import * as path from 'path'
import jschardet from 'jschardet'
import * as iconv from 'iconv-lite'
import { chapterService } from './chapter.service'

interface SplitResultItem {
  order: number
  matchedTitle: string
  chapterNumber: number
  content: string
  preview: string
  isOverlap: boolean
}

interface ImportConflict {
  type: 'full_overlap' | 'partial_overlap' | 'gap' | 'not_start_from_1'
  description: string
  conflictingRange: { from: number; to: number }
  existingRange: { from: number; to: number }
}

interface ImportPreviewResult {
  items: SplitResultItem[]
  existingChapters: number[]
  conflicts: ImportConflict[]
  totalChapters: number
  hasGap: boolean
  startsFromChapter1: boolean
}

interface ImportConfirmParams {
  items: SplitResultItem[]
  overlapAction: 'overwrite' | 'skip'
}

// ─── 中文数字转换 ───
const CHINESE_NUMBERS: Record<string, number> = {
  '零': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
  '六': 6, '七': 7, '八': 8, '九': 9, '十': 10,
  '百': 100, '千': 1000,
}

function chineseToNumber(text: string): number | null {
  if (/^\d+$/.test(text)) return parseInt(text, 10)

  // 简单中文数字解析
  if (text === '零') return 0
  let result = 0
  let temp = 0

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const val = CHINESE_NUMBERS[ch]
    if (val === undefined) return null

    if (val === 100 || val === 1000) {
      if (temp === 0) temp = 1
      temp *= val
    } else if (val === 10) {
      if (temp === 0) temp = 1
      temp *= val
    } else {
      temp += val
    }

    if (i === text.length - 1 || (CHINESE_NUMBERS[text[i + 1]] !== undefined && CHINESE_NUMBERS[text[i + 1]] >= 100)) {
      result += temp
      temp = 0
    }
  }
  return result + temp
}

// ─── 章节拆分器 ───

interface SplitterConfig {
  regex: RegExp
  chapterNumberExtractor: (line: string) => number | null
}

const SPLITTERS: SplitterConfig[] = [
  {
    regex: /^第[零一二三四五六七八九十百千\d]+[章节卷]\s*[^\n]*/im,
    chapterNumberExtractor: (line: string) => {
      const match = line.match(/^第([零一二三四五六七八九十百千\d]+)[章节卷]/)
      if (!match) return null
      return chineseToNumber(match[1])
    },
  },
  {
    regex: /^Chapter\s+\d+[^\n]*/im,
    chapterNumberExtractor: (line: string) => {
      const match = line.match(/^Chapter\s+(\d+)/i)
      return match ? parseInt(match[1], 10) : null
    },
  },
  {
    regex: /^#?\s*\d+[.\、\s]+[^\n]+$/m,
    chapterNumberExtractor: (line: string) => {
      const match = line.match(/^#?\s*(\d+)/)
      return match ? parseInt(match[1], 10) : null
    },
  },
]

function splitByConfig(
  content: string,
  config: SplitterConfig,
): SplitResultItem[] {
  const lines = content.split('\n')
  const matchPositions: Array<{ lineIndex: number; title: string; chapterNumber: number | null }> = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    // 使用全局匹配模式
    const testRegex = new RegExp(config.regex.source, config.regex.flags.includes('m') ? 'm' : 'm')
    if (testRegex.test(line)) {
      const num = config.chapterNumberExtractor(line)
      matchPositions.push({ lineIndex: i, title: line, chapterNumber: num })
    }
  }

  if (matchPositions.length === 0) return []

  const items: SplitResultItem[] = []
  let autoNum = 1

  for (let i = 0; i < matchPositions.length; i++) {
    const startLine = matchPositions[i].lineIndex
    const endLine = i < matchPositions.length - 1 ? matchPositions[i + 1].lineIndex : lines.length
    const chapterContent = lines.slice(startLine, endLine).join('\n').trim()
    const chapterNumber = matchPositions[i].chapterNumber ?? autoNum

    items.push({
      order: i + 1,
      matchedTitle: matchPositions[i].title,
      chapterNumber,
      content: chapterContent,
      preview: chapterContent.replace(/\s/g, '').slice(0, 100),
      isOverlap: false,
    })

    autoNum = chapterNumber + 1
  }

  return items
}

// ─── 编码检测 ───

function readFileWithEncoding(filePath: string): string {
  const buffer = fs.readFileSync(filePath)
  const detected = jschardet.detect(buffer)
  const encoding = detected.encoding || 'utf-8'

  if (encoding.toLowerCase() === 'utf-8' || encoding.toLowerCase() === 'utf8') {
    return buffer.toString('utf-8')
  }

  try {
    return iconv.decode(buffer, encoding)
  } catch {
    // 降级：尝试 GBK
    try {
      return iconv.decode(buffer, 'gbk')
    } catch {
      // 最终降级：UTF-8
      return buffer.toString('utf-8')
    }
  }
}

// ─── 存在章节号读取 ───

function getExistingChapterNumbers(bookId: string): number[] {
  try {
    const chapters = chapterService.list(bookId)
    return chapters.map((c) => c.chapterNumber).sort((a, b) => a - b)
  } catch {
    return []
  }
}

// ─── 导入服务 ───

const txtImportService = {
  /** 步骤1：读取文件并生成拆分预览 */
  preview(bookId: string, filePaths: string[]): ImportPreviewResult {
    // 按文件名排序
    const sorted = [...filePaths].sort((a, b) => a.localeCompare(b, 'zh'))

    // 读取所有文件
    const contents: string[] = []
    for (const fp of sorted) {
      const text = readFileWithEncoding(fp)
      contents.push(text)
    }

    // 拼接为单文本
    const fullText = contents.join('\n\n')

    // 尝试多正则拆分
    let items: SplitResultItem[] = []
    for (const cfg of SPLITTERS) {
      items = splitByConfig(fullText, cfg)
      if (items.length > 0) break
    }

    if (items.length === 0) {
      // 无法拆分 → 整文件作为单章
      items = [{
        order: 1,
        matchedTitle: path.basename(sorted[0], '.txt'),
        chapterNumber: 1,
        content: fullText,
        preview: fullText.replace(/\s/g, '').slice(0, 100),
        isOverlap: false,
      }]
    }

    // 冲突检测
    const existingChapters = getExistingChapterNumbers(bookId)
    const existingSet = new Set(existingChapters)
    const importNums = items.map((it) => it.chapterNumber)
    const minImport = Math.min(...importNums)
    const maxImport = Math.max(...importNums)

    const conflicts: ImportConflict[] = []

    // 重叠检测
    for (const item of items) {
      if (existingSet.has(item.chapterNumber)) {
        item.isOverlap = true
      }
    }

    const overlaps = items.filter((it) => it.isOverlap).map((it) => it.chapterNumber)
    if (overlaps.length > 0) {
      const minOverlap = Math.min(...overlaps)
      const maxOverlap = Math.max(...overlaps)
      const existingRangeFrom = Math.min(...existingChapters)
      const existingRangeTo = Math.max(...existingChapters)

      if (overlaps.length === items.length && existingChapters.length > 0) {
        conflicts.push({
          type: 'full_overlap',
          description: `导入章节（第${minImport}-${maxImport}章）完全覆盖已有章节（第${existingRangeFrom}-${existingRangeTo}章）`,
          conflictingRange: { from: minImport, to: maxImport },
          existingRange: { from: existingRangeFrom, to: existingRangeTo },
        })
      } else {
        conflicts.push({
          type: 'partial_overlap',
          description: `部分章节重叠：第${minOverlap}-${maxOverlap}章`,
          conflictingRange: { from: minOverlap, to: maxOverlap },
          existingRange: { from: existingRangeFrom, to: existingRangeTo },
        })
      }
    }

    // 不连续检测
    const hasGap = existingChapters.length > 0 && minImport > Math.max(...existingChapters) + 1
    if (hasGap) {
      conflicts.push({
        type: 'gap',
        description: `导入从第${minImport}章开始，与已有最后章节（第${Math.max(...existingChapters)}章）不连续`,
        conflictingRange: { from: minImport, to: maxImport },
        existingRange: { from: Math.min(...existingChapters), to: Math.max(...existingChapters) },
      })
    }

    // 不从第1章开始检测
    const startsFrom1 = minImport === 1
    if (existingChapters.length === 0 && !startsFrom1) {
      conflicts.push({
        type: 'not_start_from_1',
        description: `空书籍导入必须从第1章开始，当前从第${minImport}章开始`,
        conflictingRange: { from: minImport, to: maxImport },
        existingRange: { from: 0, to: 0 },
      })
    }

    return {
      items,
      existingChapters,
      conflicts,
      totalChapters: items.length,
      hasGap,
      startsFromChapter1: startsFrom1,
    }
  },

  /** 步骤2：确认导入 */
  confirm(bookId: string, params: ImportConfirmParams): {
    inserted: number
    skipped: number
    deleted: number
    knowledgeInvalidated: number
    entitiesDeleted: number
  } {
    const { items, overlapAction } = params

    // 统计重叠范围
    const overlapChapters = items
      .filter((it) => it.isOverlap)
      .map((it) => it.chapterNumber)

    return chapterService.overwriteChapters(bookId, {
      items: items.map((it) => ({
        chapterNumber: it.chapterNumber,
        title: it.matchedTitle,
        content: it.content,
      })),
      overlapAction,
      overlapChapters,
    })
  },
}

export { txtImportService }
export type { SplitResultItem, ImportConflict, ImportPreviewResult, ImportConfirmParams }
