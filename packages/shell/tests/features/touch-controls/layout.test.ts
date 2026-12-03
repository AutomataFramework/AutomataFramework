import { expect, test } from 'bun:test'
import {
  buttonPx,
  firstPlaces,
  moved,
  placesFor,
  resized,
  stickPush,
  stickPx,
  touchActions,
} from '../../../src/features/touch-controls/layout.ts'
import { touchSizes } from '../../../src/features/settings/settings.ts'

const action = (id: string, kind: 'button' | 'stick') => ({ id, label: id, kind, keys: [], pad: [] })

test('one stick and at most four buttons get an on-screen control', () => {
  const actions = [
    action('a', 'button'),
    action('m', 'stick'),
    action('n', 'stick'),
    ...'bcdef'.split('').map((id) => action(id, 'button')),
  ]
  expect(touchActions(actions).map((a) => a.id)).toEqual(['m', 'a', 'b', 'c', 'd'])
})

test('every control stays at least 44 by 44 at its smallest size', () => {
  const smallest = Math.min(...touchSizes)
  expect(stickPx * smallest).toBeGreaterThanOrEqual(44)
  expect(buttonPx * smallest).toBeGreaterThanOrEqual(44)
})

test('moving keeps a control on the stage; resizing stops at each end', () => {
  expect(moved({ x: 0.5, y: 0.5, size: 1 }, -0.3, 1.4)).toEqual({ x: 0, y: 1, size: 1 })
  expect(resized({ x: 0, y: 0, size: 1.5 }, 1).size).toBe(1.5)
  expect(resized({ x: 0, y: 0, size: 0.75 }, -1).size).toBe(0.75)
  expect(resized({ x: 0, y: 0, size: 1 }, 1).size).toBe(1.25)
})

test('kept places are used only when there is one for each control', () => {
  const actions = [action('m', 'stick'), action('a', 'button')]
  expect(placesFor(actions, [])).toEqual(firstPlaces(actions))
  const kept = [
    { x: 0.1, y: 0.1, size: 1 },
    { x: 0.9, y: 0.9, size: 1.5 },
  ]
  expect(placesFor(actions, kept)).toBe(kept)
})

test('a stick reads nothing near its middle and at most a full push at its edge', () => {
  expect(stickPush(2, 0, 50)).toEqual([0, 0])
  expect(stickPush(25, 0, 50)).toEqual([0.5, 0])
  const [x, y] = stickPush(100, 100, 50)
  expect(Math.hypot(x, y)).toBeCloseTo(1)
})

test('a control moved in the editor sits on the grid: every 4% of the stage', () => {
  expect(moved({ x: 0.5, y: 0.5, size: 1 }, 0.51, 0.49)).toEqual({ x: 0.52, y: 0.48, size: 1 })
  expect(moved({ x: 0.5, y: 0.5, size: 1 }, 0.13, 0.999)).toEqual({ x: 0.12, y: 1, size: 1 })
})
