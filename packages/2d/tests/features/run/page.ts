// What the run tests load in the browser, bundled into one file: `run`, the move-a-shape game, and a walker that goes
// right while the picture is held.
import { type Game, isDown } from '@automataframework/core'
import { run } from '../../../src/stage/run.ts'
import { game } from '../../fixtures/move-a-shape.ts'

const walker: Game<{ x: number; y: number }> = {
  ...game,
  update(state, _inputs, simulation) {
    if (isDown(simulation, 'pointer')) state.game.x += 1
    return state
  },
}

Object.assign(window, {
  runGame: (canvas?: HTMLCanvasElement) => run(game, canvas ? { canvas } : {}),
  runWalker: () => run(walker),
})
