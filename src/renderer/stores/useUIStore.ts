import { create } from 'zustand'

const THEME_KEY = 'kg-theme'
const getInitialDarkMode = (): boolean => {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'dark') return true
    if (stored === 'light') return false
  } catch { /* localStorage not available */ }
  return false
}

interface UIStore {
  sidebarCollapsed: boolean
  darkMode: boolean

  toggleSidebar: () => void
  toggleDarkMode: () => void
}

export const useUIStore = create<UIStore>((set) => ({
  sidebarCollapsed: false,
  darkMode: getInitialDarkMode(),

  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

  toggleDarkMode: () =>
    set((state) => {
      const next = !state.darkMode
      if (next) {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
      try {
        localStorage.setItem(THEME_KEY, next ? 'dark' : 'light')
      } catch { /* localStorage not available */ }
      return { darkMode: next }
    }),
}))

// 初始化时应用暗色模式 class
if (getInitialDarkMode()) {
  document.documentElement.classList.add('dark')
}
