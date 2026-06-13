import { create } from 'zustand'
import type { NarrativeLine } from '@/types/plot'

interface OutlinePlotStore {
  // ─── 大纲 ───
  outlines: OutlineDraft[]
  outlineLoading: boolean

  // ─── 情节 ───
  plots: PlotEntry[]
  plotFilter: 'all' | NarrativeLine
  plotLoading: boolean

  // ─── 提取流程 ───
  extractionResult: ExtractedPlot[] | null
  extractionBusy: boolean
  overlapResults: PlotOverlapCheck[]

  // ─── 错误 ───
  error: string | null

  // ─── 大纲操作 ───
  loadOutlines: (bookId: string) => Promise<void>
  createOutline: (bookId: string, params: CreateOutlineParams) => Promise<void>
  updateOutline: (bookId: string, id: string, params: UpdateOutlineParams) => Promise<void>
  deleteOutline: (bookId: string, id: string) => Promise<void>
  reorderOutlines: (bookId: string, items: ReorderItem[]) => Promise<void>

  // ─── 情节操作 ───
  loadPlots: (bookId: string) => Promise<void>
  setPlotFilter: (filter: 'all' | NarrativeLine) => void
  startExtraction: (bookId: string, chapterContents: string[], chapterRange: { from: number; to: number }) => Promise<void>
  confirmExtractedPlots: (bookId: string, plots: CreatePlotParams[]) => Promise<{ inserted: number; foreshadowingTodos: number }>
  cancelExtraction: () => void
  updatePlot: (bookId: string, id: string, params: any) => Promise<void>
  deletePlot: (bookId: string, id: string) => Promise<void>

  reset: () => void
}

export const useOutlinePlotStore = create<OutlinePlotStore>((set, get) => ({
  outlines: [],
  outlineLoading: false,

  plots: [],
  plotFilter: 'all',
  plotLoading: false,

  extractionResult: null,
  extractionBusy: false,
  overlapResults: [],

  error: null,

  // ─── 大纲操作 ───

  loadOutlines: async (bookId) => {
    set({ outlineLoading: true, error: null })
    try {
      const outlines = await window.electronAPI.outline.list(bookId)
      set({ outlines, outlineLoading: false })
    } catch (err: any) {
      set({ error: err.message, outlineLoading: false })
    }
  },

  createOutline: async (bookId, params) => {
    set({ error: null })
    try {
      await window.electronAPI.outline.create(bookId, params)
      await get().loadOutlines(bookId)
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  updateOutline: async (bookId, id, params) => {
    set({ error: null })
    try {
      await window.electronAPI.outline.update(bookId, id, params)
      await get().loadOutlines(bookId)
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  deleteOutline: async (bookId, id) => {
    set({ error: null })
    try {
      await window.electronAPI.outline.delete(bookId, id)
      set((state) => ({
        outlines: state.outlines.filter((o) => o.id !== id),
      }))
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  reorderOutlines: async (bookId, items) => {
    set({ error: null })
    try {
      await window.electronAPI.outline.reorder(bookId, items)
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  // ─── 情节操作 ───

  loadPlots: async (bookId) => {
    set({ plotLoading: true, error: null })
    try {
      const { plotFilter } = get()
      const filters: any = {}
      if (plotFilter !== 'all') filters.narrativeLine = plotFilter
      const plots = await window.electronAPI.plot.list(bookId, filters)
      set({ plots, plotLoading: false })
    } catch (err: any) {
      set({ error: err.message, plotLoading: false })
    }
  },

  setPlotFilter: (filter) => {
    set({ plotFilter: filter })
  },

  startExtraction: async (bookId, chapterContents, chapterRange) => {
    set({ extractionBusy: true, error: null })
    try {
      const result = await window.electronAPI.plot.extract(bookId, { chapterContents, chapterRange })
      if (result.success && Array.isArray(result.data)) {
        set({
          extractionResult: result.data as ExtractedPlot[],
          extractionBusy: false,
        })
      } else {
        set({
          extractionResult: null,
          extractionBusy: false,
          error: result.error || '情节提取失败',
        })
      }
    } catch (err: any) {
      set({ extractionBusy: false, error: err.message })
    }
  },

  confirmExtractedPlots: async (bookId, plots) => {
    set({ error: null })
    try {
      const result = await window.electronAPI.plot.batchCreate(bookId, { plots })
      set({ extractionResult: null })
      await get().loadPlots(bookId)
      return result
    } catch (err: any) {
      set({ error: err.message })
      throw err
    }
  },

  cancelExtraction: () => {
    set({ extractionResult: null, extractionBusy: false })
  },

  updatePlot: async (bookId, id, params) => {
    set({ error: null })
    try {
      const updated = await window.electronAPI.plot.update(bookId, id, params)
      if (updated) {
        set((state) => ({
          plots: state.plots.map((p) => (p.id === id ? updated : p)),
        }))
      }
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  deletePlot: async (bookId, id) => {
    set({ error: null })
    try {
      await window.electronAPI.plot.delete(bookId, id)
      set((state) => ({
        plots: state.plots.filter((p) => p.id !== id),
      }))
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  reset: () => {
    set({
      outlines: [],
      outlineLoading: false,
      plots: [],
      plotFilter: 'all',
      plotLoading: false,
      extractionResult: null,
      extractionBusy: false,
      overlapResults: [],
      error: null,
    })
  },
}))
