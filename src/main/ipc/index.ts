import { registerBookIpc } from './book.ipc'
import { registerTodosIpc } from './todos.ipc'
import { registerRecentActivitiesIpc } from './recentActivities.ipc'
import { registerSystemIpc } from './system.ipc'
import { registerKnowledgeIpc } from './knowledge.ipc'
import { registerPlotIpc } from './plot.ipc'
import { registerOutlineIpc } from './outline.ipc'
import { registerChapterIpc } from './chapter.ipc'
import { registerApiConfigIpc } from './api-config.ipc'
import { registerSearchIpc } from './search.ipc'
import { registerBrainstormIpc } from './brainstorm.ipc'

export function registerAllIpcHandlers(): void {
  registerBookIpc()
  registerTodosIpc()
  registerRecentActivitiesIpc()
  registerSystemIpc()
  registerKnowledgeIpc()
  registerPlotIpc()
  registerOutlineIpc()
  registerChapterIpc()
  registerApiConfigIpc()
  registerSearchIpc()
  registerBrainstormIpc()
}
