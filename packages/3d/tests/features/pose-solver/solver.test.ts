import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import {
  createSimulationHost,
  newState,
  stepSecondOrder,
  secondOrderState,
  secondsFromTicks,
  type WorldQuery3D,
} from '@automataframework/core'
import {
  clipLayer,
  compose,
  createPoseSolver,
  giveFigures,
  jointWorld,
  pose,
  poseFigure,
  poseSolverLayer,
  spawnFigure,
  stepFigures,
  type PoseIntent,
  type PoseLayer,
  type Rig,
} from '../../../src/scene.ts'
import { figure, wave } from '../../fixtures/pose-numbers/pose.ts'
import { bendy, bendyFull } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { intent, ramp, angle, target3D, lift } from '../../fixtures/pose-numbers/ramp.ts'

const { rig, clips } = figure(glb(bendyFull()))
const root = compose({ x: 0, y: 1.25, z: 0 })
const air: WorldQuery3D = { ...ramp, ground: () => null }
function solve(input: PoseIntent = intent, query = ramp, skeleton: Rig = rig, hipDropMost = 0.2) {
  const state = createPoseSolver()
  const layer: PoseLayer = poseSolverLayer(input, query, state, { hipDropMost })
  const matrices: number[] = []
  for (let tick = 0; tick < 90; tick++) poseFigure(skeleton, [layer], root, matrices)
  const joint = (name: string) => jointWorld(skeleton, matrices, name, new Float32Array(16))
  return { state, layer, matrices, joint }
}
test('PHY-84 stepFigures accepts the layer and poseFigure can write into a fresh buffer', () => {
  const own = createSimulationHost()
  try {
    giveFigures(new Map([['hero', { id: 'hero', surface: 'mesh', model: 'body', rig, clips }]]), own)
    const layer: PoseLayer = poseSolverLayer(intent, ramp, createPoseSolver())
    const { world } = newState(
      {
        init(_, scene) {
          spawnFigure(scene, 'hero')
          return 0
        },
        update: (state) => state,
        draw() {},
      },
      { players: 1, seed: 1 },
      own,
    )
    stepFigures(world, () => [layer])
    const previous = Object.freeze(world.queryFirst(pose)!.get(pose)!.matrices)
    const next: number[] = []
    poseFigure(rig, [layer], root, next)
    expect(previous.length).toBe(rig.joints.length * 16)
    expect(next).not.toEqual(previous)
  } finally {
    own.destroy()
  }
})
test('PHY-85 plants, tilts and drops by the longer leg shortfall within the cap', () => {
  const { joint } = solve()
  const drop = 0.25 * Math.tan(angle)
  expect(joint('hips')[13]).toBeCloseTo(1.25 - drop, 5)
  for (const side of ['Left', 'Right']) {
    const foot = joint('foot' + side)
    expect(foot[13]).toBeCloseTo(-foot[12]! * Math.tan(angle), 3)
    expect(foot[4]! * 2).toBeCloseTo(Math.sin(angle), 4)
  }
  expect(joint('upperLegRight')[13]! - joint('footRight')[13]!).toBeGreaterThan(
    joint('upperLegLeft')[13]! - joint('footLeft')[13]!,
  )
  expect(solve(intent, ramp, rig, 0.03).joint('hips')[13]).toBeCloseTo(1.22, 4)
})
test('PHY-86 reaches, grips in world space and straightens at full stretch', () => {
  const hand = solve().joint('handRight')
  for (const [index, value] of [target3D.x, target3D.y, target3D.z].entries())
    expect(hand[12 + index]).toBeCloseTo(value, 3)
  expect(hand[0]).toBeCloseTo(0.5, 5)
  expect(hand[5]).toBeCloseTo(0.5, 5)
  const far = solve({ stance: 'stand', reach: { hand: 'right', target3D: { x: 0.625, y: 2.25, z: 10 } } }, air)
  expect(far.joint('handRight')[14]).toBeCloseTo(1, 5)
  expect(far.joint('lowerArmRight')[14]).toBeCloseTo(0.5, 5)
})
test('PHY-87 splits clamped yaw and pitch or gives the head the whole turn', () => {
  for (const skeleton of [rig, figure(glb(bendy())).rig]) {
    for (const vertical of [false, true]) {
      const { joint } = solve(
        {
          stance: 'stand',
          lookAt3D: vertical ? { x: 0, y: 100, z: 0.01 } : { x: 100, y: skeleton === rig ? 2.875 : 2.5, z: 0 },
        },
        air,
        skeleton,
      )
      const limit = ((vertical ? 40 : 70) * Math.PI) / 180
      const turn = (name: string) => Math.asin(joint(name)[vertical ? 9 : 8]! * 2)
      expect(turn('head')).toBeCloseTo(limit, 4)
      if (skeleton === rig) expect(turn('neck')).toBeCloseTo(limit * 0.4, 4)
    }
  }
})
test('PHY-88 walk advances by travel, clips survive outside chains, missing chains do nothing', () => {
  const walk = solve({ stance: 'walk' })
  expect(walk.state.phase).toBe(0)
  const before = walk.joint('footLeft')[14]
  poseFigure(rig, [walk.layer], compose({ x: 0.25, y: 1.25, z: 0 }), walk.matrices)
  expect(walk.state.phase).toBe(0.25)
  expect(walk.joint('footLeft')[14]).not.toBe(before)
  const simple = figure(glb(bendy()))
  const clip = clipLayer(simple.clips, [wave])
  for (const skeleton of [
    simple.rig,
    { joints: simple.rig.joints.map((joint, index) => Object.assign({}, joint, { name: String(index) })) },
  ]) {
    const state = createPoseSolver()
    const base: number[] = [],
      after: number[] = []
    poseFigure(skeleton, [clip], root, base)
    const layer = poseSolverLayer(intent, ramp, state)
    poseFigure(skeleton, [clip, layer], root, after)
    poseFigure(skeleton, [clip, layer], root, after)
    for (const [index, joint] of skeleton.joints.entries()) {
      const slice = (values: number[]) => values.slice(index * 16, index * 16 + 16)
      if (joint.name === 'head') expect(slice(after)).not.toEqual(slice(base))
      else expect(slice(after)).toEqual(slice(base))
    }
    expect(state.feet).toBeUndefined()
    expect(state.arms).toEqual({})
  }
})
test('PHY-85 ankle offset, maximum tilt and ground loss on a rig without hips', () => {
  const skeleton = { joints: rig.joints.map((joint) => (joint.name === 'hips' ? { ...joint, name: 'base' } : joint)) }
  const state = createPoseSolver()
  const query = {
    ...ramp,
    ground: ({ x, y, z }: { x: number; y: number; z: number }) => ({
      ...ramp.ground({ x, y, z }, 2)!,
      position3D: { x, y: 0, z },
      normal3D: { x: 0.8, y: 0.6, z: 0 },
    }),
  }
  const matrices: number[] = []
  const layer = poseSolverLayer({ stance: 'stand' }, query, state, { ankleHeight: 0.08 })
  for (let tick = 0; tick < 90; tick++) poseFigure(skeleton, [layer], root, matrices)
  const foot = jointWorld(skeleton, matrices, 'footLeft', new Float32Array(16))
  expect(foot[13]).toBeCloseTo(0.08, 4)
  expect(foot[4]! * 2).toBeCloseTo(0.5, 4)
  const before = Object.values(state.feet!)[0]!.value
  poseFigure(skeleton, [poseSolverLayer({ stance: 'stand' }, air, state)], root, matrices)
  const released = Object.values(state.feet!)[0]!
  expect(released.velocity).toBeLessThan(0)
  poseFigure(skeleton, [poseSolverLayer({ stance: 'stand' }, air, state)], root, matrices)
  expect(released.value).toBeLessThan(before)
  const rate = 2 * Math.PI * 4.7 * secondsFromTicks(1)
  expect(released.value).toBeCloseTo(before * (1 - rate * rate), 8)
})
test('PHY-88 standing on flat ground preserves the rest pose', () => {
  const flat = {
    ...ramp,
    ground: ({ x, y, z }: { x: number; y: number; z: number }) => ({
      ...ramp.ground({ x, y, z }, 2)!,
      position3D: { x, y: 0, z },
      normal3D: { x: 0, y: 1, z: 0 },
    }),
  }
  const rest: number[] = []
  poseFigure(rig, [], root, rest)
  expect(solve({ stance: 'stand' }, flat).matrices).toEqual(rest)
})
function run(save: boolean) {
  let state = createPoseSolver()
  const matrices: number[] = []
  const hash = createHash('sha256')
  let expectedLook = secondOrderState()
  let expectedReach = secondOrderState()
  let expectedPlant = secondOrderState()
  for (let tick = 0; tick < 300; tick++) {
    if (save && tick === 150) state = JSON.parse(JSON.stringify(state))
    const active = tick < 250
    poseFigure(
      rig,
      [poseSolverLayer(active ? { ...intent, stance: 'walk' } : { stance: 'stand' }, ramp, state)],
      compose({ x: 0, y: 1.25, z: tick / 100 }),
      matrices,
    )
    const seconds = secondsFromTicks(1)
    expectedLook = stepSecondOrder(
      expectedLook,
      active ? 1 : 0,
      { frequency: 3.5, dampingRatio: 0.85, initialResponse: 0.2 },
      seconds,
    )
    expectedReach = stepSecondOrder(expectedReach, active ? 1 : 0, { frequency: 4, dampingRatio: 0.9 }, seconds)
    expectedPlant = stepSecondOrder(expectedPlant, 1, { frequency: 4.7, dampingRatio: 1 }, seconds)
    expect(state.look).toEqual(expectedLook)
    expect(state.arms.right!.weight).toEqual(expectedReach)
    expect(state.arms.right!.grip).toEqual(expectedReach)
    for (const foot of Object.values(state.feet!)) expect(foot).toEqual(expectedPlant)
    hash.update(new Uint8Array(new Float32Array(matrices).buffer))
  }
  return { matrices, hash: hash.digest('hex'), state }
}
test('PHY-89 spring transitions, replay and JSON save preserve pose bits and hash', () => {
  const first = run(false)
  expect(run(false)).toEqual(first)
  expect(run(true)).toEqual(first)
})

