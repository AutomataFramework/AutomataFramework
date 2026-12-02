// The blockout with no shell: `window.runBlockout(canvas?)` starts one more game on the page, each with its own world.
import { run3d } from '@automataframework/3d'
import { loadPhysics } from '@automataframework/physics'
import { game } from './game.ts'

await loadPhysics()
Object.assign(window, { runBlockout: (canvas?: HTMLCanvasElement) => run3d(game, canvas ? { canvas } : {}) })
