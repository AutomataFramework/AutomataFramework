import { clear2D, drawRect2D } from '@automataframework/2d'
import { type Game, stick } from '@automataframework/core'

export const game: Game<{ x: number; y: number }> = {
  init: () => ({ x: 20, y: 20 }),
  update(state, _inputs, simulation) {
    const [dx, dy] = stick(simulation, 'move')
    state.game.x += dx * 2
    state.game.y += dy * 2
    return state
  },
  draw: (state) => (clear2D('#101820'), drawRect2D(state.game.x, state.game.y, 16, 16, '#ffd23f')),
}
