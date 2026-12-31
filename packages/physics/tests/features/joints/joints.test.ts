import { expect, test } from 'bun:test'
import { compose } from '@automataframework/3d/scene'
import {
  addBody3D,
  addJoint3D,
  removeJoint3D,
  loadPhysics3D,
  jointSchema3D,
  ragdollBones,
  startRagdoll3D,
  readRagdoll3D,
} from '../../../src/index.ts'
import { liveWorld, saveWorld } from '../../../src/world/world.ts'
import { RevoluteImpulseJoint } from '../../../src/world/engine.ts'
import { emptyWorld, point } from '../../lib/physics.ts'

const engine = await loadPhysics3D()
const ends = { from: 'arm', to: 'hand', anchorFrom3D: point(0.5), anchorTo3D: point(-0.5) }
const hinge = { ...ends, type: 'hinge', axis3D: point(1), limits: { min: -45, max: 90 } } as const

test('only hinges accept limits and all joint descriptions are strict', () => {
  expect(jointSchema3D.parse(hinge)).toEqual(hinge)
  for (const type of ['ball', 'fixed'] as const) {
    const joint = { type, ...ends }
    expect(jointSchema3D.parse(joint)).toEqual(joint)
    expect(jointSchema3D.safeParse({ ...joint, limits: hinge.limits }).success).toBe(false)
  }
})

test('a hinge uses radians and removing it invalidates the cached save', () => {
  const { own } = emptyWorld(engine)
  try {
    const live = liveWorld(own)
    for (const [index, id] of ['arm', 'hand'].entries())
      addBody3D(own, id, { type: 'rigidbody', shapes: [{ shape: 'sphere', radius: 0.2 }] }, point(index))
    const before = saveWorld(own)
    const handle = addJoint3D(live, hinge)
    const joint = live.world.getImpulseJoint(handle)
    if (!(joint instanceof RevoluteImpulseJoint)) throw Error('Missing hinge')
    expect(joint.limitsMin()).toBeCloseTo(-Math.PI / 4)
    expect(joint.limitsMax()).toBeCloseTo(Math.PI / 2)
    const connected = saveWorld(own)
    expect(connected.snapshot).not.toBe(before.snapshot)
    removeJoint3D(live, handle)
    expect(live.world.impulseJoints.len()).toBe(0)
    expect(saveWorld(own).snapshot).not.toBe(connected.snapshot)
    expect(() => addJoint3D(own, { ...hinge, axis3D: point(0) })).toThrow('axis')
  } finally {
    own.destroy()
  }
})

test('rest lengths, human landmarks and skipped ancestors determine the ragdoll', () => {
  const names = ['hips', 'thigh_l', 'calf_l', 'foot_l', 'lowerArmRight']
  const rotation = { ...point(0), w: 1 }
  const joints = names.map((name, index) => ({
    name,
    parent: index - 1,
    position3D: point(-index / 10),
    rotation3D: rotation,
    scale3D: { x: 1, y: 1, z: 1 },
    bind: compose(point(0)),
    inverseBind: compose(point(0)),
  }))
  const bones = ragdollBones({ joints }, ['hips', 'calf_l', 'foot_l', 'lowerArmRight'])
  expect(bones[1]).toMatchObject({ parent: 'hips', shape: { shape: 'capsule', height: 0.3 }, joint: { type: 'hinge' } })
  expect(bones[2]?.joint?.type).toBe('ball')
  expect(bones[3]?.joint?.type).toBe('hinge')
  const { own } = emptyWorld(engine)
  try {
    const pose = names.map((bone, index) => ({ bone, position3D: point(index), rotation }))
    expect(() => startRagdoll3D(own, 'hero', bones, pose.slice(0, 3))).toThrow('pose')
    expect(liveWorld(own).bodies.size).toBe(0)
    startRagdoll3D(own, 'hero', bones, pose)
    expect(readRagdoll3D(own, 'hero').map(({ bone }) => bone)).toEqual(bones.map(({ bone }) => bone))
  } finally {
    own.destroy()
  }
})
