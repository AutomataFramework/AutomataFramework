// What the run tests load in the browser, bundled into one file: `run` and the move-a-shape game.
import { run } from '../../../src/features/run/run.ts'
import { game } from '../../fixtures/move-a-shape.ts'

Object.assign(window, {
  runGame: (canvas?: HTMLCanvasElement) => run(game, canvas ? { canvas } : {}),
})
