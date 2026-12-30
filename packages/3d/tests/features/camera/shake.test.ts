import { expect, test } from 'bun:test'
import {
  addCameraKick,
  addCameraTrauma,
  cameraShakeState,
  distance3D,
  sampleCameraShake,
  scale2D,
  subtract3D,
} from '@automataframework/core'
import { shakenShot } from '../../../src/cameras/shake.ts'
import { cameraAxes } from '../../../src/cameras/camera.ts'

const shot = { position3D: { x: 0, y: 0, z: 4 }, target3D: { x: 0, y: 0, z: 0 } }
const sample = { amount: 2, across: 2, up: -2, roll: 1, kick2D: { x: 1.2, y: -1.6 } }

test('offset slides the eye and focus together and rolls the drawn view only', () => {
  const saved = structuredClone(shot)
  const drawn = shakenShot({ ...shot, shakeShare: 0.5, shakeRoom: 1 }, sample, 0.07)
  expect(drawn.position3D.x).toBeCloseTo(0.2, 9)
  expect(drawn.position3D.y).toBeCloseTo(-0.19, 9)
  expect(subtract3D(drawn.position3D, drawn.target3D)).toEqual(shot.position3D)
  expect(drawn.up3D?.x).toBeCloseTo(Math.sin(0.045 / 2), 9)
  expect(shot).toEqual(saved)
  const still = { ...shot, shakeShare: 0 }
  expect(shakenShot(still, sample, 0)).toBe(still)
  expect(shakenShot(shot, sample, 0.4).position3D).toEqual(shot.position3D)
})

test('full trauma and kick at 200 percent stay inside the swept room for 600 frames', () => {
  let bounded = 0
  for (let tick = 0; tick < 600; tick++) {
    const state = addCameraKick(addCameraTrauma(cameraShakeState(), 1, tick, 42), 1, { x: 0.6, y: -0.8 }, tick)
    const noise = sampleCameraShake(state, tick)
    const drawn = shakenShot(
      { ...shot, shakeRoom: 0.27 },
      {
        amount: 2,
        across: noise.across * 2,
        up: noise.up * 2,
        roll: noise.roll * 2,
        kick2D: scale2D(noise.kick2D, 2),
      },
      0.07,
    )
    const distance = distance3D(shot.position3D, drawn.position3D)
    expect(distance + 0.07).toBeLessThanOrEqual(0.27 + 1e-12)
    if (distance >= 0.2 - 1e-12) bounded++
  }
  expect(bounded).toBeGreaterThan(0)
})

test('rotate holds the eye and focal distance and bounds combined trauma and diagonal kick at 200 percent', () => {
  const drawn = shakenShot({ ...shot, shakeMode: 'rotate' }, sample, 0.07)
  expect(drawn.position3D).toBe(shot.position3D)
  expect(distance3D(drawn.position3D, drawn.target3D)).toBeCloseTo(4, 10)
  const { back, up } = cameraAxes(drawn)
  const yaw = Math.atan2(-back.x, back.z)
  const pitch = Math.asin(-back.y)
  expect(Math.hypot(yaw, pitch)).toBeCloseTo(0.0209, 9)
  expect((Math.acos(back.z) * 180) / Math.PI).toBeLessThanOrEqual(1.2)
  expect(up.x).toBeGreaterThan(0.04)
})
