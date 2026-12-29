import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { test, expect } from 'bun:test'
import { createShoulderCamera, shoulderShot, updateShoulderCamera } from '../../../src/scene.ts'

test('CAM-21 and CAM-22 only full motion shows sprint widening and a hard landing', () => {
  const camera = createShoulderCamera()
  const still = { x: 0, y: 0 }
  const look = { stick: still, drag: still, mouse: still }
  const target = {
    body: 'player',
    position3D: { x: 0, y: 0, z: 0 },
    velocity3D: { x: 5, y: 9, z: 0 },
    facing3D: { x: 1, y: 0, z: 0 },
    grounded: true,
    landed: 0,
  }
  let tick = 0
  const advance = (widen = 0) =>
    updateShoulderCamera(testSimulation(), camera, { target, look, recenter: false, widen }, null, ++tick)
  advance()
  expect(camera.widen.value).toBe(0)
  target.velocity3D.x = 7.5
  for (let i = 0; i < 120; i++) advance()
  expect(camera.widen.value).toBeGreaterThan(14.5)
  for (let i = 0; i < 120; i++) {
    advance(10)
    expect(camera.widen.value).toBeLessThanOrEqual(25)
  }
  expect(camera.widen.value).toBeCloseTo(25)
  target.landed = 5
  advance()
  expect(camera.dip.value).toBe(0)
  target.landed = 20
  advance()
  const first = camera.dip.value
  expect(first).toBeLessThan(0)
  expect(first).toBeGreaterThan(-0.25)
  target.landed = 0
  advance()
  expect(camera.dip.value).toBeLessThan(first)
  expect(camera.dip.value).toBeGreaterThan(-0.25)
  advance()
  expect(camera.dip.value).toBe(-0.25)
  const full = shoulderShot(camera)
  expect(full.fieldOfView).toBe(52 + camera.widen.value)
  for (const level of [1, 2] as const) {
    const reduced = shoulderShot(camera, undefined, level)
    expect(reduced.fieldOfView).toBe(52)
    expect(reduced.position3D.y).toBeCloseTo(full.position3D.y + 0.25)
  }
  target.landed = 0
  advance()
  expect(camera.dip.value).toBeGreaterThan(-0.25)
  for (let frame = 4; frame < 18; frame++) advance()
  expect(Math.abs(camera.dip.value)).toBeLessThan(0.25 * 0.05)
})
