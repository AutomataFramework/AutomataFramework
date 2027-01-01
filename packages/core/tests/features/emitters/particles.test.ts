import { gameTick } from '../../../src/index.ts'
import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  contentValue,
  coreKinds,
  createEngine,
  createSimulation,
  drawFrame,
  emitter,
  type Emitter,
  firstUid,
  type Json,
  loadGame,
  projectKinds,
  referenceGraph,
  renameOps,
  openRenderer,
  particlesAt2D,
  particlesAt3D,
  readContent,
  serialize,
  step,
  writeContent,
} from '../../../src/index.ts'
import { registrationOf } from '../../../src/content-set/registry.ts'
import { replay } from './replay.ts'
import { sample as sampleBits } from './sample.ts'

const source = readFileSync(new URL('../../../../../docs/examples/sparks.json', import.meta.url), 'utf8')
const sparks = contentValue(emitter, JSON.parse(source))
const at = (tick: number, tickProgress = 0) => ({ startTick: 10, tick, tickProgress })

test('sparks round-trip through the registered kind and expose an editor schema', () => {
  expect(coreKinds.emitter).toBe(emitter)
  expect(sparks.uid).toBe(firstUid('emitter', 'sparks'))
  expect(writeContent(emitter, sparks)).toBe(source)
  const shape = registrationOf('emitter', emitter).shape
  expect(JSON.parse(JSON.stringify(shape))).toMatchObject({
    additionalProperties: false,
    properties: { kind: { const: 'emitter' }, count: { maximum: 256 }, colours: { maxItems: 8 } },
  })
  for (const change of [
    { format: 2 },
    { colors: sparks.colours },
    { colours: ['red'] },
    { colours: Array(9).fill('#ffffff') },
    { seed: -1 },
    { seed: 1.5 },
    { life: 11 },
    { speed: { least: 0 } },
    { direction: [1, 0] },
    { fade: 'grow' },
    { lessMotion: 'fast' },
    { material: 'Bad name' },
    { material: undefined },
  ])
    expect(readContent(emitter, { ...sparks, ...change }).ok).toBe(false)
  expect(() => contentValue(emitter, { ...sparks, count: 400 })).toThrow(
    'sparks has a count of 400. A particle effect has 1 to 256 particles. Lower it, or split it into two effects.',
  )
  for (const life of [NaN, Infinity, -Infinity])
    expect(() => contentValue(emitter, { ...sparks, life })).toThrow('sparks "life" must be a finite number.')
})

test('the loader checks the picture and its planar direction', async () => {
  const manifest = {
    format: 2,
    id: 'game',
    name: 'Sparks',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    content: [{ id: 'sparks', kind: 'emitter', path: 'content/sparks.json' }],
    assets: [{ id: 'ember', kind: 'image', path: 'ember.png' }],
  }
  const load = (direction: number[]) =>
    loadGame(async (path) => JSON.stringify(path === 'automata.json' ? manifest : { ...sparks, direction }))
  expect((await load([0, 1, 0])).ok).toBe(true)
  expect(await load([0, 1, 1])).toMatchObject({
    ok: false,
    problems: [{ file: 'content/sparks.json', fix: 'Set the third number to 0.' }],
  })
})

test('renaming either an image or a 3D material updates the emitter', () => {
  for (const kind of ['image', 'material3D']) {
    const target = { kind, id: 'ember', path: 'content/ember.json' }
    const asset = kind === 'image'
    const files = new Map<string, Json>([
      ['automata.json', { assets: asset ? [target] : [], content: asset ? [] : [target] }],
      ['content/sparks.json', JSON.parse(source)],
    ])
    if (!asset) files.set(target.path, { kind, id: 'ember' })
    const graph = referenceGraph(files, projectKinds(coreKinds))
    expect(graph.edges).toMatchObject([{ kind, id: 'ember', found: true }])
    const rename = renameOps(files, graph, kind, 'ember', 'flame')
    expect(rename.ok && rename.value).toContainEqual({
      op: 'set',
      file: 'content/sparks.json',
      path: ['material'],
      from: 'ember',
      to: 'flame',
    })
  }
})

test('the same seeks produce the same floating-point bits on every machine', () => {
  expect(createHash('sha256').update(sampleBits(source)).digest('hex')).toBe(
    '26689576be6f61789598d50ee284d7718e3b6e00cf484d235a95b3997027731e',
  )
})

test('seeking forward, backward and repeatedly matches two independent runs in both dimensions', () => {
  for (const sample of [particlesAt2D, particlesAt3D]) {
    const file = { ...sparks, repeat: 0.25 }
    const run = Array.from({ length: 120 }, (_, tick) => sample(file, at(tick, 0.25)))
    const copy = contentValue(emitter, JSON.parse(writeContent(emitter, file)))
    for (const tick of [119, 3, 25, 25, 87, 9, 10, 46, ...run.keys()])
      expect(sample(copy, at(tick, 0.25))).toStrictEqual(run[tick]!)
    expect(sample({ ...file, seed: file.seed + 1 }, at(13, 0.25))).not.toEqual(run[13])
    expect(sample(file, { ...at(14, 0.25), startTick: 11 })).not.toEqual(run[13])
    expect(sample({ ...file, count: 1 }, at(13, 0.25))[0]).toEqual(run[13]![0]!)
    expect(sample(file, at(1_000_000_000))).toHaveLength(3 * file.count)
  }
})

const jet: Emitter = {
  ...sparks,
  count: 1,
  life: 1,
  size: 2,
  gravity: -4,
  direction: [3, 4, 0],
  spread: 0,
  speed: { least: 5, most: 5 },
  colours: ['#ffffff'],
}

