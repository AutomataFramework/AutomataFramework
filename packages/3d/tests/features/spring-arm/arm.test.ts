import { expect, test } from 'bun:test'
import { secondsFromTicks, type WorldQuery3D } from '@automataframework/core'
import { cameras3D, springArm3D, type SpringArm3D } from '../../../src/scene.ts'
import { wall, world3D } from '../../lib/world.ts'

const { shoulder } = cameras3D({ shoulder: { restTier: 'far', tiers: { near: 1.5, middle: 3.5, far: 6 } } })
const backward3D = { x: 0, y: 0, z: 1 }
const open = world3D([])
const far = (): SpringArm3D => ({ tier: 'far', length: 6, velocity: 0 })
function step(arm: SpringArm3D, query: WorldQuery3D | null, x = 0) {
  return springArm3D(arm, { x, y: 0, z: 0 }, backward3D, { body: 'player' }, query, shoulder)
}

test('CAM-10 the arm pulls in on contact and stays in front throughout the walk', () => {
  const arm = far()
  expect(step(arm, open)).toEqual(far())
  const query = world3D([wall('hall', 4)])
  for (let tick = 0; tick < 600; tick++) {
    step(arm, query, tick / 30 - 10)
    expect(arm.tier).toBe('middle')
    expect(arm.length).toBeCloseTo(3.4, 12)
    expect(arm.length).toBeLessThanOrEqual(4 - shoulder.armRadius - shoulder.armRadius)
  }
})

test('CAM-11 give applies only when stepping out past a tier line', () => {
  const arm = far()
  const at = (clear: number) => step(arm, world3D([wall('hall', clear + shoulder.armRadius)])).tier
  expect(at(3.6)).toBe('middle')
  expect(at(3)).toBe('near')
  expect(at(3.6)).toBe('near')
  expect(at(3.9)).toBe('middle')
  expect(step(arm, open).tier).toBe('far')
  expect(at(1)).toBe('near')
  expect(step(arm, open).tier).toBe('far')
})

function replay() {
  const arm = far()
  step(arm, world3D([wall('hall', 2)]))
  expect(arm).toEqual({ tier: 'near', length: 1.4, velocity: 0 })
  const frames = []
  const seconds = secondsFromTicks(1)
  const rate = 2 * Math.PI * 3
  for (let tick = 0; tick < 120; tick++) {
    const { length, velocity } = arm
    const acceleration = rate * rate * (6 - length) - 2 * rate * velocity
    step(arm, open)
    expect(arm.length).toBeCloseTo(length + (velocity + acceleration * seconds) * seconds, 12)
    expect(arm.length).toBeLessThanOrEqual(6)
    frames.push({ ...arm })
  }
  expect(arm.length).toBeCloseTo(6, 6)
  return frames
}

test('CAM-12 replays the same immediate contraction and spring recovery every tick', () => {
  expect(replay()).toEqual(replay())
})

test('CAM-13 ignores the target and other layers and resets to far without a query', () => {
  const arm = far()
  expect(step(arm, world3D([wall('player', -0.5), wall('prop', 1, 'actors')]))).toEqual(far())
  expect(step(arm, world3D([wall('hall', 0.5)])).length).toBe(shoulder.armLeast)
  expect(step(arm, null)).toEqual(far())
})

test('a standalone arm with explicit extra reach recovers that reach after a wall clears', () => {
  const arm = far()
  const defaults = cameras3D().shoulder
  const move = (query: WorldQuery3D) =>
    springArm3D(arm, { x: 0, y: 0, z: 0 }, backward3D, { body: 'player' }, query, defaults)
  expect(move(world3D([wall('hall', 4)])).length).toBeCloseTo(3.4)
  for (let tick = 0; tick < 120; tick++) move(open)
  expect(arm.length).toBeCloseTo(6, 6)
  expect(arm.tier).toBe('far')
})
