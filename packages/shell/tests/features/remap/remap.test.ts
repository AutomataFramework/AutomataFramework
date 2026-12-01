import { expect, test } from 'bun:test'
import { bindKey, bindPad, canTake, keyName, padName, setTap } from '../../../src/features/remap/remap.ts'
import { createPadReader } from '../../../src/features/remap/pad.ts'

const two = [
  { keys: { jump: ['Space'], fire: ['KeyF'] }, pad: { jump: ['button:0'], fire: ['button:2'] }, tap: [] },
  { keys: { jump: ['KeyQ'], fire: ['KeyE'] }, pad: { jump: ['button:0'], fire: ['button:2'] }, tap: [] },
]

test('a remap puts the action on the new key alone, takes that key from the other action, and leaves player 2 alone', () => {
  const next = bindKey(two, 0, 'jump', 'KeyF')
  expect(next[0]?.keys).toEqual({ jump: ['KeyF'], fire: [] })
  expect(next[1]).toBe(two[1])
  expect(bindPad(two, 0, 'fire', 'button:0')[0]?.pad).toEqual({ jump: [], fire: ['button:0'] })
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
