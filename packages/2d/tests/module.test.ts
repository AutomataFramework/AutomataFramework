import { expect, test } from 'bun:test'
import { fileURLToPath } from 'node:url'
import { bundle } from '../../../tests/lib/bundle.ts'
import { createEngine, createSimulation, step } from '@automataframework/core'
import { positions2D } from '../src/renderer/position.ts'
import { label2D, module2D, shape2D, sprite2D } from '../src/index.ts'

function floor() {}
function overlay() {}
function clouds() {}
function text() {}

test('module2D brackets game and module drawings and registers the three picture traits', async () => {
  const { plan } = await createEngine()
    .systems({ onPrepare: [floor], onDraw: [overlay] })
    .add(module2D(), {
      name: 'extra',
      build(engine) {
        engine.systems({ onPrepare: [clouds], onDraw: [text] })
      },
    })
    .build()
  expect([...plan.traits.values()]).toEqual([sprite2D, shape2D, label2D])
  expect(plan.order.onPrepare).toEqual(['begin 2D', 'floor', 'draw entities 2D', 'clouds'])
  expect(plan.order.onDraw).toEqual(['overlay', 'text', 'present 2D'])
})

test('drawing interpolates the same point for one tick and forgets it on a new run', async () => {
  const { plan, content } = await createEngine().add(module2D()).build()
  using first = createSimulation(plan, content, { players: 1, seed: 1 })
  using second = createSimulation(plan, content, { players: 1, seed: 1 })
  const positions = positions2D()
  const point = { x: 10, y: 20, rotation: Math.PI - 0.1 }
  positions.begin(first)
  positions.place(point, 1)
  step(first, [])
  positions.begin(first)
  point.x = 30
  point.rotation = -Math.PI + 0.1
  expect(positions.place(point, 0.5)).toMatchObject({ x: 20, y: 20 })
  expect(positions.place(point, 0.5).rotation).toBeCloseTo(Math.PI)
  expect(positions.place({ ...point }, 0.5).x).toBe(30)
  positions.begin(first)
  expect(positions.place(point, 0.75).x).toBe(25)
  expect(positions.place(point, 1).x).toBe(30)
  step(second, [])
  step(second, [])
  positions.begin(second)
  point.x = 90
  expect(positions.place(point, 0.5).x).toBe(90)
})

test('the unlit 2D bundle includes PixiJS and no lighting shaders', async () => {
  const modules = new Set<string>()
  const entry = fileURLToPath(new URL('./fixtures/move-a-shape.ts', import.meta.url))
  await bundle(entry, undefined, [
    {
      name: 'rendered-modules',
      generateBundle(_, chunks) {
        for (const chunk of Object.values(chunks)) {
          if (chunk.type === 'chunk') for (const id of chunk.moduleIds) modules.add(id.replaceAll('\\', '/'))
        }
      },
    },
  ])
  expect([...modules].some((id) => id.includes('/pixi.js/'))).toBe(true)
  expect(
    [...modules].filter((id) =>
      /[/]packages[/](?:[\w-]*3d[/]|2d[/]src[/].*(?:light|shader))|[.](?:wgsl|glsl)$/.test(id),
    ),
  ).toEqual([])
}, 30000)
