import type { Game } from '@automataframework/core'

export const game: Game<{ distance: number }> = {
  init: () => ({ distance: 0 }),
  update(state, inputs) {
    const moved = inputs.reduce((sum, input, index) => sum + (input.down.length ? index + 1 : 0), 0)
    state.store.setKey('distance', state.game.distance + moved)
    return state
  },
}
