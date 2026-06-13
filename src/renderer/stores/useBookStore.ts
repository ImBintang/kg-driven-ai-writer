import { create } from 'zustand'

interface BookStore {
  books: Book[]
  currentBookId: string | null
  loading: boolean
  error: string | null
  currentBook: Book | null

  loadBooks: () => Promise<void>
  setCurrentBook: (id: string) => void
  createBook: (params: CreateBookParams) => Promise<Book | null>
  updateBook: (id: string, params: UpdateBookParams) => Promise<Book | null>
  deleteBook: (id: string) => Promise<void>
}

export const useBookStore = create<BookStore>((set, get) => ({
  books: [],
  currentBookId: null,
  loading: false,
  error: null,

  get currentBook() {
    const { books, currentBookId } = get()
    return books.find((b) => b.id === currentBookId) ?? null
  },

  loadBooks: async () => {
    set({ loading: true, error: null })
    try {
      const books = await window.electronAPI.book.list()
      set({ books, loading: false })
    } catch (err: any) {
      set({ error: err.message, loading: false })
    }
  },

  setCurrentBook: (id: string) => {
    set({ currentBookId: id })
  },

  createBook: async (params) => {
    try {
      const book = await window.electronAPI.book.create(params)
      set((state) => ({
        books: [book, ...state.books],
        currentBookId: book.id,
      }))
      return book
    } catch (err: any) {
      set({ error: err.message })
      return null
    }
  },

  updateBook: async (id, params) => {
    try {
      const book = await window.electronAPI.book.update(id, params)
      if (book) {
        set((state) => ({
          books: state.books.map((b) => (b.id === id ? book : b)),
        }))
      }
      return book
    } catch (err: any) {
      set({ error: err.message })
      return null
    }
  },

  deleteBook: async (id) => {
    try {
      await window.electronAPI.book.delete(id)
      set((state) => ({
        books: state.books.filter((b) => b.id !== id),
        currentBookId: state.currentBookId === id ? null : state.currentBookId,
      }))
    } catch (err: any) {
      set({ error: err.message })
    }
  },
}))
