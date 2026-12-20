import { test, expect } from 'bun:test'
import { bindClip3D, clipLayer3D, poseFigure3D, type ClipLayer3D, type LocalPose3D } from '../../../src/scene.ts'
import { figure, root, wave } from '../../fixtures/pose-numbers/pose.ts'
import { glb } from '../../lib/glb.ts'
import { bendy, bendyMixamo, checked } from '../../lib/figure-fixture.ts'

const { rig, clips } = figure(glb(bendy()))
test('bind by mapped names across files and report a missing target by name', () => {
  const { model, raw } = figure(glb(bendyMixamo()))
  const clip = raw[0]!
  expect(checked(bindClip3D(clip, rig, model, 'shared.glb'))).toEqual(clips.get('Wave')!)
  const missing = bindClip3D(clip, rig, model, 'shared.glb', (name) => name)
  if (missing.ok) throw new Error('accepted missing joint')
  expect(missing.problems[0]!.message).toContain(String(model.source.nodes[clip.channels[0]!.node]!.name))
})

function sample(ticks: number, options: Partial<ClipLayer3D> = {}) {
  let sampled!: LocalPose3D
  poseFigure3D(
    rig,
    [
      clipLayer3D(clips, [{ ...wave, ticks, ...options }]),
      (local) => {
        sampled = local
      },
    ],
    root,
    [],
  )
  return sampled
}
test('FIG-9 Wave follows the short arc, linear scale and stepped head keys', () => {
  const quarter = 1 / Math.sqrt(12)
  const middle = [quarter, quarter, quarter, 3 * quarter]
  const identity = [0, 0, 0, 1]
  for (const [ticks, rotation, height, scale] of [
    [0, identity, 1.5, 1],
    [15, middle, 1.5, 1.0625],
    [30, [0.5, 0.5, 0.5, 0.5], 2, 1.125],
    [45, middle, 1.5, 1.0625],
    [60, identity, 1.5, 1],
  ] as const) {
    const local = sample(ticks)
    expect(local.positions.slice(6, 9)).toEqual([0, height, 0])
    expect(local.scales.slice(0, 3)).toEqual([1, scale, 1])
    const arm = local.rotations.slice(20, 24)
    rotation.forEach((value, index) => expect(arm[index]).toBeCloseTo(value, 14))
    expect(arm.reduce((sum, value) => sum + value * value, 0)).toBeCloseTo(1, 14)
  }
  expect(sample(44).positions[7]).toBe(2)
})
test('FIG-10 wrap, hold and speed', () => {
  expect(sample(75, { loop: true })).toEqual(sample(15))
  expect(sample(600)).toEqual(sample(60))
  expect(sample(15, { speed: 0 })).toEqual(sample(0))
  expect(sample(15, { speed: 2 })).toEqual(sample(30))
})
