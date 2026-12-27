import { test, expect } from 'bun:test'
import {
  pose as poseComponent,
  clips as clipComponent,
  clipLayer,
  poseFigure,
  jointWorld,
  transform,
  compose,
  type PoseLayer,
} from '../../../src/scene.ts'
import { figure, root, wave, numbers } from '../../fixtures/pose-numbers/pose.ts'
import { matches } from '../../fixtures/pose-numbers/expected.ts'
import { glb } from '../../lib/glb.ts'
import { newState, snapshot, restore } from '@automataframework/core'
import { blockout } from '../../lib/blockout/game.ts'
import { bendy, bendyHeavy } from '../../lib/figure-fixture.ts'

const bytes = glb(bendy())
const { rig, clips } = figure(bytes)
function pose(...layers: PoseLayer[]) {
  const matrices: number[] = []
  poseFigure(rig, layers, root, matrices)
  return matrices
}
const matrix = (values: number[], index: number) => new Float32Array(values.slice(index * 16, index * 16 + 16))
test('FIG-11 every bind point moves with the root', () => {
  const matrices = pose()
  for (const index of rig.joints.keys()) {
    const skin = matrix(matrices, index)
    expect(skin).toEqual(root)
    expect(transform(skin, { x: 1, y: 2, z: 3 })).toEqual({ x: 3, y: 2, z: 3, w: 1 })
  }
})
const lift: PoseLayer = (local, skeleton) => {
  const handIndex = skeleton.joints.findIndex((joint) => joint.name === 'handRight')
  local.positions[handIndex * 3 + 1] = local.positions[handIndex * 3 + 1]! + 1
}
const hand = (values: number[]) => jointWorld(rig, values, 'handRight', new Float32Array(16))
test('FIG-12 weighted Nod changes only the head, then a custom layer lifts the hand', () => {
  const nod = { ...wave, clip: 'Nod', weight: 0.5, mask: 'head' }
  const base = pose(clipLayer(clips, [wave]))
  const both = clipLayer(clips, [wave, nod])
  const layered = pose(both)
  expect(pose(clipLayer(clips, [wave, { ...nod, weight: 0 }]))).toEqual(base)
  for (const [index, joint] of rig.joints.entries()) {
    if (joint.name === 'head') expect(matrix(layered, index)[6]).toBeCloseTo(1)
    else expect(matrix(layered, index)).toEqual(matrix(base, index))
  }
  const lifted = pose(both, lift)
  expect(lifted.slice(0, 96)).toEqual(layered.slice(0, 96))
  const before = hand(layered),
    after = hand(lifted)
  for (const axis of [0, 1, 2]) expect(after[12 + axis]! - before[12 + axis]!).toBeCloseTo(before[4 + axis]!)
  expect(hand(pose())).toEqual(compose({ x: 3.5, y: 0.75, z: 0 }, undefined, { x: 0.5, y: 0.5, z: 0.5 }))
})
test('FIG-12 a spine mask includes descendants and excludes hips', () => {
  const masked = pose(clipLayer(clips, [{ ...wave, mask: 'spineLower' }]))
  expect(matrix(masked, 0)).toEqual(root)
  expect(matrix(masked, 5)).not.toEqual(root)
})
test('FIG-14 both runs match all 112 committed numbers', () => {
  expect(matches(numbers(bytes))).toBe(true)
  expect(matches(numbers(bytes))).toBe(true)
})

for (const fixture of [bendy, bendyHeavy]) {
  test('FIG-11 Wave starts in the exact bind pose for ' + fixture.name, () => {
    const figureData = figure(glb(fixture()))
    const start = clipLayer(figureData.clips, [{ ...wave, ticks: 0 }])
    for (const placement of [compose({ x: 0, y: 0, z: 0 }), root]) {
      const matrices: number[] = []
      poseFigure(figureData.rig, [start], placement, matrices)
      for (const index of figureData.rig.joints.keys()) expect(matrix(matrices, index)).toEqual(placement)
    }
  })
}
test('jointWorld rejects an incomplete matrix before writing the destination', () => {
  const into = root.slice()
  for (const values of [[], pose().slice(0, -1)]) {
    expect(() => jointWorld(rig, values, 'handRight', into)).toThrow('The pose has no complete matrix for handRight.')
    expect(into).toEqual(root)
  }
})
test('pose and clip defaults and a populated snapshot survive restore', () => {
  const { world } = newState(blockout(false), { players: 1, seed: 1 })
  const entity = world.spawn(poseComponent, clipComponent)
  expect(entity.get(poseComponent)).toEqual({ root: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], matrices: [] })
  expect(entity.get(clipComponent)).toEqual({ layers: [] })
  entity.set(poseComponent, { root: Array.from(root), matrices: pose() })
  entity.set(clipComponent, { layers: [wave] })
  const saved = snapshot(world)
  expect(saved).toContainEqual({ pose3D: { root: Array.from(root), matrices: pose() }, clips3D: { layers: [wave] } })
  expect(restore(world, JSON.parse(JSON.stringify(saved)))).toEqual({ ok: true })
  expect(snapshot(world)).toEqual(saved)
  world.destroy()
})
