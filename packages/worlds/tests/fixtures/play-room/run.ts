import { createContext, provide, release, newState, step } from '@automataframework/core'
import { playRoom, start } from './game.ts'

export function run(check: (room: ReturnType<typeof begin>) => void) {
  const own = createContext()
  try {
    provide(own, () => check(begin()))
  } finally {
    release(own)
  }
}
function begin() {
  const { game, scene } = playRoom()
  const state = newState(game, start)
  function advance(ticks: number, ...down: string[]) {
    for (let index = 0; index < ticks; index++) step(game, state, [{ down, sticks: {} }])
  }
  function enter(id: string) {
    advance(1, id)
    advance(1)
  }
  return { scene, state, advance, enter, ...state.game }
}
