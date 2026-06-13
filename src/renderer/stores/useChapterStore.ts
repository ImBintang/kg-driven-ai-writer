import { create } from 'zustand'
import { useBookStore } from './useBookStore'

interface ChapterStore {
  chapters: ChapterEntry[]
  loading: boolean
  error: string | null
  currentChapter: ChapterEntry | null

  loadChapters: () => Promise<void>
  getMaxChapterNumber: () => Promise<number>
  setCurrentChapter: (chapter: ChapterEntry | null) => void
  reset: () => void
}

export const useChapterStore = create<ChapterStore>((set, get) => ({
  chapters: [],
  loading: false,
  error: null,
  currentChapter: null,

  loadChapters: async () => {
    const currentBookId = useBookStore.getState().currentBookId
    if (!currentBookId) return

    set({ loading: true, error: null })
    try {
      const chapters = await window.electronAPI.chapter.list(currentBookId)
      set({ chapters, loading: false })
    } catch (err: any) {
      set({ error: err.message || '加载章节失败', loading: false })
    }
  },

  getMaxChapterNumber: async () => {
    const currentBookId = useBookStore.getState().currentBookId
    if (!currentBookId) return 0
    return window.electronAPI.chapter.getMaxNumber(currentBookId)
  },

  setCurrentChapter: (chapter) => set({ currentChapter: chapter }),

  reset: () => set({ chapters: [], loading: false, error: null, currentChapter: null }),
}))
