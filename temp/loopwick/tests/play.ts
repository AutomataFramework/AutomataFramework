// Plays the real game with no browser: its own content files, its own rules, and a player made of code.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Game,
  type Inputs,
  type Simulation,
  type Vector2D,
  createSimulationHost,
  distance2D,
  engineFor,
  gameFromPlan,
  loadGame,
  normalize2D,
  position2D,
} from '@automataframework/core'
import { game as definition } from '../src/game.ts'
import { ember, glade, night, shade } from '../src/things.ts'

const read = (path: string) => readFileSync(join(import.meta.dirname, '../public', path))

export async function openNight(): Promise<{ game: Game<unknown>; host: ReturnType<typeof createSimulationHost> }> {
  const { plan } = await engineFor(definition).build({
    content: null,
    read: async (path) => new Uint8Array(read(path)),
  })
  const host = createSimulationHost()
  host.plan = plan
  const loaded = await loadGame(async (path) => read(path).toString(), host, { kinds: Object.fromEntries(plan.kinds) })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  return { game: gameFromPlan(definition, plan) as Game<unknown>, host }
}

export const steer = (x: number, y: number, down: string[] = []): Inputs => [{ down, sticks: { move: [x, y] } }]

/** Where a careful player would steer: round the nearest group, never round the wick. */
export function careful(simulation: Simulation): Inputs {
  const flyer = [...simulation.query(ember, position2D)][0]
  if (!flyer) return steer(0, 0)
  const at = flyer.get(position2D)!
  const { heading } = flyer.get(ember)!
  const shades = [...simulation.query(shade, position2D)]
    .map((entity) => entity.get(position2D)!)
    .filter((one) => distance2D(one, glade.middle) < glade.radius - 8)
  if (!shades.length) return steer(at.y > glade.middle.y ? 1 : -1, 0)
  const worth = (one: Vector2D) => {
    const friends = shades.filter((other) => distance2D(one, other) < 34).length
    return distance2D(one, glade.middle) * 0.9 + distance2D(one, at) * 0.5 - friends * 26
  }
  const target = shades.toSorted((first, second) => worth(first) - worth(second))[0]!
  const group = shades.filter((other) => distance2D(target, other) < 34)
  const middle = {
    x: group.reduce((sum, { x }) => sum + x, 0) / group.length,
    y: group.reduce((sum, { y }) => sum + y, 0) / group.length,
  }
  const reach = Math.max(24, ...group.map((one) => distance2D(one, middle) + 16))
  // Keep the circle clear of the wick.
  const room = distance2D(middle, glade.middle)
  const size = Math.min(reach, Math.max(22, room - 6))
  const out = normalize2D({ x: at.x - middle.x, y: at.y - middle.y })
  const side = Math.cos(heading) * -out.y + Math.sin(heading) * out.x < 0 ? -1 : 1
  const pull = Math.max(-1.6, Math.min(1.6, (distance2D(at, middle) - size) / 14))
  const way = normalize2D({ x: -out.y * side - out.x * pull, y: out.x * side - out.y * pull })
  return steer(way.x, way.y)
}

export const nightOf = (simulation: Simulation) => ({ ...simulation.shared(night).get() })
