import { z } from 'zod'

const id = z.string().min(1)
const cell = z.tuple([z.int().nonnegative(), z.int().nonnegative()])
const gridSchema = z.strictObject({
  cellSize: z.number().positive(),
  diagonals: z.boolean(),
  rows: z.array(z.string().regex(/^[.#]+$/, 'Use . for open cells and # for walls')).min(1),
})
const edgeSchema = z.strictObject({
  from: id,
  to: id,
  cost: z
    .int()
    .min(1)
    .meta({ examples: [1] }),
  blocker: id.optional(),
  oneWay: z.literal(true).optional(),
})
const graphSchema = z.strictObject({
  places: z
    .array(z.strictObject({ id, position2D: z.strictObject({ x: z.number(), y: z.number() }) }))
    .min(1)
    .max(4096),
  edges: z.array(edgeSchema),
})

export const pathsSchema = z
  .strictObject({
    format: z.literal(1),
    kind: z.literal('paths'),
    id,
    grid: gridSchema.optional(),
    graph: graphSchema.optional(),
    places: z.array(z.strictObject({ id, cell })).optional(),
    blockers: z.array(z.strictObject({ id, closed: z.boolean(), cells: z.array(cell).optional() })).optional(),
  })
  .superRefine(({ grid, graph, places, blockers = [] }, check) => {
    type Path = (string | number)[]
    const issue = (path: Path, message: string, fix: string): void =>
      check.addIssue({ code: 'custom', path, message, params: { fix } })
    function names(entries: { id: string }[], path: Path) {
      const seen = new Set<string>()
      for (const [index, entry] of entries.entries()) {
        if (seen.has(entry.id)) issue([...path, index, 'id'], `repeats "${entry.id}"`, 'Give each entry its own id.')
        seen.add(entry.id)
      }
      return seen
    }
    if (!!grid === !!graph) return issue(graph ? ['graph'] : [], 'needs exactly one map', 'Use either grid or graph.')
    const gates = names(blockers, ['blockers'])
    if (grid) {
      const { rows } = grid
      const columns = rows[0]?.length ?? 0
      if (columns * rows.length > 4096) issue(['grid', 'rows'], 'has too many cells', 'Use at most 4096 cells.')
      for (const [index, row] of rows.entries())
        if (row.length !== columns)
          issue(['grid', 'rows', index], 'has a different length', `Use ${columns} cells in every row.`)
      names(places ?? [], ['places'])
      for (const [index, place] of (places ?? []).entries()) {
        const [column, row] = place.cell
        if (rows[row]?.[column] !== '.')
          issue(['places', index, 'cell'], 'is not open', 'Choose a cell marked with a dot.')
      }
      for (const [index, blocker] of blockers.entries()) {
        if (!blocker.cells?.length) issue(['blockers', index], 'has no cells', 'List the cells this blocker closes.')
        for (const [part, [column, row]] of (blocker.cells ?? []).entries())
          if (!rows[row]?.[column])
            issue(['blockers', index, 'cells', part], 'is outside the grid', 'Choose a cell inside the grid.')
      }
    }
    if (graph) {
      if (places) issue(['places'], 'belongs inside the graph', 'List places only in graph.places.')
      for (const [index, blocker] of blockers.entries())
        if (blocker.cells)
          issue(['blockers', index, 'cells'], 'cannot close graph edges', 'Name the blocker on each edge instead.')
      const ends = names(graph.places, ['graph', 'places'])
      for (const [index, edge] of graph.edges.entries()) {
        for (const end of ['from', 'to'] as const)
          if (!ends.has(edge[end]))
            issue(
              ['graph', 'edges', index, end],
              `names an unknown place "${edge[end]}"`,
              'Use a place id from graph.places.',
            )
        if (edge.blocker && !gates.has(edge.blocker))
          issue(
            ['graph', 'edges', index, 'blocker'],
            `names an unknown blocker "${edge.blocker}"`,
            'Use an id from blockers.',
          )
      }
    }
  })

export type PathsFile = z.infer<typeof pathsSchema>
