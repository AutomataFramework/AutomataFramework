import { test, expect, afterAll } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { contentSet, createEngine, createSimulation, newState, simulationOf, step } from '@automataframework/core'
import {
  clips as clipComponent,
  figureModelProblems,
  humanoidBoneNames,
  spawnFigure,
  playClip3D,
  jointWorld,
  pose as poseComponent,
  type FigureFile,
} from '@automataframework/3d/scene'
import { bakeModel, bakeProblems } from '@automataframework/3d/bake'
import {
  type FloatingCapsule3D,
  placeBody3D,
  worldQuery3D,
  bodyVelocity3D,
  capsuleFeet,
  setBodyVelocity3D,
  movement3D,
} from '@automataframework/physics'
import { syncCapsuleFigure } from '@automataframework/worlds/play'
import { loadYard } from '../../fixtures/figure.ts'
import { makeAssets } from '../../../make-assets.ts'
import { harbour } from '../../../src/features/world/harbour.ts'
import { animateKeeper } from '../../../src/features/player/figure.ts'
import { check } from '@automataframework/tools'

const cwd = join(import.meta.dirname, '../../..')
const read = (path: string) => readFileSync(join(cwd, 'public', path))
makeAssets(undefined, bakeModel)
const { own, content, figures, game } = await loadYard(async (path) => read(path))
afterAll(() => own.destroy())
const { rig, clips } = figures.get('keeper')!
const { plan } = await createEngine().build()
const walkSpeed = movement3D(content.files.movement).movement.speed
const start = { players: 1, seed: 17 }
function joint(state: ReturnType<typeof newState>, name: string) {
  const pose = state.world.queryFirst(poseComponent)!.get(poseComponent)!
  return jointWorld(rig, pose.matrices, name, new Float32Array(16))
}

test('G3D-10 check the keeper model, bake and landmarks', async () => {
  expect(await check.run({}, { cwd, env: {}, say: () => {} })).toEqual({ ok: true, value: null })
  expect(figureModelProblems({ ...content, readModelBytes: read })).toEqual([])
  const file = content.files.keeper as FigureFile
  expect(
    bakeProblems('keeper.glb', read('models/keeper.glb'), read('models/keeper.splat.glb'), {
      ...file.bake,
      names: { names: file.rig.names },
    }),
  ).toEqual([])
  expect(rig.joints).toHaveLength(63)
  const landmarks = [...new Set(Object.values(humanoidBoneNames))]
  expect(landmarks).toHaveLength(22)
  expect(rig.joints.map((item) => item.name)).toEqual(expect.arrayContaining(landmarks))
  expect([...clips.keys()]).toEqual(['idle', 'walk', 'wave'])
})

function run(walking: boolean) {
  let state = newState(game, start, own)
  const samples = []
  for (let tick = 1; tick <= 45; tick++) {
    state = step(game, state, [{ down: [], sticks: { move: [0, walking ? -1 : 0] } }])
    if (![10, 25, 45].includes(tick)) continue
    const entity = state.world.queryFirst(poseComponent)!
    const { x, z } = bodyVelocity3D(own, 'keeper')
    const weight = entity.get(clipComponent)!.layers[1]!.weight
    expect(weight).toBeCloseTo(Math.sqrt(x * x + z * z) / walkSpeed)
    if (walking) expect(weight).toBeGreaterThan(0)
    else expect(weight).toBe(0)
    samples.push({ head: joint(state, 'head').slice(0, 12), matrices: [...entity.get(poseComponent)!.matrices] })
  }
  return samples
}

test('G3D-11 walk leaves the idle head track alone and three poses repeat', () => {
  const head = rig.joints.findIndex((item) => item.name === 'head')
  expect(clips.get('walk')!.tracks.some((track) => track.joint === head)).toBe(false)
  expect(clips.get('idle')!.tracks.some((track) => track.joint === head)).toBe(true)
  const walk = run(true)
  expect(run(true)).toEqual(walk)
  expect(walk.map((sample) => sample.head)).toEqual(run(false).map((sample) => sample.head))
  expect(walk[0]!.head).not.toEqual(walk[1]!.head)
})

