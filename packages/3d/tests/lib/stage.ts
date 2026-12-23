import { context, createEngine, drawFrame, openRenderer, provide, type OpenStage } from '@automataframework/core'
import { commands3D } from '../../src/draw/commands.ts'
import { openSurface3D, type StageOptions, type Stage3D } from '../../src/stage/stage.ts'
import { fixtureRenderer } from './renderer.ts'

export type FixtureStage = Stage3D & Awaited<ReturnType<OpenStage>>
export function fixtureStage(settings?: Parameters<typeof openSurface3D>[2]) {
  return async (options: StageOptions): Promise<FixtureStage> => {
    const own = context()
    const { plan } = await createEngine().shared(commands3D).build()
    const renderer = await provide(own, () => openRenderer(plan, { parent: options.parent }))
    provide(own, () => {
      fixtureRenderer(renderer)
      renderer.shared(commands3D)
    })
    const stage = await openSurface3D(renderer, options, settings)
    const draw: FixtureStage['draw'] = (game, state) =>
      provide(own, () => {
        stage.begin()
        drawFrame(game, state)
        stage.present()
      })
    return Object.assign(stage, { draw })
  }
}
