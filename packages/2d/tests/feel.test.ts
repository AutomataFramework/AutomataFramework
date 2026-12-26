import { expect, test } from 'bun:test'
import {
  createEngine,
  createFeel,
  createSimulation,
  drawFrame,
  emitter,
  feelParticles,
  openRenderer,
} from '@automataframework/core'
import { drawSet2D } from '../src/draw/draw.ts'
import { beginFrame, stage2D } from '../src/renderer/renderer.ts'

test('a feel burst draws its sampled colour and size on the sprite', async () => {
  const sparks = await Bun.file('docs/examples/sparks.json').json()
  const file = emitter.schema.parse({ ...sparks, count: 1, colours: ['#ffd27a'] })
  const { plan, content } = await createEngine()
    .add(createFeel())
    .shared(stage2D)
    .systems({
      onPrepare: [
        (_view, renderer) => {
          beginFrame(renderer)
          feelParticles(renderer).push({
            file,
            startTick: 0,
            time: { startTick: 0, tick: 0, tickProgress: 0 },
            impact: { position2D: { x: 4, y: 5 } },
          })
        },
        drawSet2D,
      ],
    })
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const pool: import('@automataframework/core/render').Quad[] = []
  Object.assign(renderer.shared(stage2D), {
    live: {
      pool,
      frame: 0,
      now: () => 0,
      cards: { destroy() {} },
      counter: { count() {} },
      palette: { cache: new Map([['#ffd27a', { tint: 0xffd27a, alpha: 1 }]]) },
      textures: new Map([[file.material, { width: 1, height: 1 }]]),
    },
  })
  drawFrame(simulation, renderer)
  expect(pool).toMatchObject([{ tint: 0xffd27a, scaleX: file.size, scaleY: file.size }])
  renderer.destroy()
})
