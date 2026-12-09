// Step 8, criterion 18: which drop-down is open on each screen, and what a press on a heading does (one at a time,
// all closed on a first visit, the last one opened open again on coming back in the same visit).
import { expect, test } from 'bun:test'
import { createFolds, foldOf, pressed } from '../../../src/features/fold/open.ts'

test("a drop-down's heading reads as open or closed from its mark; anything else is not a heading", () => {
  expect(foldOf('open')).toBe('open')
  expect(foldOf('closed')).toBe('closed')
  expect(foldOf(null)).toBeUndefined()
  expect(foldOf('')).toBeUndefined()
  expect(foldOf('Open')).toBeUndefined()
})

test('a press on a heading opens it and closes any other; a press on the open one closes it', () => {
  expect(pressed(undefined, 'seeing')).toBe('seeing')
  expect(pressed('seeing', 'playing')).toBe('playing')
  expect(pressed('playing', 'playing')).toBeUndefined()
})

test('on a first visit every drop-down is closed', () => {
  const folds = createFolds()
  expect(folds.openOn('access')).toBeUndefined()
  expect(folds.openOn('controls-screen')).toBeUndefined()
})

test('coming back, the one last opened on that screen is open again; each screen keeps its own', () => {
  const folds = createFolds()
  expect(folds.press('access', 'seeing')).toBe('seeing')
  expect(folds.press('access', 'playing')).toBe('playing')
  expect(folds.press('controls-screen', 'keys')).toBe('keys')
  expect(folds.openOn('access')).toBe('playing')
  expect(folds.openOn('controls-screen')).toBe('keys')
})

test('closing the open one leaves none open on coming back', () => {
  const folds = createFolds()
  folds.press('access', 'seeing')
  expect(folds.press('access', 'seeing')).toBeUndefined()
  expect(folds.openOn('access')).toBeUndefined()
})
