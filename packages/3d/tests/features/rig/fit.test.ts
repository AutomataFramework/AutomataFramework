import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { expect, test } from 'bun:test'
import { alignRigs, fitPose, compose, poseFigure, jointWorld, type RigJoint } from '../../../src/scene.ts'
import { invert3D } from '../../../src/geometry/matrix.ts'
import { at } from '../animation/fixture.ts'
import { poseResults } from './poses.ts'
import { template } from './templates.ts'

test('1,000 poses round trip through both default rigs within a tenth of a degree in Node and Bun', async () => {
  const node = JSON.parse(execFileSync('node', [join(import.meta.dirname, 'templates.ts')], { encoding: 'utf8' }))
  const result = await poseResults(template('boy'), template('girl'))
  expect(result.hash).toBe('5080b298056f490706c6351ad6609456f347efb42242275e67eec62be4fe99de')
  expect(node.hash).toBe(result.hash)
  expect(result.maximum).toBeLessThan(0.1)
  expect(node.maximum).toBeLessThan(0.1)
}, 30000)

function arms(out: boolean, forward = 0) {
  const joints: RigJoint[] = []
  const height = out ? 2 : 1
  function add(name: string, parent: number, x: number, y: number, z = 0) {
    const position3D = at(x, y, z)
    const base = joints[parent]?.bind
    const bind = compose(at(x + (base?.[12] ?? 0), y + (base?.[13] ?? 0), z))
    joints.push({
      name,
      parent,
      position3D,
      rotation3D: { ...at(0), w: 1 },
      scale3D: at(1, 1, 1),
      bind,
      inverseBind: invert3D(bind)!,
    })
  }
  add('hips', -1, 0, height)
  for (const side of [-1, 1]) {
    add('arm' + side, 0, side * 0.25, 1)
    add('hand' + side, joints.length - 1, out ? side : 0, out ? 0 : -1, forward)
  }
  const map = { hips: 'hips', leftUpperArm: 'arm-1', rightUpperArm: 'arm1', leftHand: 'hand-1', rightHand: 'hand1' }
  return { rig: { joints }, map }
}

test('a capture with T rest puts both lowered hands at the hips on an arms-down rig', () => {
  const source = arms(true)
  const target = arms(false)
  const aligned = alignRigs(source, target)
  const rotations = new Float32Array(source.rig.joints.flatMap(() => [0, 0, 0, 1]))
  const frame = { ...source, rotations, hips3D: at(0, 2) }
  function hands() {
    const fitted = fitPose(frame, target, aligned)
    const matrices: number[] = []
    poseFigure(
      target.rig,
      [
        (local) => {
          local.rotations = Array.from(fitted.rotations)
        },
      ],
      compose(at(0)),
      matrices,
    )
    return ['hand-1', 'hand1'].map((name) => jointWorld(target.rig, matrices, name, new Float32Array(16)))
  }
  const raised = hands()
  const half = Math.sqrt(0.5)
  rotations.set([0, 0, half, half], 4)
  rotations.set([0, 0, -half, half], 12)
  const lowered = hands()
  for (const [index, side] of [-1, 1].entries()) {
    expect(raised[index]![12]).toBeCloseTo(side * 1.25)
    expect(raised[index]![13]).toBeCloseTo(2)
    expect(lowered[index]![12]).toBeCloseTo(side * 0.25)
    expect(lowered[index]![13]).toBeCloseTo(1)
    // A finger pointing down at rest follows the hand when raised and points down again at the hip.
    expect(-raised[index]![4]!).toBeCloseTo(side)
    expect(-lowered[index]![5]!).toBeCloseTo(-1)
  }
})

test('an angled rest arm keeps the forward bend plane of a straight capture', () => {
  const source = arms(true)
  const target = arms(false, 0.5)
  const rotations = new Float32Array(source.rig.joints.flatMap(() => [0, 0, 0, 1]))
  const fitted = fitPose({ ...source, rotations, hips3D: at(0, 2) }, target, alignRigs(source, target))
  const matrices: number[] = []
  poseFigure(
    target.rig,
    [
      (local) => {
        local.rotations = Array.from(fitted.rotations)
      },
    ],
    compose(at(0)),
    matrices,
  )
  for (const side of [-1, 1]) {
    // The target's elbow hinge is along X. The outstretched source bends about Y.
    const arm = jointWorld(target.rig, matrices, 'arm' + side, new Float32Array(16))
    expect(arm[1]).toBeCloseTo(side)
    expect(arm[2]).toBeCloseTo(0)
  }
})

test('hip travel scales from rest and an unmatched target keeps its local rest turn', () => {
  const source = arms(true)
  const target = arms(false)
  target.rig.joints[2]!.name = 'spare'
  target.rig.joints[2]!.rotation3D = { ...at(1), w: 0 }
  const rotations = new Float32Array(source.rig.joints.flatMap(() => [0, 0, 0, 1]))
  const frame = { ...source, rotations, hips3D: at(2, 3, -4) }
  const saved = structuredClone(frame)
  const fitted = fitPose(frame, target, alignRigs(source, target))
  expect(fitted.hips3D).toEqual(at(1, 0.5, -2))
  expect(fitted.rotations.slice(8, 12)).toEqual(new Float32Array([1, 0, 0, 0]))
  expect(frame).toEqual(saved)
})
