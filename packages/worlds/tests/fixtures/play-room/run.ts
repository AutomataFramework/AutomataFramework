import { type Context, createContext, simulationOf, provide, release, newState, step } from '@automataframework/core'
import { playRoom, start } from './game.ts'

export function run(check: (room: ReturnType<typeof begin>) => void) {
  const own = createContext()
  try {
    provide(own, () => check(begin(own)))
  } finally {
    release(own)
  }
}
function begin(own: Context) {
  const { game, scene } = playRoom()
  const state = newState(game, start)
  function advance(ticks: number, ...down: string[]) {
    for (let index = 0; index < ticks; index++) step(game, state, [{ down, sticks: {} }])
  }
  function enter(id: string) {
    advance(1, id)
    advance(1)
  }
  return { simulation: simulationOf(own)!, scene, state, advance, enter, ...state.game }
}
