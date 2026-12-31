import { expect, test } from 'bun:test'
import { hostOf, step, type SkeletonModifier } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { physicalOwners, setPhysicalPose3D } from '../../../src/animation/solvers/physical-bone.ts'
import { at, fixture } from './fixture.ts'

test('physical bones combine weight and blend and release once per tick on their own renderer', async () => {
  using first = await fixture()
  using second = await fixture()
  const owner = Object.freeze({}) as RenderOwner
  physicalOwners.set(hostOf(first.simulation.state), owner)
  const modifier: SkeletonModifier = { type: 'physicalBone', id: 'fall', joints: ['bone0'], blend: 'fade', weight: 0.5 }
  const sample = () => first.pose([modifier])[12]!
  setPhysicalPose3D(owner, 'actor', [{ bone: 'bone0', position3D: at(24), rotation: { ...at(0, 1), w: 0 } }])
  expect(sample()).toBeCloseTo(6)
  expect(first.pose([modifier])[0]).toBeCloseTo(0.8)
  expect(second.pose([modifier])[12]).toBe(0)
  for (let tick = 1; tick <= 6; tick++) {
    step(first.simulation, [])
    setPhysicalPose3D(owner, 'actor', null)
    expect(sample()).toBeCloseTo(6 - tick)
    expect(sample()).toBeCloseTo(6 - tick)
  }
})
