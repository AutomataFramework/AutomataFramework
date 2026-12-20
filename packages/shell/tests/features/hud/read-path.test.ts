import { expect, test } from 'bun:test'
import { readPath, readsGame, valuesOf } from '../../../src/features/hud-values/read-path.ts'

test('a path reads a value from the game state as text', () => {
  const state = { game: { score: 12, name: 'x', nested: { a: true } } }
  expect(readPath(state, 'game.score')).toBe('12')
  expect(readPath(state, 'game.nested.a')).toBe('true')
})

test('a missing value, a whole object or a path through nothing is empty text', () => {
  const state = { game: { score: 12, nested: {} } }
  expect(readPath(state, 'game.nope')).toBe('')
  expect(readPath(state, 'game.nested')).toBe('')
  expect(readPath(state, 'game.score.deeper')).toBe('')
  expect(readPath(null, 'game.score')).toBe('')
})

test('A28: bars accept a fraction, a fixed total or a changing total from the game', () => {
  const bar = { type: 'bar', where: 'top-left', label: 'health', shows: 'now', temporary: true } as const
  const path = { ...bar, of: 'game.max' }
  expect(readsGame(path)).toBe(true)
  expect(valuesOf([bar, { ...bar, of: 2 }, path], { now: 0.5, game: { max: 4 } })).toEqual(['0.5', '0.25', '0.125'])
  expect(valuesOf([path], { now: 0.5, game: { max: 0 } })).toEqual(['0'])
})

test('G16: a game gap refreshes even when the message name stays the same', () => {
  const item = {
    type: 'text',
    where: 'top',
    label: 'goal',
    shows: 'task',
    as: 'words',
    gaps: { count: 'game.amount' },
  } as const
  expect(readsGame(item)).toBe(true)
  const values = (amount: number | string) => valuesOf([item], { task: 'bring', game: { amount } })
  expect(values(12500)).not.toEqual(values('12500'))
  expect(values(12500)).not.toEqual(values(12501))
  expect(valuesOf([item], { task: '' })).toEqual([''])
})
