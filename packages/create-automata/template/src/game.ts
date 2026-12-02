import { clear2D, drawSet2D } from '@automataframework/2d'
import { type Game, type State, content, position2D, set } from '@automataframework/core'
import { move, reach } from './rules.ts'
import { type Level, type Progress, goal, player, square } from './things.ts'

// Walk the white square onto the yellow one, three times. Touch and hold, or use the arrow keys.
// The squares are things in the game's world. How many yellow squares you reached is in the store, `state.game`.

/** At the start: the yellow square at its first spot, and the white square in the top left corner. */
function spawn(state: State<Progress>): void {
  const [x, y] = content<Level>('level').goals[0] ?? [160, 90]
  state.world.spawn(goal, position2D({ x, y }), square('#ffd23f'))
  state.world.spawn(player, position2D({ x: 20, y: 20 }), square('#ffffff'))
}

export const game: Game<Progress> = {
  init: () => ({ reached: 0 }),
  update: (state) => state,
  draw: () => clear2D(),
  // The rules, run by the framework: `start` once, `update` every tick in order, `draw` every frame.
  systems: {
    start: [set('spawn', [spawn])],
    update: [set('move', [move]), set('reach', [reach], { after: 'move' })],
    draw: [drawSet2D],
  },
}
