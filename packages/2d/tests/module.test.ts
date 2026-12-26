import { expect, spyOn, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { bundle } from '../../../tests/lib/bundle.ts'
import {
  createEngine,
  createSimulation,
  schemaFromJson,
  drawFrame,
  openRenderer,
  step,
  defineGame,
  engineFor,
  sharedDeepMap,
  restoreState,
  serialize,
} from '@automataframework/core'
import { placeOf } from '../src/renderer/position.ts'
import {
  copyBackBuffer2D,
  label2D,
  module2D,
  scene2D,
  plane2D,
  shape2D,
  sprite2D,
  spriteStyle2D,
} from '../src/index.ts'

test('only the engine with the offered component accepts it in a scene', async () => {
  const badge = schemaFromJson({ type: 'string' })
  const game = await createEngine()
    .add(module2D(), { name: 'badges', offers: { components2D: { badge } }, build() {} })
    .build()
  const schema = game.plan.kinds.get('scene2D')!.schema
  const scene = { format: 1, id: 'yard', kind: 'scene2D', objects: [{ id: 'cat', components: { badge: 'gold' } }] }
  expect(schema.parse(scene)).toEqual(scene)
  expect(scene2D.schema.safeParse(scene).success).toBe(false)
  expect(schema.safeParse({ ...scene, objects: [{ id: 'cat', components: { badge: 2 } }] }).success).toBe(false)
})

test('a back-buffer crop needs finite coordinates and positive finite dimensions', async () => {
  const { plan } = await createEngine().build()
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const crop = { left: -2, top: 0, width: 16, height: 12 }
  for (const invalid of [
    { left: NaN },
    { top: Infinity },
    { width: Infinity },
    { height: NaN },
    { width: 0 },
    { height: 0 },
    { width: -1 },
    { height: -1 },
  ]) {
    expect(() => copyBackBuffer2D(renderer, { area: { ...crop, ...invalid } })).toThrow(RangeError)
  }
})

function floor() {}
function overlay() {}
function clouds() {}
function text() {}

test('module2D brackets game and module drawings and registers the picture traits and optional style', async () => {
  const { plan } = await createEngine()
    .systems({ onPrepare: [floor], onDraw: [overlay] })
    .add(module2D(), {
      name: 'extra',
      build(engine) {
        engine.systems({ onPrepare: [clouds], onDraw: [text] })
      },
    })
    .build()
  expect(plan.kinds.has('emitter')).toBe(true)
  expect([...plan.traits.keys()].slice(0, 6)).toEqual([
    'position2D',
    'subjectName',
    'inScene',
    'runningScene',
    'playingClip2D',
    'animationPlayback',
  ])
  expect([...plan.traits.values()].slice(6)).toEqual([sprite2D, shape2D, label2D, spriteStyle2D, plane2D])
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

test('the built 2D entry loads in Node without importing three or exposing it in declarations', () => {
  const root = new URL('../dist/', import.meta.url)
  expect(readFileSync(new URL('index.d.ts', root), 'utf8')).not.toContain('three')
  const script = `
    import { registerHooks } from 'node:module'
    registerHooks({ resolve(name, context, next) {
      if (name === 'three' || name.startsWith('three/')) throw Error(name)
      return next(name, context)
    } })
    const stage = await import(${JSON.stringify(new URL('index.js', root).href)})
    if ('waterShader2D' in stage) throw Error('The stock shader belongs in the shaders entry.')
    console.log(stage.module2D().name)
  `
  expect(execFileSync('node', ['--input-type=module', '-e', script], { encoding: 'utf8' }).trim()).toBe('2d')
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
  expect([...modules].some((id) => id.includes('/core/src/render/shaders/quad-card.ts'))).toBe(true)
  expect(
    [...modules].filter((id) => /[/]packages[/](?:[\w-]*3d[/]|2d[/]src[/].*light)|[.](?:wgsl|glsl)$/.test(id)),
  ).toEqual([])
}, 30000)

test('store paths blend from the last tick while list items draw in place with one note', async () => {
  const yard = sharedDeepMap('yard', { player: { x: 0, y: 0 }, list: [{ x: 0, y: 0 }] })
  let player = 0
  let item = 0
  const game = defineGame({
    shared: [yard],
    systems: {
      onTick: [
        (simulation) => {
          const store = simulation.shared(yard)
          const x = store.get().player.x + 2
          store.setKey('player.x', x)
          store.setKey('list[0].x', x)
        },
      ],
      onPrepare: [
        (view, renderer) => {
          const value = view.shared(yard).get()
          player = placeOf(renderer, value.player).x
          item = placeOf(renderer, value.list[0]!).x
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const frame = () => drawFrame(simulation, renderer, 0, 0.5)
  const tick = () => {
    renderer.beforeTick(simulation)
    step(simulation, [])
  }
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    frame()
    tick()
    frame()
    expect([player, item]).toEqual([1, 2])
    const saved = serialize(simulation)
    tick()
    tick()
    frame()
    expect([player, item]).toEqual([5, 6])
    restoreState(saved, simulation)
    frame()
    expect([player, item]).toEqual([2, 2])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toContain('entities')
  } finally {
    warn.mockRestore()
  }
})
