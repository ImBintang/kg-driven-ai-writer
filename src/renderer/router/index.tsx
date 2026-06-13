import { createHashRouter } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { DashboardPage } from '@/pages/DashboardPage'
import { WritingPage } from '@/pages/WritingPage'
import { KnowledgePage } from '@/pages/KnowledgePage'
import { OutlinePage } from '@/pages/OutlinePage'
import { BrainstormPage } from '@/pages/BrainstormPage'
import { PlotGraphPage } from '@/pages/PlotGraphPage'
import { PlotListPage } from '@/pages/PlotListPage'
import { ChapterListPage } from '@/pages/ChapterListPage'
import { KnowledgeSearchPage } from '@/pages/KnowledgeSearchPage'
import { SettingsPage } from '@/pages/SettingsPage'

export const router = createHashRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'writing', element: <WritingPage /> },
      { path: 'writing/:chapterId', element: <WritingPage /> },
      { path: 'knowledge', element: <KnowledgePage /> },
      { path: 'knowledge/graph/:entityId?', element: <KnowledgePage /> },
      { path: 'outline', element: <OutlinePage /> },
      { path: 'plots', element: <PlotListPage /> },
      { path: 'chapters', element: <ChapterListPage /> },
      { path: 'search', element: <KnowledgeSearchPage /> },
      { path: 'brainstorm', element: <BrainstormPage /> },
      { path: 'brainstorm/:topicId', element: <BrainstormPage /> },
      { path: 'plot-graph', element: <PlotGraphPage /> },
      { path: 'settings', element: <SettingsPage /> },
    ],
  },
])
