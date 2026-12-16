import { clear2D, drawRect2D, drawSet2D, view2D } from '@automataframework/2d'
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

/**
 * The floor runs across all the screen shows (`view2D()`), so a phone of any shape shows more floor, never an empty
 * strip. The squares stay in the part every screen shows whole, the size in automata.json. Read the view only here, in
 * draw: the rules never see the screen, so a replay plays the same on every screen.
 */
function floor(): void {
  const view = view2D()
  clear2D()
  drawRect2D(view.left, view.top, view.right - view.left, view.bottom - view.top, '#101820')
}

export const game: Game<Progress> = {
  init: () => ({ reached: 0 }),
  update: (state) => state,
  draw: floor,
  // The rules, run by the framework: `start` once, `update` every tick in order, `draw` every frame.
  systems: {
    start: [set('spawn', [spawn])],
    update: [set('move', [move]), set('reach', [reach], { after: 'move' })],
    draw: [drawSet2D],
  },
}
