// Plays the real game with no browser: its own content files, its own physics, and a player made of code.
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
import { loadPhysics2D } from '@automataframework/physics/2d'
import { extensions, tidebell } from '../src/game.ts'
import { enterLevel } from '../src/furnish.ts'
import { type Play, type Voyage, levelOf } from '../src/things.ts'

const read = (path: string) => readFileSync(join(import.meta.dirname, '../public', path), 'utf8')

export type Table = {
  game: Game<Voyage>
  host: ReturnType<typeof createSimulationHost>
  simulation: Play
  state: State<Voyage>
  run(ticks: number, inputs: Inputs | ((simulation: Play) => Inputs)): void
}

export const press = (x: number, y = 0, down: string[] = []): Inputs => [{ down, sticks: { move: [x, y] } }]

const worlds: ReturnType<typeof createSimulationHost>[] = []
/** Lets go of every voyage a test set out on. */
export function goHome() {
  for (const host of worlds.splice(0)) simulationOf(host)?.destroy()
}

/** Sets out on a new voyage. */
export async function setOut(seed = 4): Promise<Table> {
  const definition = tidebell(await loadPhysics2D())
  const { plan } = await engineFor(definition).build({
    content: null,
    read: async (path) => new TextEncoder().encode(read(path)),
  })
  const host = createSimulationHost()
  worlds.push(host)
  host.plan = plan
  const loaded = await loadGame(async (path) => read(path), host, { kinds: Object.fromEntries(plan.kinds), extensions })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems, null, 1))
  const game = gameFromPlan(definition, plan) as Game<Voyage>
  const state = newState(game, { players: 1, seed }, host)
  const table: Table = {
    game,
    host,
    simulation: simulationOf(host) as Play,
    state,
    run(ticks, inputs) {
      for (let tick = 0; tick < ticks && !table.state.outcome; tick += 1)
        table.state = step(game, table.state, typeof inputs === 'function' ? inputs(table.simulation) : inputs)
    },
  }
  return table
}

/** A voyage that begins at the start of any level, with the keeper on its feet. */
export async function setOutIn(id: string): Promise<Table> {
  const table = await setOut()
  table.simulation.game.levels.now = id
  enterLevel(table.simulation, levelOf(id))
  table.run(30, press(0))
  return table
}
