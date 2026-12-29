import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  setSecondaryMotion,
  boneRows,
  type FigureCloth,
  type Geometry,
  type JointCollider,
  type SecondaryFigure,
} from '@automataframework/3d'
import { boneNames, readGlb, readRig } from '@automataframework/3d/scene'
import { createEngine, createSimulationHost } from '@automataframework/core'
import { Line3, Vector3 } from 'three/webgpu'
import { automataBase } from '../../base-figures/src/index.ts'
import { appearance, authorFigure, defaultAppearance } from '../../characters/src/author.ts'
import { files } from '../../characters/tests/files.ts'
import { matrices } from '../../characters/tests/poses.ts'
import { fixtureRenderer } from '../../3d/tests/lib/renderer.ts'
import { bindCloth } from '../../3d/src/figure-draw/cloth/binding.ts'
import { beginDeformation } from '../../3d/src/figure-draw/deform/deformers.ts'
import { stepSecondary } from '../../3d/src/figure-draw/deform/secondary.ts'
import { secondaryRows } from '../../3d/src/draw/figure.ts'
import { provider } from '../src/provider.ts'
import { poseBodyColliders } from '../src/colliders.ts'
import { skinned } from '../src/chains/proxies.ts'

async function prepare(id: string) {
  const recipe = automataBase.some((base) => base.id === id)
    ? defaultAppearance(id)
    : appearance(
        JSON.parse(
          readFileSync(new URL('../../examples-3d/figure/public/content/' + id + '.json', import.meta.url), 'utf8'),
        ),
      )
  const made = await authorFigure(recipe.base, recipe, files)
  if (!made.ok) throw Error(made.problems[0]!.message)
  const model = readGlb(id, made.value.bytes)
  if (!model.ok) throw Error(model.problems[0]!.message)
  const result = readRig(model.value, id, boneNames('own'))
  if (!result.ok) throw Error(result.problems[0]!.message)
  const rig = result.value
  const { automataCloth: particles, automataClothColliders: colliders } = model.value.source.extras as {
    automataCloth: FigureCloth['particles']
    automataClothColliders: JointCollider[]
  }
  const order = rig.joints.map((_, index) => index)
  const surface = {} as Geometry
  bindCloth(surface, { particles, colliders, order, rig, attributes: new Float32Array(8) })
  return { parts: [surface], rig, order, layerMask: 1, particles, colliders }
}

test('the public Keeper hair binding swings and settles when the neck turns', async () => {
  const prepared = await prepare('keeper')
  const { rig, order, particles } = prepared
  const engine = createEngine(),
    renderer = fixtureRenderer(createSimulationHost())
  setSecondaryMotion(engine, {
    id: 'cloth',
    ...provider(
      undefined,
      () => 0,
      () => {},
    ),
  })
  const rest = matrices({ rig }, ['neck_01', 1, 0])
  const turned = matrices({ rig }, ['neck_01', 1, 30])
  const hair = particles.flatMap((node, index) =>
    node.kind === 'spring' && node.region === 'hair' && !node.pinned ? [index * 4] : [],
  )
  expect(hair.length).toBeGreaterThan(0)
  function draw(tick: number) {
    beginDeformation(engine, renderer, tick)
    const rows = boneRows(order, tick === 0 ? rest : turned)
    stepSecondary(renderer, prepared, 1, rows)
    const offsets = secondaryRows.get(rows)!
    expect(offsets.every(Number.isFinite)).toBe(true)
    return hair.flatMap((index) => Array.from(offsets.subarray(index, index + 3)))
  }
  const initial = draw(0)
  expect(initial.every((value) => value === 0)).toBe(true)
  expect(draw(0)).toEqual(initial)
  const first = draw(1)
  expect(draw(1)).toEqual(first)
  for (let tick = 2; tick < 90; tick++) draw(tick)
  const settled = draw(90)
  const difference = (frame: number[]) => Math.max(...frame.map((value, index) => Math.abs(value - settled[index]!)))
  expect(difference(first)).toBeGreaterThan(0.001)
  expect(difference(draw(91))).toBeLessThan(0.0001)
}, 60000)

for (const id of ['keeper', 'watchman', ...automataBase.map((base) => base.id)])
  test(
    id + ' rests outside body capsules and clears them in a gust',
    async () => {
      const prepared = await prepare(id)
      const { rig, order, colliders } = prepared
      expect(colliders).toHaveLength(13)
      const engine = createEngine()
      const renderer = fixtureRenderer(createSimulationHost())
      const motion = provider(
        undefined,
        (tick) => (tick < 30 ? 1200 : -1200),
        () => {},
      )
      const rest = matrices({ rig }, ['neck_01', 1, 0])
      const turned = matrices({ rig }, ['neck_01', 1, 30])
      let frames = 0
      setSecondaryMotion(engine, {
        ...motion,
        id: 'cloth',
        step(figure, bones, tick, offsets) {
          motion.step(figure, bones, tick, offsets)
          expect(figure.bodyColliders).toHaveLength(13)
          expect(figure.springs.length).toBeGreaterThan(0)
          if (tick === 0) expect(offsets.every((value) => value === 0)).toBe(true)
          const points = figure.springs.map((spring, index) => {
            const point = new Vector3()
            skinned(bones, spring, point)
            return point.add(new Vector3().fromArray(offsets, index * 3))
          })
          for (const capsule of poseBodyColliders(figure, bones)) {
            if (capsule.shape !== 'capsule') throw Error('Expected a body capsule')
            const axis = new Line3(new Vector3().copy(capsule.offset3D!), new Vector3().copy(capsule.tail3D))
            const gaps = points.map((point) => {
              const nearest = axis.distanceSq() ? axis.closestPointToPoint(point, true, new Vector3()) : axis.start
              return point.distanceTo(nearest) - capsule.radius
            })
            expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0)
          }
          frames++
        },
      })
      for (let tick = 0; tick < 60; tick++) {
        beginDeformation(engine, renderer, tick)
        stepSecondary(renderer, prepared, 1, boneRows(order, tick ? turned : rest))
      }
      expect(frames).toBe(60)
    },
    60000,
  )

test('a drawn copy remaps rig joints once and drops capsules without a bone row', () => {
  const engine = createEngine()
  const renderer = fixtureRenderer(createSimulationHost())
  const surface = {} as Geometry
  const rig = { joints: [] }
  const order = [2, 0]
  const colliders: JointCollider[] = [0, 1, 2].map((joint) => ({
    shape: 'capsule',
    joint,
    radius: 1,
    offset3D: [0, 0, 0],
    tail3D: [0, 1, 0],
  }))
  bindCloth(surface, { particles: [], colliders, rig, order, attributes: new Float32Array() })
  const prepared = { parts: [surface], rig, order, layerMask: 1 }
  const copies: SecondaryFigure['bodyColliders'][] = []
  setSecondaryMotion(engine, { id: 'test', release() {}, step: (figure) => copies.push(figure.bodyColliders) })
  for (const tick of [0, 1]) {
    beginDeformation(engine, renderer, tick)
    stepSecondary(renderer, prepared, 1, new Float32Array(24))
  }
  expect(copies[0]?.map(({ joint }) => joint)).toEqual([1, 0])
  expect(copies[1]).toBe(copies[0])
})
