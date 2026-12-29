import { expect, test } from 'bun:test'
import { createTurntableCamera, stepTurntableCamera, turntableShot } from '../../../src/scene.ts'

const settings = { target3D: { x: 2, y: 1, z: -3 }, distance: 4 }

test('a turntable starts level behind the subject and leaves the lens to the renderer', () => {
  const camera = createTurntableCamera(settings)
  expect(camera).toEqual({ yaw: 0, pitch: 0 })
  const shot = turntableShot(camera, settings)
  expect(shot.target3D).toEqual(settings.target3D)
  expect(shot.position3D.x).toBe(2)
  expect(shot.position3D.y).toBe(1)
  expect(shot.position3D.z).toBeCloseTo(1, 14)
  expect(shot.fieldOfView).toBeUndefined()
})

test('idle input preserves fractional starting angles exactly', () => {
  const start = { yaw: 0.1, pitch: -2.4 }
  const camera = createTurntableCamera({ ...settings, ...start })
  expect(camera).toEqual(start)
  expect(stepTurntableCamera(camera, { x: 0, y: 0 }, settings)).toEqual(start)
})

test('free yaw wraps in both directions even after multiple turns', () => {
  const start = createTurntableCamera({ ...settings, yaw: 530, pitch: -10 })
  expect(start).toEqual({ yaw: 170, pitch: -10 })
  const next = stepTurntableCamera(start, { x: 730, y: 30 }, settings)
  expect(next).toEqual({ yaw: -180, pitch: 20 })
  expect(stepTurntableCamera(next, { x: -361, y: 0 }, settings).yaw).toBe(179)
})

test('bounded yaw and pitch stop at each end and turn back immediately', () => {
  const limits = { ...settings, yawLow: -20, yawHigh: 35, pitchLow: -12, pitchHigh: 8, turnSpeed: 2.5 }
  const start = createTurntableCamera({ ...limits, yaw: -80, pitch: 18 })
  expect(start).toEqual({ yaw: -20, pitch: 8 })
  const next = stepTurntableCamera(start, { x: 200, y: -10 }, limits)
  expect(next).toEqual({ yaw: 35, pitch: -12 })
  expect(stepTurntableCamera(next, { x: -2, y: 1 }, limits)).toEqual({ yaw: 30, pitch: -9.5 })
  expect(stepTurntableCamera(next, { x: -2, y: 1 }, { ...limits, turnSpeed: 0 })).toEqual(next)
})

test('one-sided travel limits leave the other end open', () => {
  const start = { yaw: 0, pitch: 0 }
  const limits = { ...settings, yawLow: 0, pitchHigh: 0 }
  expect(stepTurntableCamera(start, { x: -1, y: 1 }, limits)).toEqual(start)
  expect(stepTurntableCamera(start, { x: 200, y: -20 }, limits)).toEqual({ yaw: 200, pitch: -20 })
})

test('a quarter turn shifts the aim along camera right without moving the eye', () => {
  const view = { yaw: 90, pitch: -30 }
  const shot = turntableShot(view, { ...settings, offsetAcross: 0.75, fieldOfView: 43 })
  expect(shot.position3D.x).toBeCloseTo(2 - 2 * Math.sqrt(3), 12)
  expect(shot.position3D.y).toBeCloseTo(3, 12)
  expect(shot.position3D.z).toBeCloseTo(-3, 12)
  expect(shot.target3D).toEqual({ x: 2, y: 1, z: -2.25 })
  expect(shot.fieldOfView).toBe(43)
  expect(turntableShot(view, settings).position3D).toEqual(shot.position3D)
})

test('replaying turns from a saved view gives identical frames without changing the inputs', () => {
  const start = Object.freeze({ yaw: 23, pitch: 7 })
  const turns = [
    { x: 0.6, y: -0.3 },
    { x: -225, y: 10 },
    { x: 47, y: -3 },
  ]
  function replay(camera: { yaw: number; pitch: number }) {
    return turns.map((turn) => {
      const next = stepTurntableCamera(camera, turn, settings)
      expect(next).not.toBe(camera)
      camera = next
      return turntableShot(camera, settings)
    })
  }
  const frames = replay(start)
  expect(replay(structuredClone(start))).toEqual(frames)
  frames[0]!.target3D.x = 0
  expect(settings.target3D.x).toBe(2)
})
