import { execFileSync } from 'node:child_process'
import { replayBytes } from './replay.ts'
import { expect, test } from 'bun:test'
import type { RenderOwner } from '@automataframework/core/render'
import { createEngine, createSimulationHost, setMotion } from '@automataframework/core'
import {
  setFigureCloth,
  clothParticleSchema,
  figureCloth,
  type FigureClothLattice,
  type JointCollider,
  setSecondaryMotion,
  addFigureDeformer,
  drawFigure,
  registerFigure,
  releaseFigure,
  updateFigure,
  type FigureDeformer,
  type SecondaryMotion,
} from '../../../src/index.ts'
import { compose, readGlb } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { batchCache } from '../../../src/figure-draw/render/cache.ts'
import { draws } from '../../../src/figure-draw/submit.ts'
import { liveFigures3D } from '../../../src/figure-draw/prepare.ts'
import { beginDeformation, frameFor } from '../../../src/figure-draw/deform/deformers.ts'
import { drawnCloth, figureShaders } from '../../../src/figure-draw/deform/bind.ts'
import { bindCloth } from '../../../src/figure-draw/cloth/binding.ts'
import { writeMorphs } from '../../../src/figure-draw/deform/morphs.ts'
import { plainMesh } from '../../../src/shaders/plain/mesh.ts'
import { plainSplat } from '../../../src/shaders/plain/splat.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { crate, glb } from '../../lib/glb.ts'
import { mesh, cloud, rig, origin, pose } from '../figure-live/parts.ts'
import { bend } from '../../../../../tests/fixtures/external-extension/bend.ts'

