import { expect, test } from 'bun:test'
import { controlMeant } from '../../../src/features/touch-controls/nearest.ts'

// Two buttons 80 px across (radius 40), side by side with 30 px between their edges: Jump first, Run second.
const jump = { x: 100, y: 100, radius: 40 }
const run = { x: 210, y: 100, radius: 40 }

test('a finger on a drawn control means that control', () => {
  expect(controlMeant([100, 100], [jump, run])).toBe(0)
  expect(controlMeant([239, 100], [jump, run])).toBe(1)
})

test('a finger just outside a control means it; its ring reaches half its width past its edge', () => {
  expect(controlMeant([100, 52], [jump])).toBe(0)
  // Exactly half a width (40 px) past the edge still counts; a hair further does not.
  expect(controlMeant([100, 20], [jump])).toBe(0)
  expect(controlMeant([100, 19.9], [jump])).toBeUndefined()
  expect(controlMeant([400, 400], [jump, run])).toBeUndefined()
})

test('between two rings the nearer control wins', () => {
  // 10 px past Jump's edge and 20 px from Run's: Jump.
  expect(controlMeant([150, 100], [jump, run])).toBe(0)
  // 20 px past Jump's edge and 10 px from Run's: Run.
  expect(controlMeant([160, 100], [jump, run])).toBe(1)
})

test('a drawn control beats a neighbour whose ring is also there', () => {
  // Run is big (radius 80): this point is 30 px inside Jump's drawn edge and inside Run's ring.
  const bigRun = { x: 260, y: 100, radius: 80 }
  expect(controlMeant([130, 100], [jump, bigRun])).toBe(0)
  expect(controlMeant([130, 100], [bigRun, jump])).toBe(1)
})

test('an exact tie goes to the control listed first, every time', () => {
  expect(controlMeant([155, 100], [jump, run])).toBe(0)
  expect(controlMeant([155, 100], [run, jump])).toBe(0)
  expect(controlMeant([155, 100], [run, jump])).toBe(0)
})

test('two sizes of button: each ring is half its own width, and the closest edge wins', () => {
  const small = { x: 100, y: 100, radius: 30 }
  const big = { x: 300, y: 100, radius: 60 }
  // 31 px past the small one's edge: past its 30 px ring.
  expect(controlMeant([161, 100], [small, big])).toBeUndefined()
  // 50 px past the big one's edge: inside its 60 px ring.
  expect(controlMeant([190, 100], [small, big])).toBe(1)
  // 20 px from the small edge, 70 px from the big one: the small one.
  expect(controlMeant([150, 100], [small, big])).toBe(0)
})
