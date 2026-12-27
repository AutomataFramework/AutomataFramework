import { doorChanged, type Vector2D, type RuleEvent, type RuleManager } from '@automataframework/core'
import type { PathsFile } from './schema.ts'
import { actions } from './actions.ts'
import { type Graph, prepareGraph } from './graph.ts'
import { centreOf2D, gridEstimate, gridNeighbours } from './grid.ts'
import { findRoute, type Route } from './search.ts'

/** Tracks closed routes and the version of their state. */
export type Blockers = { version: number; closed: Record<string, boolean> }

/**
 * Initialises blockers from path content.
 * @param file - Paths with initial blocker states.
 */
export function createBlockers(file: PathsFile): Blockers {
  return { version: 0, closed: Object.fromEntries((file.blockers ?? []).map(({ id, closed }) => [id, closed])) }
}

/**
 * Opens or closes a named blocker.
 * @param blockers - Blocker state to update.
 * @param id - Blocker name.
 * @param closed - Whether to prevent passage.
 */
export function setBlocker(blockers: Blockers, id: string, closed: boolean): void {
  if (!Object.hasOwn(blockers.closed, id)) throw new Error(`There is no blocker named "${id}".`)
  if (blockers.closed[id] === closed) return
  blockers.closed[id] = closed
  blockers.version++
}

/**
 * Registers path actions and responds to door changes.
 * @param manager - Rule manager receiving the actions.
 * @param read - Retrieves blockers for a rule event.
 */
export function registerPathActions<Subject>(
  manager: RuleManager<Subject>,
  read: (event: RuleEvent<Subject>) => Blockers,
): void {
  manager.registerTrigger(doorChanged)
  manager.onTrigger(doorChanged.name, (event) => {
    const blockers = read(event)
    const id = String(event.params?.id)
    if (Object.hasOwn(blockers.closed, id)) setBlocker(blockers, id, !event.params?.open)
  })
  manager.registerAction(
    'paths.block',
    (event, params) => setBlocker(read(event), params['id'] as string, params['closed'] as boolean),
    actions['paths.block'],
  )
}

/** Exposes route queries and positions for a path network. */
export type PathMap = {
  places: ReadonlyMap<string, number>
  positions2D: readonly Vector2D[]
  route(blockers: Blockers, from: number, goal: number): Route | null
}

/**
 * Builds a routing map from grid or graph data.
 * @param file - Path definitions.
 */
export function createPathMap(file: PathsFile): PathMap {
  if (file.graph) {
    const { places, edges } = file.graph
    const numbers = new Map(places.map(({ id }, index) => [id, index]))
    const neighbours = prepareGraph({
      places,
      edges: edges.map(({ from, to, cost, blocker, oneWay }) => {
        const edge: Graph['edges'][number] = { from: numbers.get(from)!, to: numbers.get(to)!, cost }
        if (blocker) edge.blocker = blocker
        if (oneWay) edge.oneWay = true
        return edge
      }),
    })
    return {
      places: numbers,
      positions2D: places.map(({ position2D }) => position2D),
      route: ({ closed }, from, goal) =>
        findRoute(
          from,
          goal,
          neighbours((id) => closed[id] === true),
        ),
    }
  }
  const { rows, cellSize, diagonals } = file.grid!
  const columns = rows[0]!.length
  const open = rows
    .join('')
    .split('')
    .map((cell) => cell === '.')
  const grid = { columns, rows: rows.length, cellSize, diagonals, open }
  const numberOf = ([column, row]: [number, number]) => row * columns + column
  const gates: string[][] = []
  for (const { id, cells } of file.blockers ?? [])
    for (const cell of cells ?? []) (gates[numberOf(cell)] ??= []).push(id)
  return {
    places: new Map(file.places?.map(({ id, cell }) => [id, numberOf(cell)])),
    positions2D: open.map((_, place) => centreOf2D(grid, place)),
    route({ closed }, from, goal) {
      // A gate that closes under a walker may still be left.
      const blocked = (place: number) => place !== from && !!gates[place]?.some((id) => closed[id])
      return findRoute(from, goal, gridNeighbours(grid, blocked), { estimate: gridEstimate(grid, goal) })
    },
  }
}
