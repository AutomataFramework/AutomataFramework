import { expect, test } from 'bun:test'
import type { Action } from '@automataframework/core'
import { presetChanges } from '../../../src/features/access/presets.ts'
import type { Settings } from '../../../src/features/settings/settings.ts'

const actions: Action[] = [
  { id: 'move', label: 'move', kind: 'stick', keys: [], pad: [] },
  { id: 'jump', label: 'jump', kind: 'button', keys: [], pad: [], canTap: true },
]
const start: Settings = {
  language: 'en',
  master: 80,
  music: 60,
  effects: 80,
  background: 70,
  mute: false,
  textSize: 0,
  contrast: 0,
  motion: 0,
  palette: 0,
  readableFont: false,
  bindings: [{ keys: {}, pad: {}, tap: [] }],
  touch: [],
  frameCounter: false,
  graphics: 0,
  buzz: true,
  languagePicked: true,
  languageBefore: '',
  flashSeen: true,
  gpuNoted: false,
  narrate: false,
  captions: false,
  soundCues: false,
  presets: [],
  presetKept: {},
  layout: '',
  touchOpacity: 100,
  gameSpeed: 100,
}
const places = [
  { from: 'left' as const, across: 76, up: 76, size: 1 },
  { from: 'right' as const, across: 62, up: 50, size: 1.25 },
]
const apply = (now: Settings, name: 'seeing' | 'hearing' | 'buttons', on: boolean, readable = false): Settings => ({
  ...now,
  ...presetChanges(name, on, { now, start, actions, places, readable }),
})

test('Help seeing: bigger text, more contrast, menus read aloud and sound cues; off puts back what it changed', () => {
  const on = apply(start, 'seeing', true)
  expect([on.textSize, on.contrast, on.narrate, on.soundCues, on.presets]).toEqual([2, 1, true, true, ['seeing']])
  // It never makes a bigger choice smaller.
  expect(apply({ ...start, contrast: 2 }, 'seeing', true).contrast).toBe(2)
  const off = apply(on, 'seeing', false)
  expect(off).toEqual(start)
})

test('Help seeing also turns on the letters made for dyslexia where the game has the font, and off puts them back', () => {
  const on = apply(start, 'seeing', true, true)
  expect([on.readableFont, on.textSize, on.narrate]).toEqual([true, 2, true])
  expect(apply(on, 'seeing', false, true)).toEqual(start)
  // Turned on by the player before, the letters stay on when Help seeing goes off.
  const already = { ...start, readableFont: true }
  expect(apply(apply(already, 'seeing', true, true), 'seeing', false, true).readableFont).toBe(true)
})

test('without the font, Help seeing leaves the letters alone: no switch, and nothing set that does nothing', () => {
  const on = apply(start, 'seeing', true, false)
  expect(on.readableFont).toBe(false)
  expect(apply(on, 'seeing', false, false)).toEqual(start)
})

test('Help hearing shows sounds as words; Help with buttons taps instead of holds and makes the buttons biggest', () => {
  const hearing = apply(start, 'hearing', true)
  expect([hearing.captions, hearing.presets]).toEqual([true, ['hearing']])
  const buttons = apply(hearing, 'buttons', true)
  expect(buttons.bindings[0]?.tap).toEqual(['jump'])
  // The layout grows as one around its corners until its biggest control is the biggest size (criterion 12), every
  // distance by how much the most grown control grew: the stick, 1 to 1.25 (the arc mockup keeps its gaps this way).
  expect(buttons.touch.map((p) => p.size)).toEqual([1.25, 1.5])
  expect(buttons.touch.map((p) => [p.from, p.across, p.up])).toEqual([
    ['left', 76 * 1.25, 76 * 1.25],
    ['right', 62 * 1.25, 50 * 1.25],
  ])
  expect(buttons.presets).toEqual(['hearing', 'buttons'])
  const off = apply(buttons, 'buttons', false)
  expect(off.bindings[0]?.tap).toEqual([])
  // The controls go back to where the controls file draws them, as before the preset (no places of the player's own).
  expect(off.touch).toEqual([])
  expect(off.captions).toBe(true)
})

test('Help with buttons on six buttons: the main one is the biggest size and the others one smaller', () => {
  const six = [
    { from: 'left' as const, across: 76, up: 76, size: 1 },
    { from: 'right' as const, across: 62, up: 51, size: 1 },
    ...[0, 1, 2, 3, 4].map(() => ({ from: 'right' as const, across: 153, up: 51, size: 0.75 })),
  ]
  const on = {
    ...start,
    ...presetChanges('buttons', true, { now: start, start, actions, places: six, readable: false }),
  }
  expect(on.touch.map((p) => p.size)).toEqual([1.5, 1.5, 1.25, 1.25, 1.25, 1.25, 1.25])
})

test('a preset is a starting point: a setting changed after it stays changed, and the preset stays on', () => {
  const on = apply(start, 'seeing', true)
  const edited = { ...on, textSize: 1 as const }
  expect(apply(edited, 'hearing', true).textSize).toBe(1)
  expect(apply(edited, 'hearing', true).presets).toEqual(['seeing', 'hearing'])
})

test('turned off, a preset puts back what it replaced, not how a first visit has it', () => {
  const biggest = { ...start, textSize: 1 as const, contrast: 2 as const }
  const off = apply(apply(biggest, 'seeing', true), 'seeing', false)
  expect([off.textSize, off.contrast, off.narrate]).toEqual([1, 2, false])
  const tapped = { ...start, bindings: [{ keys: {}, pad: {}, tap: ['jump'] }], touch: places }
  const back = apply(apply(tapped, 'buttons', true), 'buttons', false)
  expect(back.bindings[0]?.tap).toEqual(['jump'])
  expect(back.touch.map((p) => p.size)).toEqual([1, 1.25])
})

test('turned off, a preset leaves a setting the player changed after it as they left it', () => {
  const edited = { ...apply(start, 'seeing', true), textSize: 1 as const }
  const off = apply(edited, 'seeing', false)
  expect([off.textSize, off.contrast, off.narrate, off.presetKept]).toEqual([1, 0, false, {}])
})