function setup() {
  const host = createSimulationHost(),
    engine = createEngine()
  const renderer = fixtureRenderer(host)
  const backend = referenceBackend3D()
  const live = liveFigures3D(host, backend, draws(host))
  const frame = drawing3D(renderer, backend)
  const parts = [
    { ...mesh, indices: Uint32Array.of(2, 0, 1), morphs: { lift: Float32Array.of(1, 0, 0, 2, 0, 0, 3, 0, 0) } },
    cloud,
  ]
  registerFigure(host, 'test', parts, { joints: [rig.joints[0]!, { ...rig.joints[0]!, parent: 0 }] })
  function draw(tick: number, weights?: Record<string, number>, flexion?: boolean) {
    frame.begin()
    beginDeformation(engine, renderer, tick)
    drawFigure(
      renderer,
      'test',
      { matrices: [...pose.matrices, ...pose.matrices] },
      { owner: 1, ...(weights && { morphs: weights }), ...(flexion !== undefined && { flexion }) },
    )
    live.flush()
    return frame.list(compose(origin), () => {}).solid.draws
  }
  return { host, engine, draw, live, renderer }
}
test('deformers replay in stage, order and id order', () => {
  const { host, engine, draw, live } = setup()
  const calls: string[] = []
  setMotion(1, host)
  function add(id: string, stage: FigureDeformer['stage'], order: number) {
    return addFigureDeformer(engine, {
      id,
      stage,
      order,
      update(frame) {
        calls.push(id)
        expect(frame.lessMotion).toBe(true)
        expect(frame.figure).toBe('test')
        if (stage === 'beforeSkin') frame.bones[3] = frame.bones[3]! + frame.tick
        else frame.bones[3] = 999
        frame.morphs.lift = (frame.morphs.lift ?? 0) + 0.25
      },
    })
  }
  const remove = add('late', 'afterSkin', -1)
  add('b', 'beforeSkin', 0)
  add('a', 'beforeSkin', 0)
  add('z', 'beforeSkin', -1)
  function sample(tick: number) {
    const [batch] = draw(tick)
    const rows = batch!.joints!
    const data = new Float32Array(12)
    writeMorphs(batch!.geometry, frameFor.get(rows)!.frame.morphs, data)
    return [rows[3], ...data]
  }
  const first = sample(4)
  expect(calls).toEqual(['z', 'a', 'b', 'late'])
  expect(first).toEqual([12, 3, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0])
  expect(sample(25)[0]).toBe(75)
  expect(sample(4)).toEqual(first)
  remove()
  remove()
  expect(sample(4)[1]).toBe(2.25)
  for (const part of [0, 1]) updateFigure(host, 'test', { part, posed: true })
  calls.length = 0
  expect(draw(10).map((batch) => batch.joints![3])).toEqual([0, 0])
  expect(calls).toEqual([])
  live.close()
})
test('a fixture node applies to both kinds, uses a stable program and leaves on removal', () => {
  const { engine, draw, live } = setup()
  const remove = addFigureDeformer(engine, bend)
  expect(() => addFigureDeformer(engine, bend)).toThrow(/score.bend/)
  const manager = {}
  let shader = figureShaders(manager)
  function variants() {
    return draw(2).map((batch, index) => shader(index ? plainSplat : plainMesh, batch, {}, () => ({}) as never))
  }
  const first = variants()
  expect(first.every((source) => source.name.includes(bend.id))).toBe(true)
  shader = figureShaders(manager)
  expect(variants()[0]).toBe(first[0]!)
  remove()
  expect(variants()[1]).toBe(plainSplat)
  const unload = addFigureDeformer(engine, { ...bend, node: (point) => point })
  expect(variants()[0]!.name).not.toBe(first[0]!.name)
  unload()
  for (const id of ['a', 'b', 'c', 'd']) addFigureDeformer(engine, { ...bend, id })
  expect(() => addFigureDeformer(engine, bend)).toThrow(/a, b, c, d, score.bend/)
  expect(() => draw(2)).toThrow(/morphs, a, b, c, d/)
  live.close()
})
test('flexion is computed from the pose without a cloth callback or integration history', () => {
  const { engine, host, live, draw } = setup()
  const surface = draws(host).get('test')!.parts[0]!
  const root = rig.joints[0]!
  const attributes = new Float32Array(24)
  bindCloth(surface, {
    order: [0, 1],
    rig: { joints: [root, { ...root, parent: 0 }] },
    attributes,
    particles: [{ kind: 'flexion', joint: 1, gain: 0.5, direction: [1, 0, 0] }],
  })
  updateFigure(host, 'test', { replace: mesh })
  expect(drawnCloth(draw(0)[0]!)).toBeUndefined()
  expect(drawnCloth(draw(0, undefined, true)[0]!)!.offsets[0]).toBe(0)
  addFigureDeformer(engine, {
    id: 'fold',
    stage: 'beforeSkin',
    order: -1,
    update(frame) {
      const matrices = frame.bones
      if (frame.tick === 7) {
        matrices[12] = -1
        matrices[17] = -1
      }
    },
  })
  const sample = (tick: number) => drawnCloth(draw(tick)[0]!)!.offsets[0]
  expect(sample(7)).toBe(0.5)
  expect(sample(9)).toBe(0)
  expect(sample(7)).toBe(0.5)
  expect(drawnCloth(draw(7, undefined, false)[0]!)!.offsets[0]).toBe(0)
  live.close()
})
test('morph weights and replacement deltas are checked before drawing', () => {
  const { host, draw, live } = setup()
  expect(() => draw(1, { lift: NaN })).toThrow(/finite/)
  expect(() => draw(1, Object.fromEntries(Array.from({ length: 9 }, (_, index) => [index, 1])))).toThrow(/eight/)
  expect(() => updateFigure(host, 'test', { replace: { ...mesh, morphs: { short: new Float32Array(8) } } })).toThrow(
    /morphs.short/,
  )
  live.close()
})
test('figures without targets still reject invalid morph weights', () => {
  const { host, draw, live } = setup()
  updateFigure(host, 'test', { replace: mesh })
  for (const weight of [NaN, Infinity, -Infinity]) expect(() => draw(1, { lift: weight })).toThrow(/finite/)
  const weights = Object.fromEntries(Array.from({ length: 9 }, (_, index) => [index, 1]))
  expect(() => draw(1, weights)).toThrow(/eight/)
  expect(() => draw(1, { ...weights, 0: 0 })).not.toThrow()
  live.close()
})
test('glTF targets keep their names and transform as vectors without translation', () => {
  const file = crate()
  const surface = file.source.meshes[0]!
  Object.assign(surface, { extras: { targetNames: ['rise'] } })
  Object.assign(file.source.nodes[0]!, { translation: [4, 5, 6], scale: [1, 1, 2] })
  Object.assign(surface.primitives[0]!, { targets: [{ POSITION: surface.primitives[0]!.attributes.NORMAL }] })
  const result = readGlb('morph.glb', glb(file))
  if (!result.ok) throw Error(result.problems[0]!.message)
  expect(result.value.meshes[0]!.morphs!.rise!.slice(0, 3)).toEqual(Float32Array.of(0, 0, 2))
})

test('Node and Bun agree on external cloud levels, masks, walk, morphs and flexion after seeking', () => {
  const file = new URL('./replay.ts', import.meta.url).href
  const script = "import {replayBytes} from '" + file + "'; process.stdout.write(replayBytes())"
  const data = replayBytes()
  expect(data.length).toBeGreaterThan(1000)
  const sample = (24 + 12 + 4) * 4
  expect(data.subarray(-sample)).toEqual(data.subarray(-3 * sample, -2 * sample))
  expect(data.subarray(-sample)).not.toEqual(data.subarray(-2 * sample, -sample))
  expect(execFileSync('node', ['--input-type=module', '-e', script])).toEqual(data)
})

