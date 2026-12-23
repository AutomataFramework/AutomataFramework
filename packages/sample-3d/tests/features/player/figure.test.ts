import { test, expect, afterAll } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { contentSet, createEngine, createSimulation, newState, provide, release, step } from '@automataframework/core'
import {
  clips3D,
  figureModelProblems3D,
  humanoidBoneNames3D,
  jointWorld3D,
  pose3D,
  type FigureFile3D,
} from '@automataframework/3d/scene'
import { bakeModel3D, bakeProblems3D } from '@automataframework/3d/bake'
import { placeBody3D, worldQuery3D } from '@automataframework/physics'
import { loadYard } from '../../fixtures/figure.ts'
import { makeAssets } from '../../../make-assets.ts'
import { harbour } from '../../../src/features/world/harbour.ts'
import { animateKeeper } from '../../../src/features/player/figure.ts'
import { check } from '../../../../tools/src/export/check.ts'

const cwd = join(import.meta.dirname, '../../..')
const read = (path: string) => readFileSync(join(cwd, 'public', path))
makeAssets(undefined, bakeModel3D)
const { own, content, figures, game } = await loadYard(async (path) => read(path))
afterAll(() => release(own))
const { rig, clips } = figures.get('keeper')!
const { plan } = await createEngine().build()
const start = { players: 1, seed: 17 }
function joint(state: ReturnType<typeof newState>, name: string) {
  const pose = state.world.queryFirst(pose3D)!.get(pose3D)!
  return jointWorld3D(rig, pose.matrices, name, new Float32Array(16))
}

test('G3D-10 check the keeper model, bake and landmarks', async () => {
  expect(await check.run({}, { cwd, env: {}, say: () => {} })).toEqual({ ok: true, value: null })
  expect(figureModelProblems3D({ ...content, readModelBytes: read })).toEqual([])
  const file = content.files.keeper as FigureFile3D
  expect(
    bakeProblems3D('keeper.glb', read('models/keeper.glb'), read('models/keeper.splat.glb'), {
      ...file.bake,
      names: { names: file.rig.names },
    }),
  ).toEqual([])
  expect(rig.joints).toHaveLength(63)
  const landmarks = [...new Set(Object.values(humanoidBoneNames3D))]
  expect(landmarks).toHaveLength(22)
  expect(rig.joints.map((item) => item.name)).toEqual(expect.arrayContaining(landmarks))
  expect([...clips.keys()]).toEqual(['idle', 'walk', 'wave'])
})

function run(walking: boolean) {
  let state = newState(game, start)
  const samples = []
  for (let tick = 1; tick <= 45; tick++) {
    state = step(game, state, [{ down: [], sticks: { move: [0, walking ? -1 : 0] } }])
    if (![10, 25, 45].includes(tick)) continue
    const entity = state.world.queryFirst(pose3D)!
    expect(entity.get(clips3D)!.layers[1]!.weight).toBe(walking ? 1 : 0)
    samples.push({ head: joint(state, 'head').slice(0, 12), matrices: [...entity.get(pose3D)!.matrices] })
  }
  return samples
}

test('G3D-11 walk leaves the idle head track alone and three poses repeat', () =>
  provide(own, () => {
    const head = rig.joints.findIndex((item) => item.name === 'head')
    expect(clips.get('walk')!.tracks.some((track) => track.joint === head)).toBe(false)
    expect(clips.get('idle')!.tracks.some((track) => track.joint === head)).toBe(true)
    const walk = run(true)
    expect(run(true)).toEqual(walk)
    expect(walk.map((sample) => sample.head)).toEqual(run(false).map((sample) => sample.head))
    expect(walk[0]!.head).not.toEqual(walk[1]!.head)
  }))

test('G3D-12 plant across adjacent stairs, reach the quay post and limit head yaw', () =>
  provide(own, () => {
    const state = newState(game, start)
    const { capsule, solver } = state.game
    using simulation = createSimulation(plan, contentSet(own), start)
    const scene = harbour(simulation).scene
    const object = (id: string) => scene.objects.find((item) => item.id === id)!.world
    const flight = object('flight')
    capsule.facing3D = { x: 1, y: 0, z: 0 }
    placeBody3D('keeper', { x: flight[12]!, y: 1.5, z: flight[14]! - 0.75 })
    for (let tick = 0; tick < 90; tick++) animateKeeper(state.world, capsule, solver, false)
    const heights = ['footLeft', 'footRight'].map((name) => {
      const foot = joint(state, name)
      const hit = worldQuery3D().ground({ x: foot[12]!, y: 1, z: foot[14]! }, 2, { skip: ['keeper'] })!
      expect(Math.abs(foot[13]! - hit.position3D.y)).toBeLessThan(0.02)
      return Math.round(hit.position3D.y * 100)
    })
    expect(heights.toSorted()).toEqual([20, 40])
    capsule.facing3D = { x: 0, y: 0, z: 1 }
    for (let tick = 0; tick < 60; tick++) animateKeeper(state.world, capsule, solver, false)
    const idle = joint(state, 'head')
    const post = object('post-quay')
    const target3D = { x: post[12]!, y: post[13]!, z: post[14]! }
    placeBody3D('keeper', { x: target3D.x - 0.43, y: 1.1, z: target3D.z - 0.18 })
    for (let tick = 0; tick < 120; tick++)
      animateKeeper(state.world, capsule, solver, false, {
        reach: { hand: 'right', target3D },
        lookAt3D: { x: 6, y: 1, z: -2 },
      })
    const hand = joint(state, 'handRight')
    expect(Math.hypot(hand[12]! - target3D.x, hand[13]! - target3D.y, hand[14]! - target3D.z)).toBeLessThan(0.05)
    const head = joint(state, 'head')
    // The look limit is relative to the animated head, including its idle nod.
    const direction = (axis: number) =>
      idle[axis]! * head[8]! + idle[axis + 1]! * head[9]! + idle[axis + 2]! * head[10]!
    const yaw = (Math.atan2(direction(0), direction(8)) * 180) / Math.PI
    expect(yaw).toBeGreaterThan(69)
    expect(yaw).toBeLessThanOrEqual(70.01)
  }))
