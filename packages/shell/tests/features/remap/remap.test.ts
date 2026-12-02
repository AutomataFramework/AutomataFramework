import { expect, test } from 'bun:test'
import { mouseButtons, mouseSticks } from '@automataframework/core'
import {
  bindKey,
  bindMouse,
  bindPad,
  canTake,
  keyName,
  mouseInput,
  mouseWord,
  padName,
  setTap,
} from '../../../src/features/remap/remap.ts'
import { createPadReader } from '../../../src/features/remap/pad.ts'

const two = [
  { keys: { jump: ['Space'], fire: ['KeyF'] }, pad: { jump: ['button:0'], fire: ['button:2'] }, tap: [] },
  { keys: { jump: ['KeyQ'], fire: ['KeyE'] }, pad: { jump: ['button:0'], fire: ['button:2'] }, tap: [] },
]

const buttons = {
  actions: [
    { id: 'jump', label: 'Jump', kind: 'button' as const, keys: ['Space'], pad: ['button:0'] },
    { id: 'fire', label: 'Fire', kind: 'button' as const, keys: ['KeyF'], pad: ['button:2'] },
  ],
  defaults: two,
}

test('a remap onto a key or pad button another action has swaps them, and leaves player 2 alone', () => {
  const next = bindKey(two, 0, 'jump', 'KeyF', buttons)
  expect(next[0]?.keys).toEqual({ jump: ['KeyF'], fire: ['Space'] })
  expect(next[1]).toBe(two[1])
  expect(bindPad(two, 0, 'fire', 'button:0')[0]?.pad).toEqual({ jump: ['button:2'], fire: ['button:0'] })
  // A key nobody has is simply taken, and nothing else moves.
  expect(bindKey(two, 0, 'jump', 'KeyJ', buttons)[0]?.keys).toEqual({ jump: ['KeyJ'], fire: ['KeyF'] })
})

const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
const stickGame = {
  actions: [
    { id: 'move', label: 'Move', kind: 'stick' as const, keys: arrows, pad: [] },
    { id: 'change', label: 'Change colour', kind: 'button' as const, keys: ['Space'], pad: [] },
  ],
  defaults: [{ keys: { move: arrows, change: ['Space'] }, pad: {}, tap: [] }],
}

test("a button given a stick's arrow swaps: the stick gets the button's old key in that place, the rest stay", () => {
  const swapped = bindKey(stickGame.defaults, 0, 'change', 'ArrowLeft', stickGame)
  expect(swapped[0]?.keys).toEqual({ move: ['Space', 'ArrowRight', 'ArrowUp', 'ArrowDown'], change: ['ArrowLeft'] })
  // Once no button has the arrow, it goes back to its place on the stick.
  expect(bindKey(swapped, 0, 'change', 'KeyJ', stickGame)[0]?.keys).toEqual({ move: arrows, change: ['KeyJ'] })
  // A button with no key that takes an arrow leaves that place empty until the arrow is free again.
  const none = [{ keys: { move: arrows, change: [] }, pad: {}, tap: [] }]
  const empty = bindKey(none, 0, 'change', 'ArrowUp', stickGame)
  expect(empty[0]?.keys.move).toEqual(['ArrowLeft', 'ArrowRight', '', 'ArrowDown'])
  expect(bindKey(empty, 0, 'change', 'KeyJ', stickGame)[0]?.keys.move).toEqual(arrows)
  // Two swaps in a row, then a key nobody has: every arrow goes back, however the places were shuffled.
  const twice = bindKey(swapped, 0, 'change', 'ArrowRight', stickGame)
  expect(twice[0]?.keys.move).toEqual(['Space', 'ArrowLeft', 'ArrowUp', 'ArrowDown'])
  expect(bindKey(twice, 0, 'change', 'KeyJ', stickGame)[0]?.keys.move).toEqual(arrows)
})