for (const install of ['during build', 'after build']) {
  test(`a frozen engine can replace and clear secondary motion installed ${install}`, async () => {
    const { engine, draw, live } = setup()
    const events: string[] = []
    function provider(id: string): SecondaryMotion {
      return {
        id,
        step(figure) {
          events.push(`step ${id} ${figure.owner}`)
        },
        release(figure) {
          events.push(`release ${id} ${figure.owner}`)
        },
      }
    }
    if (install === 'during build')
      engine.add({ name: 'motion', build: (target) => setSecondaryMotion(target, provider('first')) })
    const { plan } = await engine.build()
    expect(Object.isFrozen(engine)).toBe(true)
    if (install === 'after build') setSecondaryMotion(engine, provider('first'))
    draw(1)
    setSecondaryMotion(engine, provider('second'))
    expect(events).toEqual(['step first 1', 'release first 1'])
    draw(2)
    setSecondaryMotion(engine, null)
    draw(3)
    expect(events).toEqual(['step first 1', 'release first 1', 'step second 1', 'release second 1'])
    live.close()
    plan.destroy()
  })
}

test('a provider steps once per drawn copy, preserves flexion indices and releases its copies', () => {
  const { engine, host, renderer, draw, live } = setup()
  const prepared = draws(host).get('test')!
  const particles: import('../../../src/index.ts').FigureCloth['particles'] = [
    { kind: 'flexion', joint: 1, gain: 0.5, direction: [1, 0, 0] },
    {
      kind: 'spring',
      parent: -1,
      pinned: true,
      position: [0, 0, 0],
      joints: [0, 0, 0, 0],
      weights: [1, 0, 0, 0],
      region: 'hair',
    },
    {
      kind: 'spring',
      parent: 1,
      pinned: false,
      position: [0, -1, 0],
      joints: [0, 0, 0, 0],
      weights: [1, 0, 0, 0],
      region: 'hair',
    },
  ]
  for (const part of prepared.parts)
    bindCloth(part, { particles, rig: prepared.rig!, order: [0, 1], attributes: new Float32Array(24) })
  const calls: number[] = [],
    released: number[] = []
  setSecondaryMotion(engine, {
    id: 'test',
    step(figure, bones, tick, offsets) {
      expect(figure.springs[1]!.parent).toBe(0)
      calls.push(figure.owner)
      bones[12] = bones[17] = -1
      offsets.set([tick, 2, 3], 3)
    },
    release(figure) {
      released.push(figure.owner)
    },
  })
  for (const batch of draw(7)) {
    const offsets = drawnCloth(batch)!.offsets
    expect(offsets[0]).toBe(0.5)
    expect(Array.from(offsets.slice(8, 12))).toEqual([7, 2, 3, 0])
  }
  const source = { matrices: [...pose.matrices, ...pose.matrices] }
  for (const owner of [1, 2]) drawFigure(renderer, 'test', source, { owner })
  expect(calls).toEqual([1, 2])
  draw(7)
  expect(calls).toEqual([1, 2, 1])
  draw(8)
  expect(released).toEqual([2])
  setSecondaryMotion(engine, null)
  expect(released).toEqual([2, 1])
  expect(drawnCloth(draw(9)[0]!)!.offsets[8]).toBe(0)
  live.close()
})

test('a stale remover cannot remove a later registration of the same deformer', () => {
  const { engine, draw, live } = setup()
  let calls = 0
  const effect: FigureDeformer = {
    ...bend,
    update() {
      calls++
    },
  }
  const first = addFigureDeformer(engine, effect)
  first()
  const second = addFigureDeformer(engine, effect)
  first()
  first()
  draw(1)
  expect(calls).toBe(1)
  second()
  draw(2)
  expect(calls).toBe(1)
  live.close()
})

test('live cloth records expire on replacement, unused frames and figure release exactly once', () => {
  const { host, draw, live } = setup()
  const released: string[] = []
  const cache = batchCache({
    gpu: { limits: { maxTextureSize: 128 } },
    texture(name: string) {
      return { write() {}, destroy: () => released.push(name) }
    },
  } as unknown as RenderOwner)
  const binding: FigureClothLattice = {
    attributes: lattice(3).attributes,
    particles: [{ kind: 'flexion', joint: 1, gain: 0.5, direction: [1, 0, 0] }],
  }
  function render(tick: number) {
    const cloth = drawnCloth(draw(tick, undefined, true)[0]!)!
    const attributes = cache.record('cloth', cloth.attributes)
    cache.record('offsets', cloth.offsets)
    cache.finish()
    return attributes
  }
  setFigureCloth(host, 'test', [binding, undefined])
  const first = render(1)
  expect(render(2)).toBe(first)
  expect(released).toEqual([])
  cache.finish()
  expect(released.splice(0).toSorted()).toEqual(['cloth', 'offsets'])
  expect(render(3)).not.toBe(first)
  setFigureCloth(host, 'test', [binding, undefined])
  expect(released.splice(0).toSorted()).toEqual(['cloth', 'offsets'])
  render(4)
  releaseFigure(host, 'test')
  expect(released.splice(0).toSorted()).toEqual(['cloth', 'offsets'])
  cache.destroy()
  live.close()
  expect(released).toEqual([])
})

