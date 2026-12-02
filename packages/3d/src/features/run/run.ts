import { run } from '@automataframework/2d'
import type { Game } from '@automataframework/core'
import { defaultControls3d } from '../camera/controls.ts'
import { stage3d } from '../stage/stage.ts'

/**
 * A 3D game with no shell: `run` on the 3D stage, with the 3D controls when the game has no controls file. Load
 * physics first when the game uses it (`await loadPhysics()`).
 */
export const run3d = <G>(game: Game<G>, options: { canvas?: HTMLCanvasElement; cap?: 30 | 60 } = {}) =>
  run(game, {
    ...(options.canvas ? { canvas: options.canvas } : {}),
    stage: stage3d(options.cap ? { cap: options.cap } : {}),
    controls: defaultControls3d,
  })
