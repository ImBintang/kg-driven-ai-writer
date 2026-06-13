import { v4 as uuidv4 } from 'uuid'
import { openBookDb } from '../db'
import type Database from 'better-sqlite3'

// ─── 类型 ───

type NarrativeLine = 'main' | 'subplot' | 'background'

interface PlotForeshadowingItem {
  title: string
  detail: string
}

interface PlotRow {
  id: string
  name: string
  description: string | null
  chapter_from: number
  chapter_to: number
  story_time_order: number | null
  narrative_line: string
  viewpoint_entity_id: string | null
  same_event_group_id: string | null
  techniques: string | null
  foreshadowing: string | null
  predecessor_plot_names: string | null
  internal_graph: string | null
  created_at: string
  updated_at: string
}

interface PlotEntry {
  id: string
  name: string
  description: string | null
  chapterFrom: number
  chapterTo: number
  storyTimeOrder: number | null
  narrativeLine: NarrativeLine
  viewpointEntityId: string | null
  sameEventGroupId: string | null
  techniques: string[]
  foreshadowing: PlotForeshadowingItem[] | null
  predecessorPlotNames: string[]
  internalGraph: PlotInternalGraph | null
  entityIds: string[]
  chapterNumbers: number[]
  createdAt: string
  updatedAt: string
}

interface PlotInternalGraph {
  nodes: Array<{ id: string; label: string }>
  edges: Array<{ from: string; to: string }>
}

interface PlotOverlapCheck {
  existingPlotName: string
  overlapType: 'full' | 'partial' | 'none'
  suggestion: 'update_existing' | 'adjust_range' | 'none'
}

interface CreatePlotParams {
  name: string
  description?: string
  chapterFrom: number
  chapterTo: number
  storyTimeOrder?: number
  narrativeLine?: NarrativeLine
  viewpointEntityId?: string
  sameEventGroupId?: string
  techniques?: string[]
  foreshadowing?: PlotForeshadowingItem[]
  predecessorPlotNames?: string[]
  internalGraph?: PlotInternalGraph
  entityIds?: string[]
  chapterNumbers?: number[]
}

interface UpdatePlotParams {
  name?: string
  description?: string | null
  chapterFrom?: number
  chapterTo?: number
  storyTimeOrder?: number | null
  narrativeLine?: NarrativeLine
  viewpointEntityId?: string | null
  sameEventGroupId?: string | null
  techniques?: string[]
  foreshadowing?: PlotForeshadowingItem[] | null
  predecessorPlotNames?: string[]
  internalGraph?: PlotInternalGraph | null
  entityIds?: string[]
  chapterNumbers?: number[]
}

interface ListFilters {
  narrativeLine?: NarrativeLine
  chapterFrom?: number
  chapterTo?: number
}

interface BatchCreateResult {
  inserted: number
  foreshadowingTodos: number
}

// ─── Mapper ───