test('a burst starts at the origin, moves between ticks and expires at life', () => {
  expect(particlesAt2D(jet, at(9, 0.99))).toEqual([])
  expect(particlesAt2D(jet, at(10))).toEqual([{ age: 0, colour: '#ffffff', size: 2, position2D: { x: 0, y: 0 } }])
  expect(particlesAt2D(jet, at(39, 1))).toEqual([
    { age: 0.5, colour: '#ffffff', size: 1, position2D: { x: 1.5, y: 1.5 } },
  ])
  expect(particlesAt2D(jet, at(39, 0.5))[0]!.position2D.x).toBeCloseTo((5 * 0.6 * 29.5) / 60, 12)
  expect(particlesAt2D(jet, at(70))).toEqual([])
  const depth: Emitter = { ...jet, direction: [0, 0, -1], fade: 'none' }
  expect(particlesAt3D(depth, at(40))).toEqual([
    { age: 0.5, colour: '#ffffff', size: 2, position3D: { x: 0, y: -0.5, z: -2.5 } },
  ])
  expect(() => particlesAt2D(depth, at(40))).toThrow(RangeError)
  expect(particlesAt3D(sparks, at(30)).some(({ position3D }) => position3D.z !== 0)).toBe(true)
})

const ages = (life: number, tick: number, repeat = 0.25) =>
  particlesAt3D({ ...jet, life, repeat }, at(tick)).map((particle) => particle.age)

test('repeat keeps overlapping bursts and leaves gaps between short bursts', () => {
  expect(ages(0.13, 49, 0.13)).toEqual([0])
  expect(ages(1, 70)).toEqual([0, 0.25, 0.5, 0.75])
  expect(ages(0.1, 24)).toEqual([])
  expect(ages(0.1, 25)).toEqual([0])
})

test('only enabled particle wind and drag offset the flight', () => {
  const wind = { enabled: true, effect: 'wind', strength: 8, affects: ['particles'], direction2D: { x: 1, y: 0 } }
  const drag = { enabled: true, effect: 'drag', strength: 2, affects: ['particles'] }
  expect(particlesAt2D(jet, at(40), [wind, drag])[0]!.position2D).toEqual({ x: 1.75, y: 0.5 })
  expect(particlesAt3D(jet, at(40), [{ ...wind, direction3D: { x: 0, y: 0, z: 1 } }])[0]!.position3D.z).toBe(1)
  expect(
    particlesAt2D(jet, at(40), [
      { ...wind, enabled: false },
      { ...drag, affects: ['bodies'] },
      { ...wind, effect: 'attract' },
    ]),
  ).toEqual(particlesAt2D(jet, at(40)))
})

test('drawing uses gameTick and renderer progress without advancing the game dice', async () => {
  const frames: unknown[] = []
  const { plan, content } = await createEngine()
    .systems({
      onPrepare: [
        (view, renderer) => {
          const time = { startTick: 0, tick: gameTick(view), tickProgress: renderer.tickProgress }
          frames.push([particlesAt2D(sparks, time), particlesAt3D(sparks, time)])
        },
      ],
    })
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  renderer.beforeTick(simulation)
  step(simulation, [])
  const before = serialize(simulation)
  drawFrame(simulation, renderer, 0, 0.5)
  expect(serialize(simulation)).toEqual(before)
  const time = { startTick: 0, tick: 1, tickProgress: 0.5 }
  expect(frames).toEqual([[particlesAt2D(sparks, time), particlesAt3D(sparks, time)]])
  renderer.destroy()
})

test('the original 1000 samples keep every bit in both dimensions', () => {
  const baseline = '5df81e27d0a3d77d5ec75d8267b7476144f402d459515e55d168b94c0995ef05'
  expect(replay()).toBe(baseline)
  expect(execFileSync('node', [import.meta.dir + '/replay.ts'], { encoding: 'utf8' }).trim()).toBe(baseline)
}, 30000)

test('only bounded presentation settings enter the optional particle block', () => {
  const pull = { position3D: [0, 1, 0], strength: -100, radius: 64 }
  const trail = { points: 16, width: 1 }
  const parse = (gpu: object) => readContent(emitter, { ...sparks, gpu: { count: 1, ...gpu } })
  expect(contentValue(emitter, { ...sparks, gpu: { count: 1 } }).gpu).toEqual({
    count: 1,
    collide: 'none',
    bounce: 0.3,
  })
  expect(
    parse({
      count: 65536,
      trail,
      pulls: Array.from({ length: 4 }, () => ({ ...pull })),
      child: 'embers',
      collide: 'height',
      bounce: 1,
    }).ok,
  ).toBe(true)
  for (const change of [
    { count: 0 },
    { count: 1.5 },
    { count: 65537 },
    { extra: true },
    { child: 'Bad id' },
    { collide: 'wall' },
    { bounce: -0.1 },
    { bounce: 1.1 },
    { pulls: Array.from({ length: 5 }, () => ({ ...pull })) },
    ...[{ points: 1 }, { points: 17 }, { width: 0 }, { width: 2 }, { extra: 0 }].map((value) => ({
      trail: { ...trail, ...value },
    })),
    ...[{ strength: -101 }, { strength: 101 }, { radius: 0 }, { radius: 65 }, { position3D: [0] }, { extra: true }].map(
      (value) => ({ pulls: [{ ...pull, ...value }] }),
    ),
  ])
    expect(parse(change).ok).toBe(false)
})
