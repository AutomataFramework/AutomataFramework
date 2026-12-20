import { expect, test } from 'bun:test'
import { length3D, subtract3D } from '@automataframework/core'
import { blendShot3D, blendTicks3D, cameras3D } from '../../../src/scene.ts'

test('CAM-118 and CAM-119 smooth step at eight metres, inclusive cutoff and immediate cut at twenty', () => {
  const from = { position3D: { x: 0, y: 0, z: 0 }, target3D: { x: 0, y: 0, z: -6 }, fieldOfView: 50 }
  const to = {
    position3D: { x: 8, y: 0, z: 0 },
    target3D: { x: 9, y: 0, z: 0 },
    up3D: { x: 0, y: 0, z: 1 },
    fieldOfView: 80,
  }
  const { blend } = cameras3D()
  const ticks = blendTicks3D(from, to, blend)
  expect(ticks).toBe(36)
  for (let tick = 1; tick < ticks; tick++) {
    const shot = blendShot3D(from, to, tick, ticks)
    const t = tick / 36
    const share = t * t * (3 - 2 * t)
    expect(shot.position3D.x).toBe(8 * share)
    expect(shot.fieldOfView).toBe(50 + 30 * share)
    expect(length3D(subtract3D(shot.target3D, shot.position3D))).toBeCloseTo(1, 10)
    expect(length3D(shot.up3D!)).toBeCloseTo(1, 10)
  }
  expect(blendShot3D(from, to, 36, ticks)).toBe(to)
  to.position3D.x = 12
  expect(blendTicks3D(from, to, blend)).toBe(36)
  to.position3D.x = 20
  expect(blendTicks3D(from, to, blend)).toBe(0)
  expect(blendShot3D(from, to, 1, 0)).toBe(to)
})
