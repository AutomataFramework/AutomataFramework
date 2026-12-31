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

const physical: SkeletonModifier = { type: 'physicalBone', id: 'fall', joints: ['bone0'], blend: 1, weight: 0.5 }
const poseAt = (x: number) => [{ bone: 'bone0', position3D: at(x), rotation: { ...at(0), w: 1 } }]

test('a host pose releases over six ticks after renderer attachment and stays released on detach', async () => {
  using game = await fixture()
  const host = hostOf(game.simulation.state)
  const sample = () => game.pose([physical])[12]!
  setPhysicalPose3D(host, 'actor', poseAt(12))
  expect(sample()).toBeCloseTo(6)
  const owner = Object.freeze({}) as RenderOwner
  physicalOwners.set(host, owner)
  setPhysicalPose3D(host, 'actor', null)
  physicalOwners.delete(host)
  expect(sample()).toBe(0)
  physicalOwners.set(host, owner)
  for (let tick = 1; tick <= 6; tick++) {
    step(game.simulation, [])
    expect(sample()).toBeCloseTo(6 - tick)
  }
  physicalOwners.delete(host)
  expect(sample()).toBe(0)
})

test('a pose updated between samples releases the latest position at the last sampled weight', async () => {
  using game = await fixture()
  const host = hostOf(game.simulation.state)
  setPhysicalPose3D(host, 'actor', poseAt(12))
  expect(game.pose([physical])[12]).toBeCloseTo(6)
  setPhysicalPose3D(host, 'actor', poseAt(18))
  setPhysicalPose3D(host, 'actor', poseAt(24))
  setPhysicalPose3D(host, 'actor', null)
  step(game.simulation, [])
  expect(game.pose([physical])[12]).toBeCloseTo(10)
})
