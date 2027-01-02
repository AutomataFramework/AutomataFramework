// Finds the way over the tiles, and the order of things to do. The headless test and the browser player both use it.
import { type Keepsake, type PlaceId, apart, tileAt, toward, wrap } from '../src/place.ts'
import { places } from '../src/places/index.ts'
import type { Night } from '../src/rules/state.ts'
import { canStand } from '../src/rules/walk.ts'

type Point = { x: number; z: number }
export type Leg = { to?: Point; act?: 'act' | 'pinch'; wear?: Night['worn']; place?: PlaceId; has?: Keepsake }

const door = (from: PlaceId, to: PlaceId): Point => {
  const spot = places.find(({ id }) => id === from)!.spots.find((one) => one.does === 'door' && one.to === to)!
  return { x: spot.x, z: spot.z + 0.55 }
}
const find = (from: PlaceId, has: Keepsake): Leg => {
  const spot = places.find(({ id }) => id === from)!.spots.find((one) => one.does === 'find')!
  return { to: { x: spot.x, z: spot.z + 0.3 }, act: 'act', has }
}
const enter = (from: PlaceId, to: PlaceId): Leg => ({ to: door(from, to), act: 'act', place: to })
export const story: readonly Leg[] = [
  { to: { x: 18.5, z: 19.6 }, act: 'act', place: 'landing' },
  enter('landing', 'marsh'),
  find('marsh', 'lamp'),
  enter('marsh', 'landing'),
  enter('landing', 'under'),
  find('under', 'thimble'),
  { wear: 'lamp' },
  enter('under', 'landing'),
  enter('landing', 'washing'),
  find('washing', 'sheet'),
  enter('washing', 'landing'),
  enter('landing', 'orchard'),
  find('orchard', 'stilts'),
  { wear: 'sheet' },
  enter('orchard', 'landing'),
  enter('landing', 'marsh'),
  { wear: 'stilts', to: { x: 20, z: 20.4 } },
  { wear: 'thimble', ...enter('marsh', 'doll') },
  find('doll', 'bell'),
  { act: 'pinch', place: 'room' },
  { to: { x: 18.5, z: 19.6 }, act: 'act', place: 'landing' },
  { to: { x: 20, z: 21.3 }, act: 'act', place: 'room' },
  { to: { x: 19.2, z: 17.9 }, act: 'act' },
]

const cell = 0.5
const plans = new Map<string, Map<number, number>>()
/** Every cell's number of steps to the goal, spreading out from it. */
function plan(game: Night, goal: Point) {
  const place = places[game.place]!
  const across = place.wide / cell
  const deep = game.worn === 'stilts'
  const key = [game.place, goal.x, goal.z, deep].join()
  const old = plans.get(key)
  if (old) return old
  const middle = (at: number): Point => ({ x: ((at % across) + 0.5) * cell, z: (Math.floor(at / across) + 0.5) * cell })
  const free = (at: number) => {
    const { x, z } = middle(at)
    return canStand(place, x, z, tileAt(place, x, z).high, deep, 0.27)
  }
  const at = (x: number, z: number) =>
    Math.floor(wrap(z, place.wide) / cell) * across + Math.floor(wrap(x, place.wide) / cell)
  const steps = new Map([[at(goal.x, goal.z), 0]])
  let edge = [at(goal.x, goal.z)]
  while (edge.length) {
    const next: number[] = []
    for (const from of edge) {
      const { x, z } = middle(from)
      for (const [dx, dz] of [
        [cell, 0],
        [-cell, 0],
        [0, cell],
        [0, -cell],
      ] as const) {
        const to = at(x + dx, z + dz)
        if (steps.has(to) || !free(to)) continue
        // Going the other way, from there to here, has to be a step legs can manage.
        const [high, low] = [tileAt(place, x, z).high, tileAt(place, x + dx, z + dz).high]
        if (Math.abs(high - low) > 0.6) continue
        steps.set(to, steps.get(from)! + 1)
        next.push(to)
      }
    }
    edge = next
  }
  plans.set(key, steps)
  return steps
}
/** Which way to push the stick, or nothing when there. */
export function route(game: Night, goal: Point): [number, number] | undefined {
  const place = places[game.place]!
  if (apart(game, goal, place.wide) < 0.22) return undefined
  const steps = plan(game, goal)
  const across = place.wide / cell
  const at = (x: number, z: number) =>
    Math.floor(wrap(z, place.wide) / cell) * across + Math.floor(wrap(x, place.wide) / cell)
  let best = { x: goal.x, z: goal.z, count: steps.get(at(game.x, game.z)) ?? Infinity }
  if (best.count > 1)
    for (let dz = -1; dz <= 1; dz += 1)
      for (let dx = -1; dx <= 1; dx += 1) {
        const [x, z] = [(Math.floor(game.x / cell) + dx + 0.5) * cell, (Math.floor(game.z / cell) + dz + 0.5) * cell]
        // Round a corner a step across would catch on it.
        if (dx && dz && (!steps.has(at(x, game.z)) || !steps.has(at(game.x, z)))) continue
        const count = (steps.get(at(x, z)) ?? Infinity) + (dx && dz ? 0.4 : 0)
        if (count < best.count) best = { x, z, count }
      }
  if (best.count === Infinity)
    throw Error(`no way in ${place.id} from ${game.x.toFixed(1)},${game.z.toFixed(1)} to ${goal.x},${goal.z}`)
  const [x, z] = [toward(game.x, best.x, place.wide), toward(game.z, best.z, place.wide)]
  const long = Math.max(0.2, Math.sqrt(x * x + z * z))
  return [x / long, z / long]
}
