// Step 8: which rows of a screen show. Criterion 10 (`has-replay` reads whether a finished round is kept, never the
// saves) and criterion 17 (`has-buttons`; a drop-down none of whose rows show is not shown).
import { expect, test } from 'bun:test'
import type { Item } from '../../../src/features/formats/formats.ts'
import { type Now, deviceShows, shows } from '../../../src/features/shows/shows.ts'

const now = (more: Partial<Now> = {}): Now => ({
  has: { keys: true, pad: false, touch: false },
  saved: false,
  replay: false,
  sharpScreen: false,
  readableFont: true,
  canBuzz: false,
  fullscreen: true,
  layouts: true,
  canTap: true,
  ...more,
})
const watch: Item = { type: 'button', id: 'watch', label: 'watchReplay', does: 'watch-replay', when: 'has-replay' }
const narrate: Item = { type: 'switch', id: 'narrate', label: 'narrate', setting: 'narrate' }
const keys: Item = { type: 'list', from: 'controls' }
const section = (items: Item[], when?: 'has-buttons'): Item =>
  ({ type: 'section', id: 'keys', label: 'yourKeys', items, ...(when ? { when } : {}) }) as Item

test('"Watch the replay" is hidden with no round kept, though a save exists', () => {
  expect(shows(watch, now({ saved: true, replay: false }))).toBe(false)
})

test('"Watch the replay" shows with a round kept and no save', () => {
  expect(shows(watch, now({ saved: false, replay: true }))).toBe(true)
})

test('has-buttons follows keys or a pad: shown with either, hidden on touch alone', () => {
  expect(deviceShows('has-buttons', { keys: true, pad: false, touch: false })).toBe(true)
  expect(deviceShows('has-buttons', { keys: false, pad: true, touch: true })).toBe(true)
  expect(deviceShows('has-buttons', { keys: false, pad: false, touch: true })).toBe(false)
})

test('a drop-down shows while one of its rows shows, and its own when holds', () => {
  expect(shows(section([narrate]), now())).toBe(true)
  const touchOnly = now({ has: { keys: false, pad: false, touch: true } })
  expect(shows(section([narrate], 'has-buttons'), touchOnly)).toBe(false)
  expect(shows(section([narrate], 'has-buttons'), now())).toBe(true)
})

test('a drop-down none of whose rows show is not shown', () => {
  const touchOnly = now({ has: { keys: false, pad: false, touch: true } })
  // The key rows draw nothing without keys or a pad; the layout picker nothing with no layout to use.
  expect(shows(section([keys]), touchOnly)).toBe(false)
  expect(shows(section([{ type: 'list', from: 'layouts' }]), now({ layouts: false }))).toBe(false)
  expect(shows(section([watch]), now())).toBe(false)
  expect(shows(section([watch, narrate]), now())).toBe(true)
})

test('"Tap instead of hold" shows only when an action can be tapped', () => {
  expect(shows({ type: 'list', from: 'tap' }, now({ canTap: true }))).toBe(true)
  expect(shows({ type: 'list', from: 'tap' }, now({ canTap: false }))).toBe(false)
})

test('A26: a phone alone gets Buzz, a pad with a motor also gets strength', () => {
  const buzz: Item = { type: 'switch', id: 'buzz', label: 'buzz', setting: 'buzz', when: 'can-buzz' }
  const slider: Item = {
    type: 'slider',
    id: 'rumble',
    label: 'rumbleStrength',
    setting: 'rumbleStrength',
    when: 'has-pad',
  }
  const rows = (options: Partial<Now>) => [buzz, slider].filter((row) => shows(row, now(options)))
  const pad = { keys: true, pad: true, touch: false }
  expect(rows({})).toEqual([])
  expect(rows({ canBuzz: true })).toEqual([buzz])
  expect(rows({ has: pad })).toEqual([])
  expect(rows({ has: { ...pad, canRumblePad: true } })).toEqual([buzz, slider])
})

test('C69 C87 a finished game and a named difficulty file independently enable their rows', () => {
  const plus: Item = { type: 'button', id: 'plus', does: 'new-game-plus', label: 'newGamePlus', when: 'can-plus' }
  const levels: Item = { type: 'list', from: 'difficulty' }
  for (const saved of [false, true]) {
    expect(shows(plus, now({ saved }))).toBe(false)
    expect(shows(plus, now({ saved, canPlus: true }))).toBe(true)
    expect(shows(section([levels]), now({ saved }))).toBe(false)
    expect(shows(section([levels]), now({ saved, difficulty: true }))).toBe(true)
  }
})
