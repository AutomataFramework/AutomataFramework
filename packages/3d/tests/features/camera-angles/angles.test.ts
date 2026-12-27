import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { test, expect } from 'bun:test'
import { forward, shorterTurn, yaw, pitch, angleBetween, compassTurned } from '../../../src/scene.ts'
test('bearings grow clockwise from north and wrap at south', () => {
  const simulation = testSimulation()
  for (const [angle, x, z] of [
    [0, 0, -1],
    [90, 1, 0],
    [180, 0, 1],
    [-90, -1, 0],
  ] as const) {
    const direction = forward(angle)
    expect(direction.x).toBeCloseTo(x, 12)
    expect(direction.z).toBeCloseTo(z, 12)
    expect(direction.y).toBe(0)
  }
  expect(shorterTurn(170, -170)).toBe(20)
  expect(yaw(forward(35, 20))).toBeCloseTo(35, 12)
  expect(pitch(forward(35, 20))).toBeCloseTo(20, 12)
  expect(angleBetween(forward(90), forward(0))).toBeCloseTo(90, 12)
  const camera = { compassYaw: 170 }
  compassTurned(simulation, camera, -170)
  expect(camera.compassYaw).toBe(170)
  compassTurned(simulation, camera, -169)
  expect(camera.compassYaw).toBe(-169)
})
