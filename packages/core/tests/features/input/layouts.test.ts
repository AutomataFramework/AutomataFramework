import { expect, test } from 'bun:test'
import { type Controls, coreKinds, layoutBindings } from '../../../src/index.ts'
import { readInputs } from '../../../src/browser.ts'

const controls: Controls = {
  format: 2,
  id: 'controls',
  actions: [
    { id: 'move', label: 'Move', kind: 'stick', keys: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], pad: ['stick:left'] },
    { id: 'jump', label: 'Jump', kind: 'button', keys: ['Space'], pad: ['button:0'], canTap: true },
    { id: 'look', label: 'Look', kind: 'button', keys: ['KeyL'], pad: ['button:3'] },
  ],
  players: [{ id: 'player-1' }, { id: 'player-2', keys: { jump: ['KeyI'] } }],
  layouts: [
    { id: 'normal' },
    {
      id: 'arrows',
      label: 'arrowKeys',
      says: 'arrowKeysSays',
      keys: { move: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], jump: ['ArrowUp', 'KeyX'] },
    },
    { id: 'easier', label: 'easier', tap: ['jump'], early: { jump: 0.2 }, pad: { jump: ['button:1'] } },
  ],
}
const schema = () => coreKinds.controls.schema
const problems = (file: unknown): string[] => {
  const result = schema().safeParse(file)
  return result?.success ? [] : (result?.error.issues.map((issue) => issue.message) ?? ['no schema'])
}

test('a controls file may list layouts, and one with none is still a good file', () => {
  expect(problems(controls)).toEqual([])
  const { layouts: _, ...without } = controls
  expect(problems(without)).toEqual([])
})

test('a layout naming an action the file does not have, a tap on a stick, or an early time over 0.5 s is refused', () => {
  const bad = (layout: Record<string, unknown>): string[] =>
    problems({ ...controls, layouts: [{ id: 'normal' }, { id: 'other', label: 'other', ...layout }] })
  expect(bad({ keys: { fly: ['KeyF'] } }).join()).toContain('"fly"')
  expect(bad({ tap: ['move'] }).join()).toContain('stick')
  expect(bad({ tap: ['look'] }).join()).toContain('tap')
  expect(bad({ early: { jump: 0.6 } }).join()).toContain('0.5')
  expect(bad({ early: { jump: -0.1 } }).length).toBeGreaterThan(0)
  expect(problems({ ...controls, layouts: [{ id: 'a' }, { id: 'a', label: 'again' }] }).join()).toContain('twice')
  // Only the first layout may go without a name: it is "Normal".
  expect(problems({ ...controls, layouts: [{ id: 'a' }, { id: 'b' }] }).join()).toContain('name')
})

test("a layout's bindings: its keys, pad, taps and early times for player 1, the file's own for the rest", () => {
  const [one, two] = layoutBindings(controls, 'easier')
  expect(one).toEqual({
    keys: { move: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], jump: ['Space'], look: ['KeyL'] },
    pad: { move: ['stick:left'], jump: ['button:1'], look: ['button:3'] },
    mouse: { move: [], jump: [], look: [] },
    tap: ['jump'],
    // 0.2 s is 12 ticks of 60 a second.
    early: { jump: 12 },
  })
  expect(two?.keys.jump).toEqual(['KeyI'])
  expect(two?.tap).toEqual([])
  expect(layoutBindings(controls, 'arrows')[0]?.keys.jump).toEqual(['ArrowUp', 'KeyX'])
})

test('an unknown layout, or a file with none, gives the file own bindings', () => {
  const plain = layoutBindings(controls, 'normal')
  expect(layoutBindings(controls, 'gone')).toEqual(plain)
  const { layouts: _, ...without } = controls
  expect(layoutBindings(without, 'easier')).toEqual(plain)
  expect(plain[0]?.early).toBeUndefined()
})

test("the reader puts a player's early times on that player's input, and nothing when the bindings have none", () => {
  const events = new EventTarget()
  const reader = readInputs(controls, layoutBindings(controls, 'easier'), { events, pads: () => [] })
  const [one, two] = reader.read()
  expect(one?.early).toEqual({ jump: 12 })
  expect(two?.early).toBeUndefined()
  reader.stop()
})