test('Escape and Tab stay the shell keys; key caps read as people say them', () => {
  expect(canTake('Escape')).toBe(false)
  expect(canTake('Tab')).toBe(false)
  expect(canTake('KeyJ')).toBe(true)
  expect([keyName('KeyJ'), keyName('Digit4'), keyName('ArrowUp'), keyName('Space')]).toEqual(['J', '4', '↑', 'Space'])
  expect(padName('button:0')).toBe('Pad 1')
})

test('tap instead of hold sets only the actions that allow it, for every player', () => {
  const actions = [
    { id: 'jump', label: 'jump', kind: 'button' as const, keys: [], pad: [], canTap: true },
    { id: 'fire', label: 'fire', kind: 'button' as const, keys: [], pad: [] },
  ]
  expect(setTap(two, actions, true).map((b) => b.tap)).toEqual([['jump'], ['jump']])
  expect(setTap(two, actions, false).map((b) => b.tap)).toEqual([[], []])
})

test('a pad press on the screens counts once, when it starts, and the stick works as the d-pad', () => {
  const pad = { connected: true, index: 0, buttons: [] as { pressed: boolean }[], axes: [0, 0] }
  const set = (pressed: number[], axes = [0, 0]): void => {
    pad.buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) }))
    pad.axes = axes
  }
  const reader = createPadReader(() => [pad as unknown as Gamepad])
  set([13])
  expect(reader.poll().commands).toEqual(['down'])
  expect(reader.poll().commands).toEqual([])
  set([], [0, -0.9])
  expect(reader.poll().commands).toEqual(['up'])
  set([0])
  expect(reader.poll()).toEqual({ commands: ['press'], button: 0 })
  set([3])
  expect(reader.poll()).toEqual({ commands: [], button: 3 })
  expect(createPadReader(() => [null]).poll()).toEqual({ commands: [], button: undefined })
})

test('a mouse remap puts the action on that click or scroll, swapped with the other action', () => {
  const withMouse = two.map((own) => ({ ...own, mouse: { jump: ['click:right'], fire: [] } }))
  const next = bindMouse(withMouse, 0, 'fire', 'click:right')
  expect(next[0]?.mouse).toEqual({ jump: [], fire: ['click:right'] })
  expect(next[1]).toBe(withMouse[1])
  // When the action had a click of its own, the other action gets it: a swap.
  const both = two.map((own) => ({ ...own, mouse: { jump: ['click:right'], fire: ['click:left'] } }))
  expect(bindMouse(both, 0, 'fire', 'click:right')[0]?.mouse).toEqual({ jump: ['click:left'], fire: ['click:right'] })
  // Bindings kept from before the mouse get a mouse list for the action.
  expect(bindMouse(two, 0, 'jump', 'scroll:up')[0]?.mouse).toEqual({ jump: ['scroll:up'] })
})

test('a mouse press or a scroll while remapping is named as the input it gives', () => {
  expect(mouseInput({ type: 'pointerdown', button: 2, ctrlKey: false })).toBe('click:right')
  expect(mouseInput({ type: 'pointerdown', button: 0, ctrlKey: true })).toBe('click:right')
  expect(mouseInput({ type: 'pointerdown', button: 1, ctrlKey: false })).toBe('click:middle')
  expect(mouseInput({ type: 'pointerdown', button: 4, ctrlKey: false })).toBeUndefined()
  expect(mouseInput({ type: 'wheel', deltaX: 2, deltaY: -30, ctrlKey: false })).toBe('scroll:up')
  expect(mouseInput({ type: 'wheel', deltaX: 40, deltaY: 5, ctrlKey: false })).toBe('scroll:right')
  expect(mouseInput({ type: 'wheel', deltaX: 0, deltaY: -5, ctrlKey: true })).toBe('pinch:out')
  expect(mouseInput({ type: 'wheel', deltaX: 0, deltaY: 0, ctrlKey: false })).toBeUndefined()
})

test('every mouse input has a name in words', () => {
  for (const id of [...mouseButtons, ...mouseSticks]) expect(mouseWord(id)).toMatch(/^[a-z][A-Za-z]+$/)
})
