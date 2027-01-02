// Plays the real game with no browser: its own bake, its own physics, and a player made of code.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Game,
  type Inputs,
  type State,
  type Vector3D,
  createSimulationHost,
  engineFor,
  gameFromPlan,
  loadGame,
  newState,
  simulationOf,
  step,
} from '@automataframework/core'
import { giveFigures, loadFigures, moveDirection } from '@automataframework/3d/scene'
import { loadPhysics3D } from '@automataframework/physics'
import { findPath, readNavigation } from '@automataframework/worlds'
import { bakeCoarse } from '../bake.ts'
import { makeAssets } from '../make-assets.ts'
import { hushyard } from '../src/game.ts'
import { footfall } from '../src/player.ts'
import { type Play, type Yard, flatDistance, gate3D } from '../src/things.ts'

makeAssets()
const built = bakeCoarse()
const read = (path: string) => readFileSync(join(import.meta.dirname, '../public', path))
const readBuilt = async (file: string): Promise<unknown> =>
  JSON.parse(readFileSync(join(built, 'yard', file)).toString())

export type Table = {
  simulation: Play
  state: State<Yard>
  run(ticks: number, inputs: Inputs | ((simulation: Play) => Inputs)): void
}
export const press = (x: number, y = 0, down: string[] = []): Inputs => [{ down, sticks: { move: [x, y] } }]

const worlds: ReturnType<typeof createSimulationHost>[] = []
export function goHome() {
  for (const host of worlds.splice(0)) simulationOf(host)?.destroy()
}

export async function enter(): Promise<Table> {
  const definition = await hushyard(await loadPhysics3D(), readBuilt)
  const { plan } = await engineFor(definition).build({
    content: null,
    read: async (path) => new Uint8Array(read(path)),
  })
  const host = createSimulationHost()
  worlds.push(host)
  host.plan = plan
  const loaded = await loadGame(async (path) => read(path).toString(), host, {
    kinds: Object.fromEntries(plan.kinds),
  })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems, null, 1))
  const figures = await loadFigures(loaded.value.manifest, async (path) => new Uint8Array(read(path)))
  if (!figures.ok) throw Error(JSON.stringify(figures.problems))
  giveFigures(figures.value, host)
  const game = gameFromPlan(definition, plan) as Game<Yard>
  const table: Table = {
    state: newState(game, { players: 1, seed: 4 }, host),
    simulation: simulationOf(host) as Play,
    run(ticks, inputs) {
      for (let tick = 0; tick < ticks && !table.state.outcome; tick += 1)
        table.state = step(game, table.state, typeof inputs === 'function' ? inputs(table.simulation) : inputs)
    },
  }
  return table
}

/** Points the stick at a place, whichever way the camera looks. */
export function towards({ game }: Play, place: Vector3D, share = 1): [number, number] {
  const { feet3D, camera } = game
  const x = place.x - feet3D.x
  const z = place.z - feet3D.z
  const far = Math.sqrt(x * x + z * z) || 1
  const right = moveDirection({ x: 1, y: 0 }, camera.yaw)
  const down = moveDirection({ x: 0, y: 1 }, camera.yaw)
  return [((x * right.x + z * right.z) / far) * share, ((x * down.x + z * down.z) / far) * share]
}

export const routes = readNavigation(await readBuilt('navigation-mesh.json'), [])
/** The next corner on the way to a place. */
function corner({ game }: Play, goal: Vector3D): Vector3D {
  const { steps } = findPath(routes, game.feet3D, goal)
  return steps.find(({ to3D }) => flatDistance(to3D, game.feet3D) > 0.12)?.to3D ?? goal
}

/** The way between two places as points a metre apart, or nothing where no floor joins them. */
function way(from: Vector3D, to: Vector3D): Vector3D[] {
  const points = [from]
  for (const { to3D } of findPath(routes, from, to).steps) {
    const last = points.at(-1)!
    const far = flatDistance(last, to3D)
    for (let metre = 1; metre < far; metre += 1) points.push(along(last, to3D, metre))
    points.push(to3D)
  }
  return points
}
const lengthOf = (points: readonly Vector3D[]) =>
  points.reduce((sum, point, index) => sum + (index ? flatDistance(points[index - 1]!, point) : 0), 0)

/** Walks to each light and out of the gate, and never looks at the statues. */
export function walker(share: number) {
  return (simulation: Play): Inputs => {
    const { game } = simulation
    const goal = game.songs.find(({ taken }) => !taken)?.position3D ?? {
      ...gate3D,
      x: gate3D.x + 2,
    }
    return press(...towards(simulation, corner(simulation, goal), share))
  }
}

/** Keeps out of the statues' way: weighs each way to a light against how near it passes them, and walks only as fast as they cannot hear. */
export function thief() {
  let next: Vector3D | undefined
  let share = 1
  return (simulation: Play): Inputs => {
    const { game } = simulation
    const { feet3D } = game
    const awake = game.listeners.filter(({ mood }) => mood !== 'stone')
    if (simulation.state.tick % 15 === 0 || !next) {
      const near = Math.min(...awake.map((one) => flatDistance(one.feet3D, feet3D)))
      const hunted = awake.some((one) => one.mood === 'chase' && flatDistance(one.feet3D, feet3D) < 4)
      share = hunted
        ? 1
        : ([1, 0.8, 0.6].find((pace) => footfall(pace * 4.3, game.player.ground, game.carried) * 1.2 < near) ?? 0.42)
      const danger = (spot: Vector3D, weight: number) =>
        awake.reduce((sum, { feet3D: place, velocity3D }) => {
          const ahead = {
            ...place,
            x: place.x + velocity3D.x,
            z: place.z + velocity3D.z,
          }
          const gap = Math.min(flatDistance(spot, ahead), flatDistance(spot, place))
          return sum + weight / Math.max(0.2, gap - 0.8) ** 2
        }, 0)
      const left = game.songs.filter(({ taken }) => !taken).map(({ position3D }) => position3D)
      const goals = left.length ? left : [{ ...gate3D, x: gate3D.x + 2 }]
      const cost = (points: readonly Vector3D[]) =>
        lengthOf(points) + points.slice(1, 7).reduce((sum, point) => sum + danger(point, 45), 0)
      const ways = goals.map((goal) => way(feet3D, goal)).map((points) => ({ points, cost: cost(points) }))
      const best = ways.toSorted((one, two) => one.cost - two.cost)[0]!
      const goal = best.points.at(-1)!
      const spots = Array.from({ length: 10 }, (_, index) => ({
        x: feet3D.x + Math.cos((index * Math.PI) / 5) * 1.2,
        y: feet3D.y,
        z: feet3D.z + Math.sin((index * Math.PI) / 5) * 1.2,
      })).filter((spot) => near < 6 && lengthOf(way(feet3D, spot)) < 1.6 && way(feet3D, spot).length > 1)
      const choices = [
        { spot: corner(simulation, goal), cost: best.cost },
        ...[feet3D, ...spots].map((spot) => ({
          spot,
          cost: cost(way(spot, goal)) + danger(spot, 40) + 1.2,
        })),
      ]
      next = choices.toSorted((one, two) => one.cost - two.cost)[0]!.spot
    }
    return press(...towards(simulation, next, flatDistance(next, feet3D) < 0.1 ? 0 : share))
  }
}

function along(from: Vector3D, to: Vector3D, metres: number): Vector3D {
  const share = metres / flatDistance(from, to)
  return {
    x: from.x + (to.x - from.x) * share,
    y: from.y,
    z: from.z + (to.z - from.z) * share,
  }
}
