import { expect, test } from 'bun:test'
import { followTarget, forward } from '@automataframework/3d/scene'
import { wall, world3D } from '../../lib/world.ts'
import { orbitRoom } from '../../../../examples-3d/orbit/src/turntable.ts'
import { crateShot } from '../../../../examples-3d/props/src/orbit.ts'
import { shotAtHeight } from '../../../../examples-3d/shared/src/turntable.ts'

test('the gallery keeps horizontal distance and moves the aim with the camera', () => {
  const shot = shotAtHeight(-45, 1.52, {
    target3D: { x: 3, y: 0.9, z: 5 },
    distance: 3.5,
    offsetAcross: 0.92,
  })
  expect(shot.position3D.x).toBeCloseTo(3 + 3.5 / Math.sqrt(2), 12)
  expect(shot.position3D.y).toBe(1.52)
  expect(shot.position3D.z).toBeCloseTo(5 + 3.5 / Math.sqrt(2), 12)
  expect(shot.target3D.x).toBeCloseTo(3 + 0.92 / Math.sqrt(2), 12)
  expect(shot.target3D.z).toBeCloseTo(5 - 0.92 / Math.sqrt(2), 12)
})

test('the crate starts on its diagonal at each detail distance and clears the roof behind it', () => {
  for (const [level, distance] of [3.45, 8.5, 15].entries()) {
    const { position3D } = crateShot({ yaw: 0, pitch: 0 }, level)
    const unit = distance / Math.sqrt(6)
    expect(position3D.x).toBeCloseTo(4.45 + unit, 12)
    expect(position3D.y).toBeCloseTo(0.5 + unit, 12)
    expect(position3D.z).toBeCloseTo(3.82 + 2 * unit, 12)
    expect(crateShot({ yaw: -180, pitch: 0 }, level).position3D.y).toBeCloseTo(0.5 + distance * Math.sin(0.95), 12)
  }
})

test('the orbit room fades partitions, retracts at solid walls and recovers after a turn', () => {
  const room = orbitRoom({ target3D: { x: 0, y: 1.4, z: 0 }, distance: 4.6, pitchHigh: 12, fieldOfView: 56 })
  const target = followTarget({ x: -3.5, y: 0, z: 0 }, forward(0))
  const idle = { x: 0, y: 0 }
  const look = { stick: idle, mouse: idle, drag: idle }
  const input = { target, look, recenter: false, fadeable: ['partition'] }
  const partition = wall('partition', 2)
  room.step(input, world3D([partition]))
  expect(room.camera.fades.partition).toBeLessThan(1)
  expect(room.camera.length).toBe(4.6)
  const blocked = world3D([partition, wall('wall', 3)])
  room.step(input, blocked)
  expect(room.camera.length).toBeLessThan(3)
  room.step({ ...input, look: { ...look, drag: { x: 2.25, y: -1 } } }, blocked)
  expect(room.camera.yaw).toBe(90)
  expect(room.camera.pitch).toBe(12)
  for (let tick = 0; tick < 90; tick++) room.step(input, blocked)
  expect(room.camera.fades).toEqual({})
  expect(room.camera.length).toBeCloseTo(4.6, 5)
  room.step({ ...input, recenter: true }, world3D([]))
  const shot = room.shot(target.position3D)
  expect(shot.target3D).toEqual({ x: -3.5, y: 1.4, z: 0 })
  expect(shot.position3D.z).toBeCloseTo(4.6, 5)
  expect(shot.fieldOfView).toBe(56)
})
