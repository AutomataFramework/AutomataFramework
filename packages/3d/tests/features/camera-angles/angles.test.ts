import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { test, expect } from 'bun:test'
import { forward3D, shorterTurn3D, yaw3D, pitch3D, angleBetween3D, compassTurned3D } from '../../../src/scene.ts'
test('bearings grow clockwise from north and wrap at south', () => {
  const simulation = testSimulation()
  for (const [yaw, x, z] of [
    [0, 0, -1],
    [90, 1, 0],
    [180, 0, 1],
    [-90, -1, 0],
  ] as const) {
    const direction = forward3D(yaw)
    expect(direction.x).toBeCloseTo(x, 12)
    expect(direction.z).toBeCloseTo(z, 12)
    expect(direction.y).toBe(0)
  }
  expect(shorterTurn3D(170, -170)).toBe(20)
  expect(yaw3D(forward3D(35, 20))).toBeCloseTo(35, 12)
  expect(pitch3D(forward3D(35, 20))).toBeCloseTo(20, 12)
  expect(angleBetween3D(forward3D(90), forward3D(0))).toBeCloseTo(90, 12)
  const camera = { compassYaw: 170 }
  compassTurned3D(simulation, camera, -170)
  expect(camera.compassYaw).toBe(170)
  compassTurned3D(simulation, camera, -169)
  expect(camera.compassYaw).toBe(-169)
})
