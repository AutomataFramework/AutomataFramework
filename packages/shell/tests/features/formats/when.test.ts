import { expect, test } from 'bun:test'
import { screenSchema } from '../../../src/formats/screen-schemas.ts'
import { deviceShows } from '../../../src/frames/shows.ts'

const items = [
  { type: 'button', id: 'b', label: 'x', does: 'y' },
  { type: 'text', id: 'e', words: 'x' },
  { type: 'image', id: 'i', asset: 'a' },
  { type: 'slider', id: 's', label: 'x', setting: 'master' },
  { type: 'steps', id: 't', label: 'x', setting: 'graphics', levels: ['a', 'b', 'c', 'd'] },
  { type: 'switch', id: 'w', label: 'x', setting: 'mute' },
  { type: 'list', id: 'l', from: 'controls' },
]
const screen = (when: string) => ({
  format: 2,
  id: 's',
  kind: 'screen',
  items: items.map((one) => Object.assign({}, one, { when })),
})

test('any part of a screen may follow a device: has-pad, has-touch or has-keys', () => {
  for (const when of ['has-pad', 'has-touch', 'has-keys'])
    expect(screenSchema.safeParse(screen(when)).success).toBe(true)
  expect(screenSchema.safeParse(screen('has-mouse')).success).toBe(false)
})

test('a part that follows a device shows only while the page has it; any other part is left to its own rule', () => {
  const has = { keys: true, pad: false, touch: false }
  expect(deviceShows('has-keys', has)).toBe(true)
  expect(deviceShows('has-pad', has)).toBe(false)
  expect(deviceShows('has-touch', has)).toBe(false)
  expect(deviceShows('has-save', has)).toBeUndefined()
  expect(deviceShows(undefined, has)).toBeUndefined()
})

test('a New Game+ button accepts can-plus', () => {
  const button = { type: 'button', id: 'plus', label: 'again', does: 'new-game-plus', when: 'can-plus' } as const
  expect(screenSchema.parse({ format: 2, id: 'menu', kind: 'screen', items: [button] }).items).toEqual([button])
})
