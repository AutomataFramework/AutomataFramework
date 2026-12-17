import { expect, test } from 'bun:test'
import {
  exportName,
  importSlot,
  mainSaveSlot,
  plays,
  savedWhen,
  saveSlots,
  savesInOrder,
} from '../../../src/features/saves-screen/saves-screen.ts'

const row = (slot: string, savedAt: number) => ({ slot, empty: savedAt === 0, savedAt, values: [] })

test('the saves screen shows the Autosave first, then every other save newest first, then the empty slots', () => {
  // Save 2 is newer than the Autosave, and the Autosave is still first (owner, D2: pinned to the top).
  const order = savesInOrder([row('auto', 5), row('1', 0), row('2', 9), row('3', 0)]).map((r) => r.slot)
  expect(order).toEqual(['auto', '2', '1', '3'])
  expect(savesInOrder([row('auto', 5), row('1', 7), row('2', 9), row('3', 1)]).map((r) => r.slot)).toEqual([
    'auto',
    '2',
    '1',
    '3',
  ])
})

test('with no Autosave kept, the newest save comes first and the empty Autosave waits with the empty slots', () => {
  expect(savesInOrder([row('auto', 0), row('1', 4), row('2', 9), row('3', 0)]).map((r) => r.slot)).toEqual([
    '2',
    '1',
    'auto',
    '3',
  ])
})

test('"Save your game" lists Save 1 to 3 in slot order, never the Autosave', () => {
  expect(saveSlots([row('3', 2), row('auto', 9), row('1', 0), row('2', 5)]).map((r) => r.slot)).toEqual(['1', '2', '3'])
})

test('on "Save your game" the first empty slot has the main look, else the oldest save it may write over', () => {
  expect(mainSaveSlot([row('auto', 9), row('1', 4), row('2', 0), row('3', 0)])).toBe('2')
  expect(mainSaveSlot([row('auto', 1), row('1', 4), row('2', 3), row('3', 8)])).toBe('2')
  const unread = { slot: '2', empty: false, unread: true, savedAt: 0, values: [] }
  expect(mainSaveSlot([row('auto', 1), row('1', 4), unread, row('3', 8)])).toBe('1')
})

test('a save brought in goes to the first empty slot, else the oldest of Save 1 to 3, never the autosave', () => {
  expect(importSlot([row('auto', 0), row('1', 4), row('2', 0), row('3', 0)])).toBe('2')
  expect(importSlot([row('auto', 1), row('1', 4), row('2', 3), row('3', 8)])).toBe('2')
})

test('a save says "Today" and the time on the day it was made, and the date on other days', () => {
  const at = new Date(2026, 10, 27, 14, 5).getTime()
  expect(savedWhen(at, at + 1000, 'en', 'Today')).toBe('Today 2:05\u00a0PM')
  const later = savedWhen(at, at + 3 * 86_400_000, 'en', 'Today')
  expect(later).toContain('Nov 27, 2026')
  expect(later).toContain('2:05\u00a0PM')
  expect(savedWhen(at, at, 'es', 'Hoy')).toBe('Hoy 14:05')
})

test('a saved copy is named after the game, the slot and the day', () => {
  expect(exportName('my-game', '2', Date.UTC(2026, 10, 27, 12))).toBe('my-game-save-2-2026-11-27.json')
})

test('a slot holding a save this game cannot read (from a newer version) is never chosen to bring a save into', () => {
  const unread = { slot: '2', empty: false, unread: true, savedAt: 0, values: [] }
  expect(importSlot([row('auto', 0), row('1', 4), unread, row('3', 8)])).toBe('1')
  expect(importSlot([row('auto', 0), row('1', 0), unread, row('3', 0)])).toBe('1')
  expect(importSlot([row('auto', 1), { ...unread, slot: '1' }, unread, { ...unread, slot: '3' }])).toBeUndefined()
})

test('a save this game cannot read is listed after the saves it can, and before the empty slots', () => {
  const unread = { slot: '1', empty: false, unread: true, savedAt: 0, values: [] }
  expect(savesInOrder([row('auto', 0), unread, row('2', 9), row('3', 0)]).map((r) => r.slot)).toEqual([
    '2',
    '1',
    'auto',
    '3',
  ])
})

// Step 10, criterion 5: one rule, `plays`, decides the order, the main card and what can be pressed.
const newer = { slot: '1', empty: false, unread: true, savedAt: 0, values: [] }
const kept = (slot: string, savedAt: number) => ({ ...row(slot, savedAt), damaged: true, earlier: true })
const broken = (slot: string) => ({ slot, empty: false, damaged: true, savedAt: 0, values: [] })

test('plays: a save that reads, or a damaged one with an earlier save; never empty, newer or damaged alone', () => {
  expect(plays(row('2', 4))).toBe(true)
  expect(plays(kept('auto', 3))).toBe(true)
  expect(plays(row('2', 0))).toBe(false)
  expect(plays(newer)).toBe(false)
  expect(plays(broken('3'))).toBe(false)
})

test('a damaged save with an earlier one sorts by that save among the saves that play; the rest after them', () => {
  const rows = [kept('2', 9), newer, broken('3'), row('auto', 0)]
  expect(savesInOrder(rows).map((r) => r.slot)).toEqual(['2', '1', '3', 'auto'])
  expect(savesInOrder([row('auto', 5), kept('1', 2), row('2', 4), broken('3')]).map((r) => r.slot)).toEqual([
    'auto',
    '2',
    '1',
    '3',
  ])
})

test('"Save your game" may point at a damaged slot, the one with nothing earlier first, never at a newer one', () => {
  expect(mainSaveSlot([row('auto', 1), newer, row('2', 3), broken('3')])).toBe('3')
  expect(mainSaveSlot([row('auto', 1), newer, row('2', 3), kept('3', 2)])).toBe('3')
  expect(mainSaveSlot([row('auto', 1), newer, row('2', 3), kept('3', 5)])).toBe('2')
})

test('a save brought in never goes over a damaged slot or a newer one', () => {
  expect(importSlot([row('auto', 0), newer, broken('2'), row('3', 8)])).toBe('3')
  expect(importSlot([row('auto', 0), newer, kept('2', 1), broken('3')])).toBeUndefined()
  expect(importSlot([row('auto', 0), row('1', 0), broken('2'), row('3', 8)])).toBe('1')
})
