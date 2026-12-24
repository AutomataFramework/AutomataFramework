import { expect, test } from 'bun:test'
import { screenSchema, sliderRanges } from '../../../src/formats/screen-schemas.ts'

const screen = (...items: unknown[]) => ({ format: 2, id: 'access', kind: 'screen', title: 'accessibility', items })
const parsed = (...items: unknown[]) => screenSchema.safeParse(screen(...items))
const row = { type: 'switch', id: 'narrate', label: 'narrate', setting: 'narrate' } as const

test('a drop-down is a section row: a heading and its rows, with padLabel and when kept as written', () => {
  const section = {
    type: 'section',
    id: 'keys',
    label: 'yourKeys',
    padLabel: 'yourButtons',
    when: 'has-buttons',
    items: [row, { id: 'list', type: 'list', from: 'controls' }],
  } as const
  const result = parsed(section)
  expect(result.success).toBe(true)
  expect(result.data?.items[0] as unknown).toEqual(section)
  expect(parsed({ type: 'section', id: 'seeing', label: 'seeing', items: [row] }).success).toBe(true)
})

test('a drop-down inside a drop-down, and one with no rows, are refused', () => {
  const inner = { type: 'section', id: 'inner', label: 'seeing', items: [row] }
  expect(parsed({ type: 'section', id: 'outer', label: 'playing', items: [inner] }).success).toBe(false)
  expect(parsed({ type: 'section', id: 'empty', label: 'playing', items: [] }).success).toBe(false)
  expect(parsed({ type: 'section', id: 'nowords', items: [row] }).success).toBe(false)
})

test('"has-buttons" is a drop-down’s when; "has-replay" a button’s; a list may come "from": "tap"', () => {
  expect(parsed({ type: 'section', id: 'keys', label: 'yourKeys', when: 'has-coffee', items: [row] }).success).toBe(
    false,
  )
  const watch = { type: 'button', id: 'watch', label: 'watchReplay', does: 'watch-replay', when: 'has-replay' }
  expect(parsed(watch).success).toBe(true)
  const list = parsed({ id: 'taps', type: 'list', from: 'tap' })
  expect(list.success).toBe(true)
  expect(list.data?.items[0] as unknown).toEqual({ id: 'taps', type: 'list', from: 'tap' })
})

test('one table says each slider’s lowest value, step and "%": Game speed 50 to 100 in tens with "%"', () => {
  expect(sliderRanges.gameSpeed).toEqual({ lowest: 50, step: 10, percent: true })
  expect(sliderRanges.touchOpacity).toEqual({ lowest: 30, step: 5 })
  expect(sliderRanges.music).toBeUndefined()
  expect(parsed({ type: 'slider', id: 'speed', label: 'gameSpeed', setting: 'gameSpeed' }).success).toBe(true)
})