function lattice(count: number): FigureClothLattice {
  const attributes = new Float32Array(count * 8)
  for (let i = 0; i < count; i++) attributes[8 * i + 4] = 1
  return {
    attributes,
    particles: [
      {
        kind: 'spring',
        region: 'hair',
        pinned: false,
        parent: -1,
        position: [0, 0, 0],
        joints: [0, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
    ],
  }
}
test('runtime cloth combines part-local rows, poses capsules and releases old copies on replacement and clear', () => {
  const { host, engine, renderer, live, draw } = setup()
  const first = lattice(3),
    second = lattice(1)
  first.order = [1, 0]
  const root = first.particles[0]!
  if (root.kind !== 'spring') throw Error('Expected a spring')
  first.particles.push({ ...root, parent: 0, depth: 1 })
  first.attributes[16] = 1
  second.colliders = [{ shape: 'capsule', joint: 0, offset3D: [1, 0, 0], tail3D: [1, 1, 0], radius: 0.1 }]
  const released: number[] = []
  const seen: import('../../../src/index.ts').SecondaryFigure[] = []
  setSecondaryMotion(engine, {
    id: 'runtime',
    step(figure) {
      seen.push(figure)
    },
    release(figure) {
      released.push(figure.owner)
    },
  })
  setFigureCloth(renderer, 'test', [first, second])
  const batches = draw(1)
  expect(drawnCloth(batches[0]!)!.attributes[0]).toBe(1)
  expect(drawnCloth(batches[1]!)!.attributes[0]).toBe(2)
  expect(second.attributes[0]).toBe(0)
  expect(seen[0]!.springs.map((s) => [s.parent, s.joints[0]])).toEqual([
    [-1, 1],
    [0, 1],
    [-1, 0],
  ])
  expect(seen[0]!.colliders).toEqual([
    { shape: 'capsule', offset3D: { x: 1, y: 0, z: 0 }, tail3D: { x: 1, y: 1, z: 0 }, radius: 0.1 },
  ])
  setFigureCloth(host, 'test', [undefined, second])
  expect(released).toEqual([1])
  expect(drawnCloth(draw(2)[0]!)).toBeUndefined()
  expect(seen[1]!.springs).toHaveLength(1)
  setFigureCloth(host, 'test')
  expect(released).toEqual([1, 1])
  expect(drawnCloth(draw(3)[1]!)).toBeUndefined()
  expect(seen[2]!.springs).toHaveLength(0)
  live.close()
})
test('invalid runtime lattices leave all parts and active copies intact', () => {
  const { host, engine, live, draw } = setup()
  const part = draws(host).get('test')!.parts[0]!
  const first = lattice(3),
    second = lattice(1)
  let releases = 0
  setSecondaryMotion(engine, {
    id: 'validation',
    step() {},
    release() {
      releases++
    },
  })
  setFigureCloth(host, 'test', [first, undefined])
  draw(0)
  const before = figureCloth(part)
  expect(() => setFigureCloth(host, 'absent')).toThrow(RangeError)
  expect(() => setFigureCloth(host, 'test', [first])).toThrow(RangeError)
  expect(() => setFigureCloth(host, 'test', [first, first])).toThrow(RangeError)
  for (const index of [-1, 1, 0.5, NaN]) {
    second.attributes[3] = index
    expect(() => setFigureCloth(host, 'test', [undefined, second])).toThrow(RangeError)
  }
  second.attributes[3] = 0
  second.particles = Array(128).fill(first.particles[0])
  expect(() => setFigureCloth(host, 'test', [first, second])).toThrow(RangeError)
  second.particles = [first.particles[0]!]
  for (const change of [{ depth: 2 }, { cap: -1 }, { normal: [0, 0, 0] }, { parent: 0 }])
    expect(() =>
      setFigureCloth(host, 'test', [
        undefined,
        { ...second, particles: [Object.assign({}, second.particles[0]!, change)] },
      ]),
    ).toThrow()
  second.colliders = [{ shape: 'capsule', radius: -1 } as JointCollider]
  expect(() => setFigureCloth(host, 'test', [undefined, second])).toThrow()
  expect(figureCloth(part)).toBe(before)
  expect(releases).toBe(0)
  const old = first.particles[0]!
  expect(clothParticleSchema.parse({ ...old, unknown: true })).toEqual(old)
  const root = { ...old, depth: 0, normal: [0, 1, 0] as [number, number, number], cap: 0 }
  expect(clothParticleSchema.parse(root)).toEqual(root)
  live.close()
})
