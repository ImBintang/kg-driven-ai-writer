// 情节/大纲类型定义 — 渲染进程专用
// 与 api.d.ts 全局类型配合使用

export type NarrativeLine = 'main' | 'subplot' | 'background'
export type OutlineStatus = 'planned' | 'writing' | 'done'

export const NARRATIVE_LINE_LABELS: Record<NarrativeLine, string> = {
  main: '主线',
  subplot: '支线',
  background: '背景线',
}

export const NARRATIVE_LINE_COLORS: Record<NarrativeLine, string> = {
  main: 'bg-amber-100 text-amber-800',
  subplot: 'bg-stone-100 text-stone-600',
  background: 'bg-slate-100 text-slate-500',
}

export const OUTLINE_STATUS_LABELS: Record<OutlineStatus, string> = {
  planned: '待写',
  writing: '写作中',
  done: '已完成',
}

export const OUTLINE_STATUS_COLORS: Record<OutlineStatus, string> = {
  planned: 'bg-slate-100 text-slate-600',
  writing: 'bg-amber-100 text-amber-800',
  done: 'bg-emerald-100 text-emerald-800',
}
