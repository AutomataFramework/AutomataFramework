import { createContext, newState, provide, step } from '@automataframework/core'
import { startLoop } from '@automataframework/core/browser'
import { openStage3D } from '../../../src/index.ts'
import { loadPhysics3D } from '../../../../physics/src/index.ts'
import { cameraWalk, manifest } from './game.ts'
import { controls } from '../camera-yard/controls.ts'

async function start() {
  const game = cameraWalk(await loadPhysics3D())
  const own = createContext()
  const stage = await provide(own, () =>
    openStage3D()({ manifest, parent: document.body, pixelArt: false, read: async () => new Blob() }),
  )
  const fit = () => stage.fit(innerWidth, innerHeight)
  window.addEventListener('resize', fit)
  fit()
  let state = provide(own, () => newState(game, { players: 1, seed: 1 }))
  const advance = () => {
    const input = controls()
    state = provide(own, () => step(game, state, [input]))
  }
  const draw = () => stage.draw(game, state)
  advance()
  draw()
  if (location.search !== '?frames')
    startLoop({ step: advance, draw, onError: (error) => globalThis.reportError(error) })
  window.walkFrame = async (tick, stopAtBlend) => {
    while (state.tick < tick) {
      advance()
      if (stopAtBlend && state.game.camera.blend) break
    }
    draw()
    await stage.readTargets3D()
    const { active, blend } = state.game.camera
    return { active, blend, tick: state.tick }
  }
}
declare global {
  interface Window {
    walkFrame: (tick: number, stopAtBlend?: boolean) => Promise<{ active: string; blend: number; tick: number }>
  }
}
void start()
