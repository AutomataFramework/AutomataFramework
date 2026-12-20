import { test, expect } from 'bun:test'
import {
  clipLayer3D,
  poseFigure3D,
  jointWorld3D,
  transform3D,
  compose3D,
  type PoseLayer3D,
} from '../../../src/scene.ts'
import { figure, root, wave, numbers } from '../../fixtures/pose-numbers/pose.ts'
import { matches } from '../../fixtures/pose-numbers/expected.ts'
import { glb } from '../../lib/glb.ts'
import { bendy } from '../../lib/figure-fixture.ts'

const bytes = glb(bendy())
const { rig, clips } = figure(bytes)
function pose(...layers: PoseLayer3D[]) {
  const matrices: number[] = []
  poseFigure3D(rig, layers, root, matrices)
  return matrices
}
const matrix = (values: number[], index: number) => new Float32Array(values.slice(index * 16, index * 16 + 16))
test('FIG-11 every bind point moves with the root', () => {
  const matrices = pose()
  for (const index of rig.joints.keys()) {
    const skin = matrix(matrices, index)
    expect(skin).toEqual(root)
    expect(transform3D(skin, { x: 1, y: 2, z: 3 })).toEqual({ x: 3, y: 2, z: 3, w: 1 })
  }
})
const lift: PoseLayer3D = (local, skeleton) => {
  const handIndex = skeleton.joints.findIndex((joint) => joint.name === 'handRight')
  local.positions[handIndex * 3 + 1] = local.positions[handIndex * 3 + 1]! + 1
}
const hand = (values: number[]) => jointWorld3D(rig, values, 'handRight', new Float32Array(16))
test('FIG-12 weighted Nod changes only the head, then a custom layer lifts the hand', () => {
  const nod = { ...wave, clip: 'Nod', weight: 0.5, mask: 'head' }
  const base = pose(clipLayer3D(clips, [wave]))
  const both = clipLayer3D(clips, [wave, nod])
  const layered = pose(both)
  expect(pose(clipLayer3D(clips, [wave, { ...nod, weight: 0 }]))).toEqual(base)
  for (const [index, joint] of rig.joints.entries()) {
    if (joint.name === 'head') expect(matrix(layered, index)[6]).toBeCloseTo(2)
    else expect(matrix(layered, index)).toEqual(matrix(base, index))
  }
  const lifted = pose(both, lift)
  expect(lifted.slice(0, 96)).toEqual(layered.slice(0, 96))
  const before = hand(layered),
    after = hand(lifted)
  for (const axis of [0, 1, 2]) expect(after[12 + axis]! - before[12 + axis]!).toBeCloseTo(before[4 + axis]!)
  expect(hand(pose())).toEqual(compose3D({ x: 3.5, y: 0.75, z: 0 }, undefined, { x: 0.5, y: 0.5, z: 0.5 }))
})
test('FIG-12 a spine mask includes descendants and excludes hips', () => {
  const masked = pose(clipLayer3D(clips, [{ ...wave, mask: 'spineLower' }]))
  expect(matrix(masked, 0)).toEqual(root)
  expect(matrix(masked, 5)).not.toEqual(root)
})
test('FIG-14 both runs match all 112 committed numbers', () => {
  expect(matches(numbers(bytes))).toBe(true)
  expect(matches(numbers(bytes))).toBe(true)
})
