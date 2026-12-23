import { type SimulationHost, createSimulationHost, simulationOf, newState, step } from '@automataframework/core'
import { playRoom, start } from './game.ts'

export function run(check: (room: ReturnType<typeof begin>) => void) {
  const own = createSimulationHost()
  try {
    check(begin(own))
  } finally {
    own.destroy()
  }
}
function begin(own: SimulationHost) {
  const { game, scene } = playRoom()
  const state = newState(game, start, own)
  function advance(ticks: number, ...down: string[]) {
    for (let index = 0; index < ticks; index++) step(game, state, [{ down, sticks: {} }])
  }
  function enter(id: string) {
    advance(1, id)
    advance(1)
  }
  return { own, simulation: simulationOf(own)!, scene, state, advance, enter, ...state.game }
}