test('PHY-91 the solver raises the wrist and gaze without moving either planted foot', () => {
  const solver = createPoseSolver()
  const matrices: number[] = []
  const joint = (name: string) => jointWorld(rig, matrices, name, new Float32Array(16))
  let tick = 0
  function advance(goal: number) {
    while (tick < goal) {
      const layer = poseSolverLayer(lift(++tick).pose, ramp, solver, { ankleHeight: 0.07 })
      poseFigure(rig, [layer], compose({ x: 0, y: 1.32, z: 0 }), matrices)
    }
    return {
      handHeight: joint('handRight')[13]!,
      facingUp: joint('head')[9]!,
      feet: ['footLeft', 'footRight'].map((name) => joint(name)[13]!),
    }
  }
  const start = advance(30)
  const end = advance(180)
  expect(end.handHeight - start.handHeight).toBeGreaterThan(1)
  expect(end.facingUp - start.facingUp).toBeGreaterThan(0.2)
  for (const [index, height] of start.feet.entries()) expect(end.feet[index]).toBeCloseTo(height, 2)
})

test('older pose saves take the previous target from each weight', () => {
  const state = createPoseSolver()
  const layer = poseSolverLayer(intent, ramp, state)
  poseFigure(rig, [layer], root, [])
  const weights = [state.look!, state.arms.right!.weight, state.arms.right!.grip, ...Object.values(state.feet!)]
  for (const weight of weights) Object.assign(weight, { value: 0.4, velocity: 0.2 })
  const restored = structuredClone(state)
  for (const weight of weights) delete weight.previousTarget
  for (const weight of [
    restored.look!,
    restored.arms.right!.weight,
    restored.arms.right!.grip,
    ...Object.values(restored.feet!),
  ])
    weight.previousTarget = weight.value
  poseFigure(rig, [layer], root, [])
  poseFigure(rig, [poseSolverLayer(intent, ramp, restored)], root, [])
  expect(state).toEqual(restored)
})
