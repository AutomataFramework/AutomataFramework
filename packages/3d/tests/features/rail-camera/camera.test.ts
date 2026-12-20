import { expect, test } from 'bun:test'
import { secondsFromTicks, springToward, subtract3D } from '@automataframework/core'
import {
  angleBetween3D,
  createRailCamera3D,
  railShot3D,
  updateRailCamera3D,
  nearestOnRail3D,
} from '../../../src/scene.ts'
test('CAM-111 and CAM-112 follow the hall through a bend without snapping or accepting look input', () => {
  const rail = {
    points3D: [
      { x: 0, y: 3, z: 0 },
      { x: 10, y: 3, z: 0 },
      { x: 10, y: 3, z: 4 },
      { x: 0, y: 3, z: 4 },
    ],
    forward3D: { x: 1, y: 0, z: 0 },
  }
  const camera = createRailCamera3D(),
    fixed = createRailCamera3D(),
    expected = { value: 0, velocity: 0 }
  let previous = 0
  for (let tick = 0; tick < 120; tick++) {
    const position3D = { x: tick < 60 ? tick / 12 : 5, y: 0, z: tick < 60 ? 1 : 3 }
    const input = { target: { position3D }, look: { stick: { x: 1, y: 1 } } }
    const nearest = nearestOnRail3D(rail, position3D)
    if (tick === 60) expect(nearest - previous).toBeGreaterThan(1)
    previous = nearest
    springToward(expected, nearest, { speed: 1.5, bounce: 0 }, secondsFromTicks(1))
    const before = camera.along
    updateRailCamera3D(camera, input, rail, tick)
    expect(camera.along).toBe(expected.value)
    expect(camera.along).toBeGreaterThanOrEqual(before)
    const shot = railShot3D(camera)
    const head = subtract3D({ ...position3D, y: 1.5 }, shot.position3D)
    expect(angleBetween3D(subtract3D(shot.target3D, shot.position3D), head)).toBeLessThan(0.5)
    updateRailCamera3D(fixed, input, rail, tick, { aim: 'fixed' })
    expect(fixed.direction3D).toEqual(rail.forward3D)
  }
})
