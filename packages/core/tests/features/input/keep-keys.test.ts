// A key bound to the game, pressed in play, is the game's: Tab as `next` must not also move the browser's focus (which
// blurs the window and pauses the game). On every screen, and with Control, Command or Alt held, the browser keeps it.
import { expect, test } from 'bun:test'
import { type Controls, defaultBindings } from '../../../src/index.ts'
import { readInputs } from '../../../src/browser.ts'

const controls: Controls = {
  format: 1,
  id: 'controls',
  actions: [
    { id: 'next', label: 'Next', kind: 'button', keys: ['Tab'], pad: [], touch: false },
    { id: 'use', label: 'Use', kind: 'button', keys: ['KeyE'], pad: [], touch: false },
  ],
  players: [{}, { keys: { use: ['KeyO'] } }],
}

function standIn() {
  const page = new EventTarget()
  const bindings = defaultBindings(controls)
  const reader = readInputs(controls, bindings, { events: page, pads: () => [] })
  /** Sends a key going down and says whether the page's own action for it was stopped. */
  const kept = (code: string, held: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean } = {}): boolean => {
    const event = new Event('keydown', { cancelable: true })
    Object.assign(event, { code, ctrlKey: false, metaKey: false, altKey: false, ...held })
    page.dispatchEvent(event)
    const up = new Event('keyup')
    Object.assign(up, { code })
    page.dispatchEvent(up)
    return event.defaultPrevented
  }
  return { reader, bindings, kept }
}

test('in play, a key bound to the game is kept from the browser, a key bound to nothing is not', () => {
  const { reader, kept } = standIn()
  reader.inPlay(true)
  expect(kept('Tab')).toBe(true)
  expect(kept('KeyE')).toBe(true)
  // Player 2's own key counts too.
  expect(kept('KeyO')).toBe(true)
  expect(kept('KeyQ')).toBe(false)
  expect(kept('F5')).toBe(false)
})

test('with Control, Command or Alt held, the browser keeps its shortcut', () => {
  const { reader, kept } = standIn()
  reader.inPlay(true)
  expect(kept('Tab', { ctrlKey: true })).toBe(false)
  expect(kept('Tab', { metaKey: true })).toBe(false)
  expect(kept('Tab', { altKey: true })).toBe(false)
})

test('on a screen (not in play, as at the start), Tab walks focus as always', () => {
  const { reader, kept } = standIn()
  expect(kept('Tab')).toBe(false)
  reader.inPlay(true)
  reader.inPlay(false)
  expect(kept('Tab')).toBe(false)
  expect(kept('KeyE')).toBe(false)
})

test('a remap counts at once: the new key is kept, the old one is the browser again', () => {
  const { reader, bindings, kept } = standIn()
  reader.inPlay(true)
  const [first, second] = bindings
  if (!first || !second) throw new Error('no bindings')
  first.keys.next = ['KeyN']
  expect(kept('KeyN')).toBe(true)
  // Player 2 still has Tab for `next`.
  expect(kept('Tab')).toBe(true)
  second.keys.next = ['KeyM']
  expect(kept('Tab')).toBe(false)
})

test('the key is still read as the game press while it is kept', () => {
  const page = new EventTarget()
  const reader = readInputs(controls, defaultBindings(controls), { events: page, pads: () => [] })
  reader.inPlay(true)
  const event = new Event('keydown', { cancelable: true })
  Object.assign(event, { code: 'Tab' })
  page.dispatchEvent(event)
  expect(event.defaultPrevented).toBe(true)
  expect(reader.read()[0]?.down).toEqual(['next'])
})
