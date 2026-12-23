import { fixtureRenderer } from '../../lib/renderer.ts'
import { createContext, provide, type Manifest, type Game, newState, drawFrame } from '@automataframework/core'
import { drawFigure3D, camera3D, clear3D, drawModel3D } from '../../../src/index.ts'
import { stepFigures3D, spawnFigure3D, playClip3D, pose3D, clips3D, projection3D } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { loadFigureDraws3D } from '../../../src/figure-draw/figures.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'

export const settings: Manifest = {
  ...manifest,
  look3D: 'plain',
  content: [{ id: 'hero', kind: 'figure3D', path: 'hero.json' }],
  assets: [
    { id: 'body', kind: 'model3D', role: 'figure', path: 'bendy.glb' },
    { id: 'crate', kind: 'model3D', path: 'crate.glb' },
  ],
}
export function scene(frame: { ticks: number; crate?: number; distance?: number }): Game<number> {
  return {
    init(_, world) {
      playClip3D(spawnFigure3D(world, 'hero'), 'Wave')
      return 0
    },
    update: (state) => state,
    draw({ world }) {
      const entity = world.queryFirst(pose3D)!
      entity.get(clips3D)!.layers[0]!.ticks = frame.ticks - 1
      stepFigures3D(world)
      clear3D(fixtureRenderer(), '#233248')
      camera3D(fixtureRenderer(), {
        position3D: { x: 0, y: 1, z: frame.distance ?? 3.5 },
        target3D: { x: 0, y: 1, z: 0 },
        near: 0.5,
        far: 12,
      })
      drawFigure3D(fixtureRenderer(), 'hero', entity.get(pose3D)!, { owner: 82, colour: '#ffeedd' })
      if (frame.crate)
        drawModel3D(fixtureRenderer(), 'crate', { position3D: { x: 0, y: 0.5, z: frame.crate }, owner: 41 })
    },
  }
}
export async function reference(read: (path: string) => Promise<Blob>, backend = referenceBackend3D()) {
  const own = createContext()
  backend.resize(320, 180)
  const frame = provide(own, () => drawing3D(fixtureRenderer(), backend))
  await loadFigureDraws3D(backend, { manifest: settings, read }, own)
  const time = { ticks: 0 }
  const game = scene(time)
  const state = provide(own, () => newState(game, { players: 1, seed: 1 }))
  return (ticks: number) => {
    time.ticks = ticks
    frame.begin()
    provide(own, () => drawFrame(game, state))
    frame.render(
      projection3D(frame.drawing.shot, settings.size, { left: 0, top: 0, right: 320, bottom: 180 }),
      () => {},
    )
    return backend.readTargets()
  }
}
