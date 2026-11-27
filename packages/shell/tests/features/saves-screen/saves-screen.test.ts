import { expect, test } from 'bun:test'
import { exportName, importSlot, savedWhen, savesInOrder } from '../../../src/features/saves-screen/saves-screen.ts'

const row = (slot: string, savedAt: number) => ({ slot, empty: savedAt === 0, savedAt, values: [] })

test('the saves screen shows every save newest first, then the empty slots in order', () => {
  const order = savesInOrder([row('auto', 5), row('1', 0), row('2', 9), row('3', 0)]).map((r) => r.slot)
  expect(order).toEqual(['2', 'auto', '1', '3'])
})

test('a save brought in goes to the first empty slot, else the oldest of Save 1 to 3, never the autosave', () => {
  expect(importSlot([row('auto', 0), row('1', 4), row('2', 0), row('3', 0)])).toBe('2')
  expect(importSlot([row('auto', 1), row('1', 4), row('2', 3), row('3', 8)])).toBe('2')
})

test('a save says "Today" and the time on the day it was made, and the date on other days', () => {
  const at = new Date(2026, 10, 27, 14, 5).getTime()
  expect(savedWhen(at, at + 1000, 'en', 'Today')).toMatch(/^Today 2:05/)
  expect(savedWhen(at, at + 3 * 86_400_000, 'en', 'Today')).toContain('Nov 27, 2026')
})

test('a saved copy is named after the game, the slot and the day', () => {
  expect(exportName('my-game', '2', Date.UTC(2026, 10, 27, 12))).toBe('my-game-save-2-2026-11-27.json')
})
