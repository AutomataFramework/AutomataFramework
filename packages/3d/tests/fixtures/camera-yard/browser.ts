import { createContext, newState, provide, step, ticksFromSeconds } from '@automataframework/core'
import { startLoop } from '@automataframework/core/browser'
import { openStage3D } from '../../../src/index.ts'
import { bodyPosition3D, loadPhysics3D } from '../../../../physics/src/index.ts'
import { cameraYard, manifest } from './game.ts'
import { controls } from './controls.ts'

async function start() {
  const game = cameraYard(await loadPhysics3D())
  const own = createContext()
  const stage = await provide(own, () =>
    openStage3D()({ manifest, parent: document.body, pixelArt: false, read: async () => new Blob() }),
  )
  const fit = () => stage.fit(innerWidth, innerHeight)
  window.addEventListener('resize', fit)
  fit()
  let state = provide(own, () => newState(game, { players: 1, seed: 1 }))
  const advance = () => {
    state = provide(own, () => step(game, state, [controls()]))
  }
  const draw = () => stage.draw(game, state)
  advance()
  draw()
  if (location.search !== '?frames')
    startLoop({ step: advance, draw, onError: (error) => globalThis.reportError(error) })
  window.yardFrame = async (seconds) => {
    while (state.tick < ticksFromSeconds(seconds)) advance()
    draw()
    const { owner, width, height } = await stage.readTargets3D()
    return {
      middle: owner[Math.floor(height / 2) * width + Math.floor(width / 2)]!,
      z: provide(own, () => bodyPosition3D('player').z),
      pivot: state.game.camera.pivot3D.z,
      tier: state.game.camera.tier,
    }
  }
}
declare global {
  interface Window {
    yardFrame: (seconds: number) => Promise<{ middle: number; z: number; pivot: number; tier: string }>
  }
}
void start()