function mapPlot(row: PlotRow): PlotEntry {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    chapterFrom: row.chapter_from,
    chapterTo: row.chapter_to,
    storyTimeOrder: row.story_time_order,
    narrativeLine: (row.narrative_line as NarrativeLine) || 'main',
    viewpointEntityId: row.viewpoint_entity_id,
    sameEventGroupId: row.same_event_group_id,
    techniques: row.techniques ? JSON.parse(row.techniques) : [],
    foreshadowing: row.foreshadowing ? JSON.parse(row.foreshadowing) : null,
    predecessorPlotNames: row.predecessor_plot_names ? JSON.parse(row.predecessor_plot_names) : [],
    internalGraph: row.internal_graph ? JSON.parse(row.internal_graph) : null,
    entityIds: [],
    chapterNumbers: [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function getMaxTodoSortOrder(db: Database): number {
  const row = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as val FROM todos').get() as { val: number }
  return row.val
}

// ─── Service ───

const plotService = {
  list(bookId: string, filters?: ListFilters): PlotEntry[] {
    const db = openBookDb(bookId)
    let sql = 'SELECT * FROM plot WHERE 1=1'
    const params: Record<string, any> = {}

    if (filters?.narrativeLine) {
      sql += ' AND narrative_line = @narrativeLine'
      params.narrativeLine = filters.narrativeLine
    }
    if (filters?.chapterFrom !== undefined) {
      sql += ' AND chapter_to >= @chapterFrom'
      params.chapterFrom = filters.chapterFrom
    }
    if (filters?.chapterTo !== undefined) {
      sql += ' AND chapter_from <= @chapterTo'
      params.chapterTo = filters.chapterTo
    }

    sql += ' ORDER BY story_time_order ASC, chapter_from ASC'

    const rows = db.prepare(sql).all(params) as PlotRow[]
    const plots = rows.map(mapPlot)

    // 批量填充关联数据
    for (const plot of plots) {
      const entityRows = db.prepare(
        'SELECT entity_id FROM plot_entities WHERE plot_id = @plotId'
      ).all({ plotId: plot.id }) as Array<{ entity_id: string }>
      plot.entityIds = entityRows.map(r => r.entity_id)

      const chapterRows = db.prepare(
        'SELECT chapter_number FROM plot_chapters WHERE plot_id = @plotId ORDER BY chapter_number'
      ).all({ plotId: plot.id }) as Array<{ chapter_number: number }>
      plot.chapterNumbers = chapterRows.map(r => r.chapter_number)
    }

    return plots
  },

  getById(bookId: string, id: string): PlotEntry | null {
    const db = openBookDb(bookId)
    const row = db.prepare('SELECT * FROM plot WHERE id = @id').get({ id }) as PlotRow | undefined
    if (!row) return null

    const plot = mapPlot(row)

    const entityRows = db.prepare(
      'SELECT entity_id FROM plot_entities WHERE plot_id = @plotId'
    ).all({ plotId: id }) as Array<{ entity_id: string }>
    plot.entityIds = entityRows.map(r => r.entity_id)

    const chapterRows = db.prepare(
      'SELECT chapter_number FROM plot_chapters WHERE plot_id = @plotId ORDER BY chapter_number'
    ).all({ plotId: id }) as Array<{ chapter_number: number }>
    plot.chapterNumbers = chapterRows.map(r => r.chapter_number)

    return plot
  },

  create(bookId: string, params: CreatePlotParams): PlotEntry {
    const db = openBookDb(bookId)
    const id = uuidv4()
    const now = new Date().toISOString()

    const insertPlot = db.prepare(`
      INSERT INTO plot (id, name, description, chapter_from, chapter_to, story_time_order,
        narrative_line, viewpoint_entity_id, same_event_group_id, techniques,
        foreshadowing, predecessor_plot_names, internal_graph, created_at, updated_at)
      VALUES (@id, @name, @description, @chapterFrom, @chapterTo, @storyTimeOrder,
        @narrativeLine, @viewpointEntityId, @sameEventGroupId, @techniques,
        @foreshadowing, @predecessorPlotNames, @internalGraph, @createdAt, @updatedAt)
    `)

    const insertEntity = db.prepare(
      'INSERT OR IGNORE INTO plot_entities (plot_id, entity_id) VALUES (@plotId, @entityId)'
    )
    const insertChapter = db.prepare(
      'INSERT OR IGNORE INTO plot_chapters (plot_id, chapter_number) VALUES (@plotId, @chapterNumber)'
    )

    const transaction = db.transaction(() => {
      insertPlot.run({
        id,
        name: params.name,
        description: params.description || null,
        chapterFrom: params.chapterFrom,
        chapterTo: params.chapterTo,
        storyTimeOrder: params.storyTimeOrder ?? null,
        narrativeLine: params.narrativeLine || 'main',
        viewpointEntityId: params.viewpointEntityId || null,
        sameEventGroupId: params.sameEventGroupId || null,
        techniques: params.techniques ? JSON.stringify(params.techniques) : null,
        foreshadowing: params.foreshadowing ? JSON.stringify(params.foreshadowing) : null,
        predecessorPlotNames: params.predecessorPlotNames ? JSON.stringify(params.predecessorPlotNames) : null,
        internalGraph: params.internalGraph ? JSON.stringify(params.internalGraph) : null,
        createdAt: now,
        updatedAt: now,
      })

      if (params.entityIds) {
        for (const entityId of params.entityIds) {
          insertEntity.run({ plotId: id, entityId })
        }
      }

      if (params.chapterNumbers) {
        for (const cn of params.chapterNumbers) {
          insertChapter.run({ plotId: id, chapterNumber: cn })
        }
      }
    })

    transaction()
    return this.getById(bookId, id)!
  },

  update(bookId: string, id: string, params: UpdatePlotParams): PlotEntry | null {
    const db = openBookDb(bookId)
    const existing = this.getById(bookId, id)
    if (!existing) return null

    const now = new Date().toISOString()
    const sets: string[] = ['updated_at = @updatedAt']
    const values: Record<string, any> = { id, updatedAt: now }

    if (params.name !== undefined) { sets.push('name = @name'); values.name = params.name }
    if (params.description !== undefined) { sets.push('description = @description'); values.description = params.description }
    if (params.chapterFrom !== undefined) { sets.push('chapter_from = @chapterFrom'); values.chapterFrom = params.chapterFrom }
    if (params.chapterTo !== undefined) { sets.push('chapter_to = @chapterTo'); values.chapterTo = params.chapterTo }
    if (params.storyTimeOrder !== undefined) { sets.push('story_time_order = @storyTimeOrder'); values.storyTimeOrder = params.storyTimeOrder }
    if (params.narrativeLine !== undefined) { sets.push('narrative_line = @narrativeLine'); values.narrativeLine = params.narrativeLine }
    if (params.viewpointEntityId !== undefined) { sets.push('viewpoint_entity_id = @viewpointEntityId'); values.viewpointEntityId = params.viewpointEntityId }
    if (params.sameEventGroupId !== undefined) { sets.push('same_event_group_id = @sameEventGroupId'); values.sameEventGroupId = params.sameEventGroupId }
    if (params.techniques !== undefined) { sets.push('techniques = @techniques'); values.techniques = params.techniques ? JSON.stringify(params.techniques) : null }
    if (params.foreshadowing !== undefined) { sets.push('foreshadowing = @foreshadowing'); values.foreshadowing = params.foreshadowing ? JSON.stringify(params.foreshadowing) : null }
    if (params.predecessorPlotNames !== undefined) { sets.push('predecessor_plot_names = @predecessorPlotNames'); values.predecessorPlotNames = params.predecessorPlotNames ? JSON.stringify(params.predecessorPlotNames) : null }
    if (params.internalGraph !== undefined) { sets.push('internal_graph = @internalGraph'); values.internalGraph = params.internalGraph ? JSON.stringify(params.internalGraph) : null }

    const transaction = db.transaction(() => {
      db.prepare(`UPDATE plot SET ${sets.join(', ')} WHERE id = @id`).run(values)

      if (params.entityIds !== undefined) {
        db.prepare('DELETE FROM plot_entities WHERE plot_id = @plotId').run({ plotId: id })
        const insertEntity = db.prepare('INSERT OR IGNORE INTO plot_entities (plot_id, entity_id) VALUES (@plotId, @entityId)')
        for (const entityId of params.entityIds) {
          insertEntity.run({ plotId: id, entityId })
        }
      }

      if (params.chapterNumbers !== undefined) {
        db.prepare('DELETE FROM plot_chapters WHERE plot_id = @plotId').run({ plotId: id })
        const insertChapter = db.prepare('INSERT OR IGNORE INTO plot_chapters (plot_id, chapter_number) VALUES (@plotId, @chapterNumber)')
        for (const cn of params.chapterNumbers) {
          insertChapter.run({ plotId: id, chapterNumber: cn })
        }
      }
    })

    transaction()
    return this.getById(bookId, id)
  },

  delete(bookId: string, id: string): void {
    const db = openBookDb(bookId)
    // FK CASCADE 自动清理 plot_entities / plot_chapters
    db.prepare('DELETE FROM plot WHERE id = @id').run({ id })
  },

  /** 重叠检测：检查给定章节范围是否与已有情节重叠 */
  checkOverlap(bookId: string, chapterFrom: number, chapterTo: number, excludePlotId?: string): PlotOverlapCheck {
    const db = openBookDb(bookId)
    let sql = `SELECT id, name, chapter_from, chapter_to FROM plot
      WHERE chapter_from <= @chapterTo AND chapter_to >= @chapterFrom`
    const params: Record<string, any> = { chapterFrom, chapterTo }

    if (excludePlotId) {
      sql += ' AND id != @excludePlotId'
      params.excludePlotId = excludePlotId
    }

    const overlapping = db.prepare(sql).all(params) as Array<{
      id: string; name: string; chapter_from: number; chapter_to: number
    }>

    if (overlapping.length === 0) {
      return { existingPlotName: '', overlapType: 'none', suggestion: 'none' }
    }

    for (const p of overlapping) {
      if (p.chapter_from === chapterFrom && p.chapter_to === chapterTo) {
        return {
          existingPlotName: p.name,
          overlapType: 'full',
          suggestion: 'update_existing',
        }
      }
    }

    return {
      existingPlotName: overlapping[0].name,
      overlapType: 'partial',
      suggestion: 'adjust_range',
    }
  },

  /** 批量创建情节 + 自动生成伏笔待办 */
  batchCreate(bookId: string, plots: CreatePlotParams[]): BatchCreateResult {
    const db = openBookDb(bookId)
    let foreshadowingTodos = 0

    const transaction = db.transaction(() => {
      let sortCounter = getMaxTodoSortOrder(db)

      for (const params of plots) {
        const id = uuidv4()
        const now = new Date().toISOString()

        db.prepare(`
          INSERT INTO plot (id, name, description, chapter_from, chapter_to, story_time_order,
            narrative_line, viewpoint_entity_id, same_event_group_id, techniques,
            foreshadowing, predecessor_plot_names, internal_graph, created_at, updated_at)
          VALUES (@id, @name, @description, @chapterFrom, @chapterTo, @storyTimeOrder,
            @narrativeLine, @viewpointEntityId, @sameEventGroupId, @techniques,
            @foreshadowing, @predecessorPlotNames, @internalGraph, @createdAt, @updatedAt)
        `).run({
          id,
          name: params.name,
          description: params.description || null,
          chapterFrom: params.chapterFrom,
          chapterTo: params.chapterTo,
          storyTimeOrder: params.storyTimeOrder ?? null,
          narrativeLine: params.narrativeLine || 'main',
          viewpointEntityId: params.viewpointEntityId || null,
          sameEventGroupId: params.sameEventGroupId || null,
          techniques: params.techniques ? JSON.stringify(params.techniques) : null,
          foreshadowing: params.foreshadowing ? JSON.stringify(params.foreshadowing) : null,
          predecessorPlotNames: params.predecessorPlotNames ? JSON.stringify(params.predecessorPlotNames) : null,
          internalGraph: params.internalGraph ? JSON.stringify(params.internalGraph) : null,
          createdAt: now,
          updatedAt: now,
        })

        // plot_entities 关联
        if (params.entityIds && params.entityIds.length > 0) {
          const insertEntity = db.prepare('INSERT OR IGNORE INTO plot_entities (plot_id, entity_id) VALUES (?, ?)')
          for (const entityId of params.entityIds) {
            insertEntity.run(id, entityId)
          }
        }

        // plot_chapters 精确映射
        if (params.chapterNumbers && params.chapterNumbers.length > 0) {
          const insertChapter = db.prepare('INSERT OR IGNORE INTO plot_chapters (plot_id, chapter_number) VALUES (?, ?)')
          for (const cn of params.chapterNumbers) {
            insertChapter.run(id, cn)
          }
        }

        // 伏笔→待办自动生成
        if (params.foreshadowing && params.foreshadowing.length > 0) {
          const insertTodo = db.prepare(`
            INSERT INTO todos (id, content, is_done, source_type, source_id, sort_order, created_at, updated_at)
            VALUES (?, ?, 0, 'foreshadowing', ?, ?, datetime('now'), datetime('now'))
          `)
          for (const fs of params.foreshadowing) {
            sortCounter += 1
            insertTodo.run(uuidv4(), `伏笔：${fs.title}`, id, sortCounter)
            foreshadowingTodos += 1
          }
        }
      }
    })

    transaction()
    return { inserted: plots.length, foreshadowingTodos }
  },
}

export { plotService }
export type {
  PlotEntry,
  PlotForeshadowingItem,
  PlotInternalGraph,
  PlotOverlapCheck,
  CreatePlotParams,
  UpdatePlotParams,
  ListFilters,
  BatchCreateResult,
  NarrativeLine,
}
