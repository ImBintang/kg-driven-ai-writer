import { create } from 'zustand'

interface ApiConfig {
  id: 1
  apiUrl: string
  apiKey: string
  flashModel: string
  proModel: string
  thinkingModel: string | null
  flashBackupModels: string[]
  proBackupModels: string[]
  degradationEnabled: boolean
  createdAt: string
  updatedAt: string
}

interface ConfigStore {
  config: ApiConfig | null
  dataPath: string
  loading: boolean

  loadConfig: () => Promise<void>
  setDataPath: (path: string) => void
}

export const useConfigStore = create<ConfigStore>((set) => ({
  config: null,
  dataPath: '',
  loading: false,

  loadConfig: async () => {
    set({ loading: true })
    try {
      const dataPath = await window.electronAPI.system.getDataPath()
      set({ dataPath, loading: false })
    } catch {
      set({ loading: false })
    }
  },

  setDataPath: (path: string) => {
    set({ dataPath: path })
  },
}))
