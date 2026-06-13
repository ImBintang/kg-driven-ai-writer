import { ipcMain } from 'electron'
import { todosService } from '../services/todos.service'

export function registerTodosIpc(): void {
  ipcMain.handle('todos:list-by-book', async (_event, bookId: string) => {
    return todosService.listByBook(bookId)
  })

  ipcMain.handle('todos:create', async (_event, bookId: string, data) => {
    return todosService.create(bookId, data)
  })

  ipcMain.handle('todos:update', async (_event, bookId: string, id: string, data) => {
    return todosService.update(bookId, id, data)
  })

  ipcMain.handle('todos:delete', async (_event, bookId: string, id: string) => {
    todosService.delete(bookId, id)
  })

  ipcMain.handle('todos:reorder', async (_event, bookId: string, orderedIds: string[]) => {
    todosService.reorder(bookId, orderedIds)
  })
}
