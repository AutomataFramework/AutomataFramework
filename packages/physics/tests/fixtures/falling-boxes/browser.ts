import { openStage3D, run3D } from '../../../../3d/src/index.ts'
import { createContext, newState, provide, step, ticksPerSecond } from '@automataframework/core'
import { bodyPosition3D, bodyVelocity3D, loadPhysics3D } from '../../../src/index.ts'
import { fallingBoxes, manifest } from './game.ts'

async function start() {
  const game = fallingBoxes(await loadPhysics3D())
  if (location.search !== '?frames') return run3D(game, { manifest })
  const own = createContext()
  const stage = await provide(own, () =>
    openStage3D()({ manifest, parent: document.body, pixelArt: false, read: async () => new Blob() }),
  )
  stage.limitPixelRatio(1)
  stage.fit(innerWidth, innerHeight)
  let state = provide(own, () => newState(game, { players: 1, seed: 1 }))
  async function frame(seconds: number) {
    const boxes = provide(own, () => {
      while (state.tick < seconds * ticksPerSecond) state = step(game, state, [])
      return ['box0', 'box1', 'box2'].map((id) => ({ position: bodyPosition3D(id), speed: bodyVelocity3D(id).y }))
    })
    stage.draw(game, state)
    const targets = await stage.readTargets3D()
    const view = stage.view().view
    return boxes.map(({ position, speed }) => {
      const centre = stage.project3D(position)
      const column = Math.floor(((centre.x - view.left) * targets.width) / (view.right - view.left))
      const row = Math.floor(((centre.y - view.top) * targets.height) / (view.bottom - view.top))
      return { row, speed, owner: targets.owner[row * targets.width + column] }
    })
  }
  window.boxFrame = frame
}
export type BoxFrame = { row: number; speed: number; owner: number | undefined }
declare global {
  interface Window {
    boxFrame: (seconds: number) => Promise<BoxFrame[]>
  }
}
void start()
