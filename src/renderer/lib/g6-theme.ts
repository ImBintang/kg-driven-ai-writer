// G6 国风主题 — 颜色常量和节点/边样式工厂
// 知识图谱和情节图共用

// ─── 实体类型 → 颜色映射 ───

export const ENTITY_TYPE_COLORS: Record<string, string> = {
  '角色': '#C47E3A',
  '地点': '#5B8C5A',
  '功法': '#C23B22',
  '法宝': '#8B5E3C',
  '丹药': '#7A6F5E',
  '符箓': '#B8A080',
  '阵法': '#6A8F7E',
}

// 实体类型 → 颜色映射 (Tailwind CSS class 版本，用于 Badge/Tag 渲染)

export const ENTITY_TYPE_CSS_COLORS: Record<string, string> = {
  '角色': 'bg-amber-100 text-amber-800',
  '地点': 'bg-emerald-100 text-emerald-800',
  '功法': 'bg-red-100 text-red-800',
  '法宝': 'bg-purple-100 text-purple-800',
  '丹药': 'bg-cyan-100 text-cyan-800',
  '符箓': 'bg-yellow-100 text-yellow-800',
  '阵法': 'bg-blue-100 text-blue-800',
}

export const FALLBACK_COLORS = [
  '#8B7355', '#9E8B6C', '#A89880', '#B5A58E', '#C4B9A5',
]

let _fallbackIdx = 0
export function getEntityColor(type: string): string {
  if (ENTITY_TYPE_COLORS[type]) return ENTITY_TYPE_COLORS[type]
  const color = FALLBACK_COLORS[_fallbackIdx % FALLBACK_COLORS.length]
  _fallbackIdx++
  return color
}
export function resetFallbackIndex(): void { _fallbackIdx = 0 }

// ─── 叙事线颜色 ───

export const NARRATIVE_LINE_COLORS: Record<string, string> = {
  main: '#C47E3A',
  subplot: '#7A6F5E',
  background: '#E2DCD2',
}

export const VERMILION = '#C23B22'

// ─── 通用 G6 样式 ───

export const G6_COMMON = {
  nodeLabelFont: '"Noto Serif SC", serif',
  nodeLabelSize: 12,
  edgeLabelFont: '"Noto Serif SC", serif',
  edgeLabelSize: 10,
  canvasBg: 'transparent',
}

// ─── 知识图谱节点样式 ───

export function knowledgeNodeStyle(data: { color: string; isCenter?: boolean }) {
  return {
    fill: data.color,
    stroke: data.isCenter ? '#C47E3A' : '#E2DCD2',
    lineWidth: data.isCenter ? 3 : 1,
    labelFill: '#2B2B26',
    labelFontSize: G6_COMMON.nodeLabelSize,
    labelFontFamily: G6_COMMON.nodeLabelFont,
  }
}

// ─── 情节图节点样式 ───

export function plotNodeStyle(data: { color: string; size: number }) {
  return {
    fill: data.color,
    stroke: '#E2DCD2',
    lineWidth: 1,
    labelFill: '#2B2B26',
    labelFontSize: G6_COMMON.nodeLabelSize,
    labelFontFamily: G6_COMMON.nodeLabelFont,
    size: data.size,
  }
}

// ─── 边样式 ───

export function edgeStyle(data: { isDashed?: boolean; color?: string }) {
  return {
    stroke: data.color || (data.isDashed ? VERMILION : '#7A6F5E'),
    lineDash: data.isDashed ? [4, 4] : undefined,
    labelFill: '#7A6F5E',
    labelFontSize: G6_COMMON.edgeLabelSize,
    labelFontFamily: G6_COMMON.edgeLabelFont,
  }
}
