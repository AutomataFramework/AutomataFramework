import { expect, test } from 'bun:test'
import {
  createSimulation,
  drawFrame,
  engineFor,
  hashState,
  openRenderer,
  picking,
  pickViews,
} from '@automataframework/core'
import { fallingGame, point, start } from '../../lib/physics.ts'
import { loadPhysics3D } from '../../../src/index.ts'

test('ground picks see the physics world after prepare without changing the simulation', async () => {
  const game = fallingGame(await loadPhysics3D())
  const { plan, content } = await engineFor({
    ...game,
    modules: [
      ...game.modules!,
      {
        name: '3d',
        build(engine) {
          engine.shared(picking)
        },
      },
    ],
  }).build({ content: null })
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  using simulation = createSimulation(plan, content, start)
  const views = pickViews(renderer)
  views.canvas = { getBoundingClientRect: () => ({ width: 100, height: 100 }) } as HTMLCanvasElement
  views.main.view = {
    async object() {
      return { layer: 'object', id: 'front', entity: undefined }
    },
    ground(_x, _y, query) {
      const hit = query.sight(point(5), point(-2))
      if (hit) return { layer: 'ground', id: hit.body, entity: undefined, position3D: hit.position3D }
    },
  }
  const before = hashState(simulation)
  drawFrame(simulation, renderer, 10)
  const picks = renderer.shared(picking)
  expect((await picks.at(50, 50, { layers: ['ground', 'object'] }))?.id).toBe('front')
  expect((await picks.at(50, 50, { layers: ['ground'] }))?.id).toBe('box')
  expect(hashState(simulation)).toBe(before)
})
