import { z } from 'zod'
import { changeFields, envelope, field, kind, recordId, uniqueIds, withIds } from '@automataframework/core'

const id = z.string().min(1)
const ownId = field(id, { label: 'Id' })
const cell = z.tuple([z.int().nonnegative(), z.int().nonnegative()])
const gridSchema = z.strictObject({
  cellSize: field(z.number().positive(), { label: 'Cell size', unit: 'pixel' }),
  diagonals: field(z.boolean(), { label: 'Diagonal steps' }),
  rows: field(z.array(z.string().regex(/^[.#]+$/, 'Use . for open cells and # for walls')).min(1), { label: 'Rows' }),
})
const edgeSchema = z.strictObject({
  id: recordId,
  from: field(id, { label: 'From' }),
  to: field(id, { label: 'To' }),
  cost: field(
    z
      .int()
      .min(1)
      .meta({ examples: [1] }),
    { label: 'Cost', unitless: 'Costs are compared with each other' },
  ),
  blocker: field(id.optional(), { label: 'Blocker' }),
  oneWay: field(z.literal(true).optional(), { label: 'One way' }),
})
const graphSchema = z.strictObject({
  places: z
    .array(
      z.strictObject({
        id: ownId,
        position2D: field(z.strictObject({ x: z.number(), y: z.number() }), {
          label: 'Position',
          unit: 'pixel',
          control: 'vector2D',
        }),
      }),
    )
    .min(1)
    .max(4096),
  edges: z.array(edgeSchema).superRefine(uniqueIds),
})

/** Validates path networks and blockers. */
export const pathsSchema = z
  .strictObject({
    ...envelope('paths', 2, id),
    grid: gridSchema.optional(),
    graph: graphSchema.optional(),
    places: z.array(z.strictObject({ id: ownId, cell: field(cell, { label: 'Cell', unit: 'tile' }) })).optional(),
    blockers: z
      .array(
        z.strictObject({
          id: ownId,
          closed: field(z.boolean(), { label: 'Closed' }),
          cells: field(z.array(cell).optional(), { label: 'Cells', unit: 'tile' }),
        }),
      )
      .optional(),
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
  .meta({
    examples: [{ kind: 'paths', format: 2, id: 'trail', grid: { cellSize: 16, diagonals: false, rows: ['.'] } }],
  })

/** Registers path networks as content. */
export const pathsKind = kind({
  name: 'paths',
  format: 2,
  path: 'content/{id}.json',
  schema: pathsSchema,
  upgrades: { 1: changeFields({ graph: changeFields({ edges: withIds('edge') }) }) },
})
/** A paths file as code may write it, with or without the ids of its edges. */
export type PathsFile = z.input<typeof pathsSchema>
