// A key pressed on a menu is the menu's, as a pad button is: Enter that pressed "New game" is still held as play
// starts, and must not be a game press until it is let go and pressed again. A key held for a stick still moves.
import { expect, test } from 'bun:test'
import { type Controls, defaultBindings } from '../../../src/index.ts'
import { readInputs } from '../../../src/browser.ts'

const controls: Controls = {
  format: 1,
  id: 'controls',
  actions: [
    { id: 'move', label: 'Move', kind: 'stick', keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], pad: [] },
    { id: 'change', label: 'Change colour', kind: 'button', keys: ['Enter'], pad: [] },
    { id: 'shout', label: 'Shout', kind: 'button', keys: ['KeyS'], pad: [], canTap: true },
  ],
  players: [],
}

/** Sends a key going down or up on a stand-in page. */
function standIn(tap: string[] = []) {
  const page = new EventTarget()
  const bindings = defaultBindings(controls)
  for (const own of bindings) own.tap = tap
  const reader = readInputs(controls, bindings, { events: page, pads: () => [] })
  const key = (code: string, down: boolean): void => {
    const event = new Event(down ? 'keydown' : 'keyup')
    Object.assign(event, { code })
    page.dispatchEvent(event)
  }
  return { reader, key, read: () => reader.read()[0] }
}

test('Enter held from "New game" as play starts is not the game press, until it is let go and pressed again', () => {
  const { reader, key, read } = standIn()
  key('Enter', true)
  reader.forget()
  expect(read()?.down).toEqual([])
  expect(read()?.down).toEqual([])
  key('Enter', false)
  expect(read()?.down).toEqual([])
  key('Enter', true)
  expect(read()?.down).toEqual(['change'])
})

test('a key marked tap held from the menu does not switch on as play starts', () => {
  const { reader, key, read } = standIn(['shout'])
  key('KeyS', true)
  reader.forget()
  expect(read()?.down).toEqual([])
  key('KeyS', false)
  key('KeyS', true)
  expect(read()?.down).toEqual(['shout'])
})

test('an arrow held from the menu as play starts walks at once: a stick takes a held key, as it takes a held pad stick', () => {
  const { reader, key, read } = standIn()
  key('ArrowRight', true)
  reader.forget()
  expect(read()?.sticks.move).toEqual([1, 0])
})

test('a button key held through pause and back to play, pressed in play, stays held', () => {
  const { reader, key, read } = standIn()
  key('Enter', true)
  expect(read()?.down).toEqual(['change'])
  reader.forget()
  expect(read()?.down).toEqual(['change'])
})

test('a button key held from play through a pause made by a click or the pad, repeating as a held key does, stays held', () => {
  const { reader, key, read } = standIn()
  key('Enter', true)
  expect(read()?.down).toEqual(['change'])
  // Nothing reads while the pause menu is up; the held key repeats its keydown there.
  key('Enter', true)
  key('Enter', true)
  reader.forget()
  expect(read()?.down).toEqual(['change'])
})

test('keys polled inside a game screen wait for release, including directions', () => {
  const { reader, key, read } = standIn()
  key('ArrowRight', true)
  key('Enter', true)
  read()
  reader.forget('game-screen')
  expect(read()).toEqual({ down: [], sticks: {} })
  key('ArrowRight', false)
  key('Enter', false)
  key('ArrowRight', true)
  key('Enter', true)
  expect(read()).toEqual({ down: ['change'], sticks: { move: [1, 0] } })
})
