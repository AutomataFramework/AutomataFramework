// Plays the real game with no browser: its own bake, its own physics, and a player made of code.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Game,
  type Inputs,
  type State,
  createSimulationHost,
  engineFor,
  gameFromPlan,
  loadGame,
  newState,
  simulationOf,
  step,
} from '@automataframework/core'
import { moveDirection } from '@automataframework/3d/scene'
import { loadPhysics3D } from '@automataframework/physics'
import { bakeCoarse } from '../bake.ts'
import { makeAssets } from '../make-assets.ts'
import { noonhouse } from '../src/game.ts'
import type { House, Play } from '../src/rules/state.ts'

makeAssets()
const built = bakeCoarse()
const read = (path: string) => readFileSync(join(import.meta.dirname, '../public', path))
const readBuilt = async (file: string): Promise<unknown> =>
  JSON.parse(readFileSync(join(built, 'house', file)).toString())

const worlds: ReturnType<typeof createSimulationHost>[] = []
export function goHome() {
  for (const host of worlds.splice(0)) simulationOf(host)?.destroy()
}

type Goal = {
  x?: number
  z?: number
  yaw?: number
  pitch?: number
  near?: number
  most?: number
}
const turnLeft = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180

const swing = (left: number) => (Math.abs(left) < 2 ? 0 : Math.sign(left) * Math.min(1, Math.abs(left) / 40 + 0.35))

export async function enter(seed = 4) {
  const definition = await noonhouse(await loadPhysics3D(), readBuilt)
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
  const game = gameFromPlan(definition, plan) as Game<House>
  let state: State<House> = newState(game, { players: 1, seed }, host)
  const simulation = simulationOf(host) as Play
  const now = () => simulation.game
  const run = (ticks: number, down: string[] = [], move = [0, 0], look = [0, 0]) => {
    const inputs: Inputs = [
      {
        down,
        sticks: {
          move: move as [number, number],
          look: look as [number, number],
        },
      },
    ]
    for (let tick = 0; tick < ticks && !state.outcome; tick += 1) state = step(game, state, inputs)
  }
  return {
    now,
    run,
    state: () => state,
    press(action: string) {
      run(2, [action])
      run(4)
    },
    /** Walks to a place and looks a given way. Says whether it got there. */
    go({ x, z, yaw, pitch, near = 0.1, most = 900 }: Goal) {
      for (let tick = 0; tick < most; tick += 1) {
        const { feet3D, camera } = now()
        const move = [0, 0]
        const look = [0, 0]
        if (x !== undefined && z !== undefined) {
          const [dx, dz] = [x - feet3D.x, z - feet3D.z]
          const far = Math.hypot(dx, dz)
          if (far > near) {
            const right = moveDirection({ x: 1, y: 0 }, camera.yaw)
            const back = moveDirection({ x: 0, y: 1 }, camera.yaw)
            const share = Math.min(1, far * 2 + 0.2) / far
            move[0] = (dx * right.x + dz * right.z) * share
            move[1] = (dx * back.x + dz * back.z) * share
          }
        }
        if (yaw !== undefined) look[0] = swing(turnLeft(camera.yaw, yaw))
        if (pitch !== undefined) look[1] = -swing(pitch - camera.pitch)
        if (![...move, ...look].some(Boolean)) {
          run(10)
          return true
        }
        run(1, [], move, look)
      }
      return false
    },
  }
}
export type Table = Awaited<ReturnType<typeof enter>>

const lift = (table: Table, goal: Goal) => {
  table.go({ pitch: -20, ...goal })
  table.press('use')
}

/** The hall: send the ray north into the first door. */
export function solveHall(table: Table) {
  lift(table, { x: -1.5, z: -0.2, yaw: 0 })
  lift(table, { x: 1.5, z: 2.6, yaw: 0 })
  table.press('turn')
  table.press('turn')
  table.run(300)
}
/** The court: weigh down the plate, fetch the second mirror, and roll the cart into the light. */
export function solveCourt(table: Table) {
  table.go({ x: 1, z: 1 })
  table.go({ x: 1, z: -5.4 })
  lift(table, { x: 3.4, z: -5.8, yaw: 0 })
  lift(table, { x: -0.9, z: -7, yaw: -90 })
  table.run(90)
  table.go({ x: -1, z: -8 })
  lift(table, { x: -4.2, z: -8, yaw: -90 })
  table.go({ x: -1, z: -8 })
  lift(table, { x: 1.5, z: -9, yaw: 0 })
  table.press('turn')
  table.press('turn')
  table.go({ x: -1, z: -8 })
  table.go({ x: -3.7, z: -9.6 })
  table.go({ x: -3.75, z: -10.5, near: 0.06, yaw: 90 })
  for (let tick = 0; tick < 600 && table.now().cart.x < -1.62; tick += 1) table.run(1, [], [0, -1])
  table.run(320)
}
/** The dome: free the prism with the same stone, split the ray, and send the second half to the far flower. */
export function solveDome(table: Table) {
  const out = [
    [-3.2, -9.6],
    [-1, -8.2],
  ] as const
  const back = [
    [-1, -8.2],
    [1, -9.6],
    [0.9, -11.3],
    [-1.1, -11.6],
    [-1.1, -13.9],
  ] as const
  for (const [x, z] of out) table.go({ x, z })
  lift(table, { x: -1.3, z: -7, yaw: -90, pitch: -25 })
  for (const [x, z] of back) table.go({ x, z })
  lift(table, { x: 0, z: -15.5, yaw: 90, pitch: -15 })
  table.run(90)
  table.go({ x: 1.5, z: -17 })
  lift(table, { x: 3, z: -18, yaw: 90 })
  lift(table, { x: -1.5, z: -18, yaw: 0 })
  table.go({ x: -3.5, z: -17.5 })
  lift(table, { x: -4.4, z: -17.2, yaw: 180 })
  table.go({ x: -2, z: -17.6 })
  lift(table, { x: 0, z: -18, yaw: 0 })
  table.press('turn')
  table.press('turn')
}
