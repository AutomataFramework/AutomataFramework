// A pad button pressed on a menu is the menu's. The screens act on a pad button as it goes down, so it is still held
// when play starts or comes back: that hold must not be the game's press until it is let go and pressed again.
import { expect, test } from 'bun:test'
import { type Controls, defaultBindings } from '../../../src/index.ts'
import { readInputs } from '../../../src/browser.ts'

const controls: Controls = {
  format: 1,
  id: 'controls',
  actions: [
    { id: 'move', label: 'Move', kind: 'stick', keys: [], pad: ['stick:left', 'dpad'] },
    { id: 'change', label: 'Change colour', kind: 'button', keys: ['Space'], pad: ['button:0'] },
    { id: 'shout', label: 'Shout', kind: 'button', keys: [], pad: ['button:2'], canTap: true },
  ],
  players: [],
}

/** A stand-in pad whose buttons and axes a test sets by hand. */
function standIn(tap: string[] = []) {
  const pad = {
    connected: true,
    index: 0,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  }
  const hold = (button: number, down: boolean): void =>
    void ((pad.buttons[button] as { pressed: boolean }).pressed = down)
  const bindings = defaultBindings(controls)
  for (const own of bindings) own.tap = tap
  const reader = readInputs(controls, bindings, {
    events: new EventTarget(),
    pads: () => [pad as unknown as Gamepad],
  })
  return { pad, hold, reader, down: () => reader.read()[0]?.down ?? [] }
}

test('A held from the menu as play starts is not the game press, until it is let go and pressed again', () => {
  const { hold, reader, down } = standIn()
  hold(0, true)
  reader.forget()
  expect(down()).toEqual([])
  expect(down()).toEqual([])
  hold(0, false)
  expect(down()).toEqual([])
  hold(0, true)
  expect(down()).toEqual(['change'])
})

test('a pad button pressed after play starts is the game press at once', () => {
  const { hold, reader, down } = standIn()
  reader.forget()
  hold(0, true)
  expect(down()).toEqual(['change'])
})

test('a button marked tap held from the menu does not switch on as play starts', () => {
  const { hold, reader, down } = standIn(['shout'])
  hold(2, true)
  reader.forget()
  expect(down()).toEqual([])
  hold(2, false)
  expect(down()).toEqual([])
  hold(2, true)
  expect(down()).toEqual(['shout'])
  hold(2, false)
  expect(down()).toEqual(['shout'])
})

test('the stick and the d-pad held as play starts still move: only button presses wait to be let go', () => {
  const { pad, hold, reader } = standIn()
  pad.axes[0] = 1
  hold(15, true)
  reader.forget()
  expect(reader.read()[0]?.sticks.move).toEqual([1, 0])
})

test('a game screen keeps held d-pad and stick movement until each returns to rest', () => {
  const { reader, pad, hold } = standIn()
  hold(13, true)
  pad.axes[0] = 1
  reader.forget('game-screen')
  expect(reader.read()[0]?.sticks).toEqual({})
  hold(13, false)
  reader.read()
  hold(13, true)
  expect(reader.read()[0]?.sticks.move).toEqual([0, 1])
  pad.axes[0] = 0
  reader.read()
  pad.axes[0] = 1
  expect(reader.read()[0]?.sticks.move).toEqual([1, 0])
})