test('G3D-12 plant across adjacent stairs, reach the quay post and limit head yaw', () => {
  const state = newState(game, start, own)
  const capsule = structuredClone(state.game.capsule!) as FloatingCapsule3D
  const active = simulationOf(own)!
  using simulation = createSimulation(plan, contentSet(own), start)
  const scene = harbour(simulation).scene
  const object = (id: string) => scene.objects.find((item) => item.id === id)!.world
  const flight = object('flight')
  capsule.facing3D = { x: 1, y: 0, z: 0 }
  placeBody3D(own, 'keeper', { x: flight[12]!, y: 1.5, z: flight[14]! - 0.75 })
  for (let tick = 0; tick < 90; tick++) animateKeeper(active, capsule, false, walkSpeed)
  const heights = ['footLeft', 'footRight'].map((name) => {
    const foot = joint(state, name)
    const hit = worldQuery3D(own).ground({ x: foot[12]!, y: 1, z: foot[14]! }, 2, { skip: ['keeper'] })!
    expect(Math.abs(foot[13]! - hit.position3D.y)).toBeLessThan(0.02)
    return Math.round(hit.position3D.y * 100)
  })
  expect(heights.toSorted()).toEqual([20, 40])
  capsule.facing3D = { x: 0, y: 0, z: 1 }
  for (let tick = 0; tick < 60; tick++) animateKeeper(active, capsule, false, walkSpeed)
  const idle = joint(state, 'head')
  const post = object('post-quay')
  const target3D = { x: post[12]!, y: post[13]!, z: post[14]! }
  placeBody3D(own, 'keeper', { x: target3D.x - 0.43, y: 1.1, z: target3D.z - 0.18 })
  for (let tick = 0; tick < 120; tick++)
    animateKeeper(active, capsule, false, walkSpeed, {
      reach: { hand: 'right', target3D },
      lookAt3D: { x: 6, y: 1, z: -2 },
    })
  const hand = joint(state, 'handRight')
  expect(Math.hypot(hand[12]! - target3D.x, hand[13]! - target3D.y, hand[14]! - target3D.z)).toBeLessThan(0.05)
  const head = joint(state, 'head')
  // The look limit is relative to the animated head, including its idle nod.
  const direction = (axis: number) => idle[axis]! * head[8]! + idle[axis + 1]! * head[9]! + idle[axis + 2]! * head[10]!
  const yaw = (Math.atan2(direction(0), direction(8)) * 180) / Math.PI
  expect(yaw).toBeGreaterThan(69)
  expect(yaw).toBeLessThanOrEqual(70.01)
})

test('capsule figures blend planar speed, respect hip limits and skip their own body', () => {
  const state = newState(game, start, own)
  const simulation = simulationOf(own)!
  const capsule = structuredClone(state.game.capsule!) as FloatingCapsule3D
  const entity = state.world.queryFirst(poseComponent)!
  const pose = entity.get(poseComponent)!
  const { layers } = entity.get(clipComponent)!
  const other = spawnFigure(state.world, 'keeper')
  playClip3D(state.world, other, 'idle')
  const feet = capsuleFeet(simulation, capsule)
  for (const share of [0, 0.25, 0.5, 0.75, 1, 1.5]) {
    setBodyVelocity3D(simulation, capsule.id, { x: 3 * share, y: 7, z: 4 * share })
    syncCapsuleFigure(simulation, entity, capsule)
    expect(layers[1]!.weight).toBe(Math.min(share, 1))
  }
  expect(other.get(clipComponent)!.layers[0]!.ticks).toBe(0)
  expect(pose.root[12]).toBeCloseTo(feet.x)
  expect(pose.root[13]).toBeCloseTo(feet.y + 0.95)
  expect(pose.root[14]).toBeCloseTo(feet.z)
  const options = { walkLayer: 2, walkSpeed: 15, hipLow: 0.4, hipHigh: 0.8 }
  syncCapsuleFigure(simulation, entity, capsule, options)
  expect(layers[1]!.weight).toBe(1)
  expect(layers[2]!.weight).toBeCloseTo(0.5)
  expect(pose.root[13]).toBeCloseTo(feet.y + 0.8)
  pose.intent = { reach: { hand: 'right', target3D: feet } }
  syncCapsuleFigure(simulation, entity, capsule, options)
  expect(pose.root[13]).toBeCloseTo(feet.y + 0.4)

  placeBody3D(simulation, capsule.id, { x: 0, y: 100, z: 0 })
  expect(worldQuery3D(simulation).ground({ x: 0, y: 100, z: 0 }, 1)?.body).toBe(capsule.id)
  delete pose.solver
  delete pose.intent
  syncCapsuleFigure(simulation, entity, capsule)
  expect(Object.keys(entity.get(poseComponent)!.solver!.plants!)).toHaveLength(0)
})
