// Looks for a way through every level with the real game, and prints the moves for `tests/routes.ts`.
// Run it after a change to a map or to how the keeper moves: `pnpm solve`.
import { type Serialized, position2D, restoreState, serialize, simulationOf } from '@automataframework/core'
import { type Level, levels, tile } from '../src/levels.ts'
import { isRock, letterAt, widthOf } from '../src/map.ts'
import { type Play, type Voyage, gate, keeper, keeperOf } from '../src/things.ts'
import { type Table, setOut } from './play.ts'
import { follow, moves, pause, routes, runsOf } from './routes.ts'

type Goal = { cell: readonly [number, number]; done(simulation: Play): boolean }
type Node = { saved: Serialized<Voyage>; path: string; left: number }

/** Steps from every cell to the goal through open cells. Falling and climbing cost the same: this is only a compass. */
function compass(level: Level, cell: Goal['cell']) {
  const wide = widthOf(level)
  const steps = new Map<number, number>()
  const queue = [cell]
  steps.set(cell[1] * wide + cell[0], 0)
  for (const [x, y] of queue)
    for (const [across, down] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const next = [x + across, y + down] as const
      const key = next[1] * wide + next[0]
      if (next[0] < 0 || next[1] < 0 || next[0] >= wide || next[1] >= level.rows.length) continue
      if (steps.has(key) || isRock(letterAt(level, ...next))) continue
      steps.set(key, steps.get(y * wide + x)! + 1)
      queue.push(next)
    }
  return (simulation: Play) => {
    const at = keeperOf(simulation)!.get(position2D)!
    const line = Math.max(0, Math.min(level.rows.length - 1, Math.floor(at.y / tile)))
    return steps.get(line * wide + Math.floor(at.x / tile)) ?? 200
  }
}

/** Two states with the same key are as good as one. A bigger `grain` looks at fewer of them. */
function keyOf(simulation: Play, grain: number) {
  const entity = keeperOf(simulation)!
  const { x, y } = entity.get(position2D)!
  const { velocity, grounded } = entity.get(keeper)!
  const { sea } = simulation.game
  const parts = [Math.round(x / grain), Math.round(y / grain), Math.sign(Math.round(velocity.y / 120)), grounded]
  const open = [...simulation.query(gate)].filter((each) => each.get(gate)!.open).length
  return [...parts, sea.high, Math.round(sea.y / (grain * 2.4)), open].join()
}

const save = (table: Table) => structuredClone(serialize(table.state)) as Serialized<Voyage>
export function load(table: Table, saved: Serialized<Voyage>) {
  const back = restoreState(structuredClone(saved), table.host)
  if (!back.ok) throw Error(back.missing)
  table.state = back.state
  table.simulation = simulationOf(table.host) as Play
}

/** Best first: tries every move from the state nearest the goal. Leaves the table where the found path ends. */
export function solve(
  table: Table,
  goal: Goal,
  options: { without?: string; most?: number; weight?: number; grain?: number } = {},
) {
  const level = levels.find(({ id }) => id === table.simulation.game.levels.now)!
  const names = Object.keys(moves).filter((name) => moves[name]!.button !== options.without)
  const { most = 4000, weight = 0.35, grain = 10 } = options
  const far = compass(level, goal.cell)
  const open: Node[] = [{ saved: save(table), path: '', left: far(table.simulation) }]
  const seen = new Set([keyOf(table.simulation, grain)])
  for (let tried = 0; open.length && tried < most; tried += 1) {
    const cost = ({ left, path }: Node) => left + path.length * weight
    const best = open.reduce((first, node, index) => (cost(node) < cost(open[first]!) ? index : first), 0)
    const [node] = open.splice(best, 1)
    for (const name of names) {
      load(table, node!.saved)
      const { now } = table.simulation.game.life.health
      for (const [ticks, inputs] of runsOf(name)) table.run(ticks, inputs)
      if (table.simulation.game.life.health.now < now) continue
      const path = node!.path + name
      if (goal.done(table.simulation)) return path
      const key = keyOf(table.simulation, grain)
      if (seen.has(key)) continue
      seen.add(key)
      open.push({ saved: save(table), path, left: far(table.simulation) })
    }
  }
  return undefined
}

/** The first cell with a letter. */
export function cellOf(level: Level, letter: string): Goal['cell'] {
  const row = level.rows.findIndex((line) => line.includes(letter))
  return [level.rows[row]!.indexOf(letter), row]
}

export const leaving = (level: Level): Goal => ({
  cell: cellOf(level, 'E'),
  done: ({ game }) => !!game.levels.change || !!game.homeAt,
})

if (import.meta.main) {
  const table = await setOut()
  table.run(...pause)
  for (const level of levels) {
    const { id } = level
    const start = save(table)
    let path = routes[id]
    if (!path || !follow(table, path)) {
      path = undefined
      for (const grain of [22, 10, 16]) {
        load(table, start)
        path ??= solve(table, leaving(level), { grain })
        if (path) break
      }
      if (path) table.run(...pause)
    }
    console.log(`  ${id}: ${path ? `'${path}'` : 'undefined, // no way through'},`)
    if (!path) break
  }
}
