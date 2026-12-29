import {
  picking,
  createSimulationHost,
  createEngine,
  drawFrame,
  openRenderer,
  type OpenStage,
} from '@automataframework/core'
import { swayState } from '../../src/cameras/sway/state.ts'
import { commands3D } from '../../src/draw/commands.ts'
import { openSurface3D, type StageOptions, type Stage3D } from '../../src/stage/stage.ts'
import { fixtureRenderer } from './renderer.ts'

export type FixtureStage = Stage3D & Awaited<ReturnType<OpenStage>>
export function fixtureStage(settings?: Parameters<typeof openSurface3D>[2], own = createSimulationHost()) {
  return async (options: StageOptions): Promise<FixtureStage> => {
    const { plan } = await createEngine().shared(picking, commands3D, swayState).build()
    const renderer = await openRenderer(plan, { host: own, now: () => performance.now(), parent: options.parent })
    fixtureRenderer(own, renderer)
    renderer.shared(commands3D)
    const stage = await openSurface3D(renderer, options, settings)
    const draw: FixtureStage['draw'] = (game, state) => {
      stage.begin()
      drawFrame(game, state)
      stage.present()
    }
    return Object.assign(stage, { draw })
  }
}
