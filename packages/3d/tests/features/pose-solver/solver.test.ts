import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import {
  createContext,
  newState,
  provide,
  release,
  springToward,
  ticksPerSecond,
  type WorldQuery3D,
} from '@automataframework/core'
import {
  clipLayer3D,
  compose3D,
  createPoseSolver3D,
  giveFigures3D,
  jointWorld3D,
  pose3D,
  poseFigure3D,
  poseSolverLayer3D,
  spawnFigure3D,
  stepFigures3D,
  type PoseIntent3D,
  type PoseLayer3D,
  type Rig3D,
} from '../../../src/scene.ts'
import { figure, wave } from '../../fixtures/pose-numbers/pose.ts'
import { bendy, bendyFull } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { intent, ramp, angle, target3D, lift } from '../../fixtures/pose-numbers/ramp.ts'

const { rig, clips } = figure(glb(bendyFull()))
const root = compose3D({ x: 0, y: 1.25, z: 0 })
const air: WorldQuery3D = { ...ramp, ground: () => null }
function solve(input: PoseIntent3D = intent, query = ramp, skeleton: Rig3D = rig, hipDropMost = 0.2) {
  const state = createPoseSolver3D()
  const layer: PoseLayer3D = poseSolverLayer3D(input, query, state, { hipDropMost })
  const matrices: number[] = []
  for (let tick = 0; tick < 90; tick++) poseFigure3D(skeleton, [layer], root, matrices)
  const joint = (name: string) => jointWorld3D(skeleton, matrices, name, new Float32Array(16))
  return { state, layer, matrices, joint }
}
test('PHY-84 stepFigures3D accepts the layer and poseFigure3D can write into a fresh buffer', () => {
  const own = createContext()
  try {
    giveFigures3D(new Map([['hero', { id: 'hero', surface: 'mesh', model: 'body', rig, clips }]]), own)
    provide(own, () => {
      const layer: PoseLayer3D = poseSolverLayer3D(intent, ramp, createPoseSolver3D())
      const { world } = newState(
        {
          init(_, scene) {
            spawnFigure3D(scene, 'hero')
            return 0
          },
          update: (state) => state,
          draw() {},
        },
        { players: 1, seed: 1 },
      )
      stepFigures3D(world, () => [layer])
      const previous = Object.freeze(world.queryFirst(pose3D)!.get(pose3D)!.matrices)
      const next: number[] = []
      poseFigure3D(rig, [layer], root, next)
      expect(previous.length).toBe(rig.joints.length * 16)
      expect(next).not.toEqual(previous)
    })
  } finally {
    release(own)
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
  poseFigure3D(rig, [walk.layer], compose3D({ x: 0.25, y: 1.25, z: 0 }), walk.matrices)
  expect(walk.state.phase).toBe(0.25)
  expect(walk.joint('footLeft')[14]).not.toBe(before)
  const simple = figure(glb(bendy()))
  const clip = clipLayer3D(simple.clips, [wave])
  for (const skeleton of [
    simple.rig,
    { joints: simple.rig.joints.map((joint, index) => Object.assign({}, joint, { name: String(index) })) },
  ]) {
    const state = createPoseSolver3D()
    const base: number[] = [],
      after: number[] = []
    poseFigure3D(skeleton, [clip], root, base)
    poseFigure3D(skeleton, [clip, poseSolverLayer3D(intent, ramp, state)], root, after)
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
  const state = createPoseSolver3D()
  const query = {
    ...ramp,
    ground: ({ x, y, z }: { x: number; y: number; z: number }) => ({
      ...ramp.ground({ x, y, z }, 2)!,
      position3D: { x, y: 0, z },
      normal3D: { x: 0.8, y: 0.6, z: 0 },
    }),
  }
  const matrices: number[] = []
  const layer = poseSolverLayer3D({ stance: 'stand' }, query, state, { ankleHeight: 0.08 })
  for (let tick = 0; tick < 90; tick++) poseFigure3D(skeleton, [layer], root, matrices)
  const foot = jointWorld3D(skeleton, matrices, 'footLeft', new Float32Array(16))
  expect(foot[13]).toBeCloseTo(0.08, 4)
  expect(foot[4]! * 2).toBeCloseTo(0.5, 4)
  const before = Object.values(state.feet!)[0]!.value
  poseFigure3D(skeleton, [poseSolverLayer3D({ stance: 'stand' }, air, state)], root, matrices)
  const after = Object.values(state.feet!)[0]!.value
  expect(after).toBeLessThan(before)
  expect(after).toBeGreaterThan(0.8)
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
  poseFigure3D(rig, [], root, rest)
  expect(solve({ stance: 'stand' }, flat).matrices).toEqual(rest)
})
function run(save: boolean) {
  let state = createPoseSolver3D()
  const matrices: number[] = []
  const hash = createHash('sha256')
  const expected = { value: 0, velocity: 0 }
  for (let tick = 0; tick < 300; tick++) {
    if (save && tick === 150) state = JSON.parse(JSON.stringify(state))
    const active = tick < 250
    poseFigure3D(
      rig,
      [poseSolverLayer3D(active ? { ...intent, stance: 'walk' } : { stance: 'stand' }, ramp, state)],
      compose3D({ x: 0, y: 1.25, z: tick / 100 }),
      matrices,
    )
    springToward(expected, active ? 1 : 0, { speed: 3, bounce: 0 }, 1 / ticksPerSecond)
    expect(state.look).toEqual(expected)
    expect(state.arms.right!.weight).toEqual(expected)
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
  const solver = createPoseSolver3D()
  const matrices: number[] = []
  const joint = (name: string) => jointWorld3D(rig, matrices, name, new Float32Array(16))
  let tick = 0
  function advance(goal: number) {
    while (tick < goal) {
      const layer = poseSolverLayer3D(lift(++tick).pose, ramp, solver, { ankleHeight: 0.07 })
      poseFigure3D(rig, [layer], compose3D({ x: 0, y: 1.32, z: 0 }), matrices)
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
