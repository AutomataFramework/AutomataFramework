// Criteria 3 and 4 in Node, on the blockout's own physics world: the spring arm's tiers by the back wall, and what
// the orbit camera cuts away or steps in for.
import { beforeAll, expect, test } from 'bun:test'
import { type Level, content, newState, step } from '@automataframework/core'
import { sceneQuery } from '@automataframework/physics'
import { choose, createArm } from '../../../src/features/camera/arm.ts'
import { createCutaway } from '../../../src/features/camera/cutaway.ts'
import { rules } from '../../fixtures/blockout/src/play.ts'
import { input, loadBlockout } from '../../lib/blockout.ts'

beforeAll(loadBlockout)

// One step in, so the physics world has placed the level's pieces where the camera's questions can find them.
const begin = () => step(rules, newState(rules, { players: 1, seed: 1 }), input())

type Point = [number, number, number]
// The back wall's face is at x = -9.5; the camera wants to sit 6 behind the player's shoulder, toward the wall.
const face = -9.5

function tierAt(room: number, arm = createArm(sceneQuery())): string {
  const pivot: Point = [face + room, 1.5, 0]
  arm.pull([pivot[0] - 6, pivot[1], pivot[2]], pivot)
  return arm.tier()
}

test('backing into the wall pulls the over-the-shoulder camera in through far, middle and near (criterion 3)', () => {
  begin()
  expect([8, 5, 2.5].map((room) => tierAt(room))).toEqual(['far', 'middle', 'near'])
})

test('the arm stays where it is on the line between two tiers, and goes back out once there is room', () => {
  begin()
  const arm = createArm(sceneQuery())
  tierAt(2.5, arm)
  // Just past the near/middle line: not enough to step out yet.
  expect(tierAt(3.9, arm)).toBe('near')
  expect(tierAt(4.6, arm)).toBe('middle')
  expect(tierAt(9, arm)).toBe('far')
  expect(choose('far', 1)).toBe('near')
})

test('the camera never ends up past the wall', () => {
  begin()
  const arm = createArm(sceneQuery())
  for (const room of [7, 5, 3, 2, 1, 0.6]) {
    const pivot: Point = [face + room, 1.5, 0]
    expect(arm.pull([pivot[0] - 6, 1.5, 0], pivot)[0]).toBeGreaterThan(face)
  }
})

test('with no level to ask, the arm stays far and nothing cuts away', () => {
  const level = content<Level>('level')
  expect(tierAt(1, createArm(undefined))).toBe('far')
  const cutaway = createCutaway(undefined, level)
  const wanted: Point = [20, 6, 2]
  expect(cutaway.pull(wanted, [20, 1.5, -7], [20, 0, -7])).toEqual(wanted)
  expect(cutaway.cut()).toEqual([])
})

test('a wall tagged cutaway between the orbit camera and the player is cut away, and the camera stays (criterion 4)', () => {
  begin()
  const cutaway = createCutaway(sceneQuery(), content<Level>('level'))
  const wanted: Point = [20, 6, 2]
  expect(cutaway.pull(wanted, [20, 1.5, -7], [20, 0, -7])).toEqual(wanted)
  expect(cutaway.cut()).toEqual(['yard-wall'])
  expect(cutaway.stepped()).toBe(0)
})

test('under the roof the roof cuts away', () => {
  begin()
  const cutaway = createCutaway(sceneQuery(), content<Level>('level'))
  cutaway.pull([24, 12, 6], [24, 1.5, 6], [24, 0, 6])
  expect(cutaway.cut()).toEqual(['roof'])
})

test('in the tight corridor the orbit camera steps in', () => {
  begin()
  const cutaway = createCutaway(sceneQuery(), content<Level>('level'))
  const pivot: Point = [16, 1.5, 7.5]
  const at = cutaway.pull([16, 10, 15], pivot, [16, 0, 7.5])
  expect(cutaway.stepped()).toBeGreaterThanOrEqual(2)
  expect(Math.hypot(at[0] - pivot[0], at[1] - pivot[1], at[2] - pivot[2])).toBeLessThan(Math.hypot(0, 8.5, 7.5))
})

test('a piece that cannot cut away makes the orbit camera step in, at most four times', () => {
  begin()
  const cutaway = createCutaway(sceneQuery(), content<Level>('level'))
  const pivot: Point = [-11, 1.5, 0]
  const wanted: Point = [-3, 6, 0]
  const at = cutaway.pull(wanted, pivot, [-11, 0, 0])
  expect(cutaway.stepped()).toBeGreaterThan(0)
  expect(cutaway.stepped()).toBeLessThanOrEqual(4)
  expect(at[0]).toBeLessThan(wanted[0])
  expect(cutaway.cut()).toEqual([])
})
