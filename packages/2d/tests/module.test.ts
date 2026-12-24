import { expect, test } from 'bun:test'
import { fileURLToPath } from 'node:url'
import { bundle } from '../../../tests/lib/bundle.ts'
import { createEngine, createSimulation, drawFrame, openRenderer, step } from '@automataframework/core'
import { placeOf } from '../src/renderer/position.ts'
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
  expect([...plan.traits.keys()].slice(0, 4)).toEqual(['position2D', 'subjectName', 'inScene', 'runningScene'])
  expect([...plan.traits.values()].slice(4)).toEqual([sprite2D, shape2D, label2D])
  expect(plan.order.onPrepare).toEqual(['begin 2D', 'floor', 'draw entities 2D', 'clouds'])
  expect(plan.order.onDraw).toEqual(['overlay', 'text', 'present 2D'])
})

test('drawing interpolates the same point for one tick and forgets it on a new run', async () => {
  const point = { x: 10, y: 20, rotation: Math.PI - 0.1 }
  let at = { ...point }
  let other = { ...point }
  const { plan, content } = await createEngine()
    .systems({
      onPrepare: [
        (_view, renderer) => {
          at = placeOf(renderer, point)
          other = placeOf(renderer, { ...point })
        },
      ],
    })
    .build()
  using first = createSimulation(plan, content, { players: 1, seed: 1 })
  using second = createSimulation(plan, content, { players: 1, seed: 1 })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  drawFrame(first, renderer)
  renderer.beforeTick(first)
  step(first, [])
  point.x = 30
  point.rotation = -Math.PI + 0.1
  drawFrame(first, renderer, 0, 0.5)
  expect(at).toMatchObject({ x: 20, y: 20 })
  expect(at.rotation).toBeCloseTo(Math.PI)
  expect(other.x).toBe(30)
  drawFrame(first, renderer, 0, 0.75)
  expect(at.x).toBe(25)
  drawFrame(first, renderer)
  expect(at.x).toBe(30)
  renderer.beforeTick(first)
  step(second, [])
  step(second, [])
  point.x = 90
  drawFrame(second, renderer, 0, 0.5)
  expect(at.x).toBe(90)
  renderer.destroy()
})

test('the unlit 2D bundle includes the sprite card and no lighting shaders', async () => {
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
  expect([...modules].some((id) => id.includes('/2d/src/shaders/sprite-card.ts'))).toBe(true)
  expect(
    [...modules].filter((id) => /[/]packages[/](?:[\w-]*3d[/]|2d[/]src[/].*light)|[.](?:wgsl|glsl)$/.test(id)),
  ).toEqual([])
}, 30000)
