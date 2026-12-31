// Flies the real rules with no screen: a bird steered by code.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Game,
  type Inputs,
  type State,
  type Vector3D,
  angleOf,
  clamp,
  createSimulationHost,
  engineFor,
  gameFromPlan,
  loadGame,
  newState,
  simulationOf,
  step,
} from '@automataframework/core'
import { locate, place3D, rockNear } from '../src/canyon.ts'
import { rillwing } from '../src/game.ts'
import { type Flight, type Play, turnTo } from '../src/rules/flight.ts'

const read = (path: string) => readFileSync(join(import.meta.dirname, '../public', path)).toString()
export type Sky = { state: State<Flight>; game: () => Flight; fly(ticks: number, steer: (play: Play) => Inputs): void }
export const press = (x: number, y = 0, down: string[] = []): Inputs => [{ down, sticks: { fly: [x, y] } }]

export async function takeOff(from?: number): Promise<Sky> {
  const definition = rillwing(undefined, from)
  const { plan } = await engineFor(definition).build({
    content: null,
    read: async (path) => new TextEncoder().encode(read(path)),
  })
  const host = createSimulationHost()
  host.plan = plan
  const loaded = await loadGame(async (path) => read(path), host, { kinds: Object.fromEntries(plan.kinds) })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems, null, 1))
  const game = gameFromPlan(definition, plan) as Game<Flight>
  const play = () => simulationOf(host) as Play
  const sky: Sky = {
    state: newState(game, { players: 1, seed: 4 }, host),
    game: () => play().game,
    fly(ticks, steer) {
      for (let tick = 0; tick < ticks && !sky.state.outcome; tick++) sky.state = step(game, sky.state, steer(play()))
    },
  }
  return sky
}

/** Points the bird at a place. */
function towards({ game }: Play, goal: Vector3D): [number, number] {
  const { place3D: at } = game
  const [x, y, z] = [goal.x - at.x, goal.y - at.y, goal.z - at.z]
  const turn = turnTo(game.yaw, angleOf(x, -z))
  const rise = angleOf(y, Math.sqrt(x * x + z * z))
  return [clamp(turn * 3, -1, 1), clamp(-rise / 0.7, -1, 1)]
}
/** Follows the strings of down and keeps clear of rock in between. */
export function gatherer(burst = true) {
  return (play: Play): Inputs => {
    const { game } = play
    const next = game.down.find(({ at3D, taken }) => !taken && locate(at3D, game.s + 20).s > game.s + 5)
    const nextAt = next ? locate(next.at3D, game.s + 40) : undefined
    const ahead = game.s + 26
    let goal = next && nextAt && nextAt.s < game.s + 60 ? next.at3D : place3D(ahead, 0, 12)
    const point = locate(goal, game.s + 20)
    // Look at a few ways through and take the clearest one that still leads to the goal.
    const look = [0, 0.35, 0.7].map((share) => {
      const s = game.s + (Math.min(point.s, game.s + 34) - game.s) * share + 6
      return { s, d: game.d + (point.d - game.d) * share, y: game.place3D.y + (goal.y - game.place3D.y) * share }
    })
    for (const { s, d, y } of look) {
      const near = rockNear(place3D(s, d, y), s, d)
      if (near.gap < 2.2)
        goal = { x: goal.x + near.out3D.x * 7, y: goal.y + near.out3D.y * 7, z: goal.z + near.out3D.z * 7 }
    }
    const [x, y] = towards(play, goal)
    return press(x, y, burst && game.wind > 0.5 && play.state.tick % 40 === 0 ? ['roll'] : [])
  }
}
