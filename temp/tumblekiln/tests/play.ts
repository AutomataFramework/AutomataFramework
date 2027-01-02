// Plays the real rules with no screen, with a runner steered by code.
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
import { tumblekiln } from '../src/game.ts'
import type { Course, Play } from '../src/rules/state.ts'

const read = (path: string) => readFileSync(join(import.meta.dirname, '../public', path)).toString()
export type Run = { state: State<Course>; game: () => Course; run(ticks: number, steer: (play: Play) => Inputs): void }

export async function setOff(lamp = 0): Promise<Run> {
  const definition = tumblekiln(undefined, lamp)
  const { plan } = await engineFor(definition).build({
    content: null,
    read: async (path) => new TextEncoder().encode(read(path)),
  })
  const host = createSimulationHost()
  host.plan = plan
  const loaded = await loadGame(async (path) => read(path), host, { kinds: Object.fromEntries(plan.kinds) })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems, null, 1))
  const game = gameFromPlan(definition, plan) as Game<Course>
  const play = () => simulationOf(host) as Play
  const run: Run = {
    state: newState(game, { players: 1, seed: 4 }, host),
    game: () => play().game,
    run(ticks, steer) {
      for (let tick = 0; tick < ticks && !run.state.outcome; tick++) run.state = step(game, run.state, steer(play()))
    },
  }
  return run
}
