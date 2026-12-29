import {
  type SimulationHost,
  type FeelEntry,
  createSimulationHost,
  newState,
  restoreState,
  serialize,
  simulationOf,
  step,
} from '@automataframework/core'
import { playRoom, start } from './game.ts'

export function run(check: (room: ReturnType<typeof begin>) => void, entries?: readonly FeelEntry[]) {
  const own = createSimulationHost()
  try {
    check(begin(own, entries))
  } finally {
    own.destroy()
  }
}
function begin(own: SimulationHost, entries?: readonly FeelEntry[]) {
  const { game, scene } = playRoom(undefined, entries)
  const state = newState(game, start, own)
  let current = state
  function advance(ticks: number, ...down: string[]) {
    for (let index = 0; index < ticks; index++) step(game, current, [{ down, sticks: {} }])
  }
  function enter(id: string) {
    advance(1, id)
    advance(1)
  }
  /** Saves the room, loads that save and plays on from it. */
  function reload() {
    const loaded = restoreState(JSON.parse(JSON.stringify(serialize(current))), own)
    if (!loaded.ok) throw Error(loaded.missing)
    current = loaded.state as typeof state
    return current.game
  }
  return { own, simulation: simulationOf(own)!, scene, state, advance, enter, reload, ...state.game }
}
