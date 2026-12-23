import type { Renderer, Simulation, SimulationView } from '@automataframework/core'
import { clear2D, drawRect2D, module2D, view2D } from '@automataframework/2d'
import { defineGame, type State, position2D, set } from '@automataframework/core'
import { move, reach } from './rules.ts'
import { type Level, type Progress, goal, player, square } from './things.ts'

// Walk the white square onto the yellow one, three times. Use the arrow keys or a stick.

function spawn(state: State<Progress>, _inputs: unknown, simulation: Simulation<Progress>): void {
  const [x, y] = simulation.content<Level>('level', 'level').goals[0] ?? [160, 90]
  simulation.entities.spawn(goal, position2D({ x, y }), square('#ffd23f'))
  simulation.entities.spawn(player, position2D({ x: 20, y: 20 }), square('#ffffff'))
}

/**
 * The floor runs across all the screen shows (`view2D(renderer)`), so a phone of any shape shows more floor, never an empty
 * strip. The squares stay in the part every screen shows whole, the size in automata.json. Read the view only here, in
 * draw: the rules never see the screen, so a replay plays the same on every screen.
 */
function floor(_simulation: SimulationView, renderer: Renderer): void {
  const view = view2D(renderer)
  clear2D(renderer)
  drawRect2D(renderer, view.left, view.top, view.right - view.left, view.bottom - view.top, '#101820')
}

export const game = defineGame<[], Progress>({
  modules: [module2D()],
  traits: [player, goal],
  kinds: [],
  versions: [],
  start: () => ({ reached: 0 }),
  systems: {
    start: [set('spawn', [spawn])],
    update: [set('move', [move]), set('reach', [reach], { after: 'move' })],
    onPrepare: [floor],
  },
})
