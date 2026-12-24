import { expect, test } from 'bun:test'
import { parseJson } from '../../../src/kinds/locate.ts'
import { sayAll } from '../../../src/kinds/say.ts'
import { type Controls, coreKinds, defaultBindings } from '../../../src/index.ts'

const controls: Controls = {
  format: 2,
  id: 'controls',
  actions: [
    { id: 'move', label: 'Move', kind: 'stick', keys: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], pad: ['stick:left'] },
    { id: 'jump', label: 'Jump', kind: 'button', keys: ['Space'], pad: ['button:0'], canTap: true },
  ],
  players: [{ id: 'player-1' }, { id: 'player-2', keys: { jump: ['KeyI'] } }],
}
const schema = () => coreKinds.controls.schema

test('the controls kind is in core own list and accepts good controls', () => {
  expect(schema().safeParse({ ...controls, kind: 'controls' }).success).toBe(true)
})

test('the controls kind refuses a stick without four keys, a repeated action and no actions', () => {
  const stick = structuredClone(controls)
  stick.actions[0]!.keys = ['KeyA']
  expect(schema().safeParse(stick).success).toBe(false)
  expect(schema().safeParse({ ...controls, actions: [controls.actions[1], controls.actions[1]] }).success).toBe(false)
  expect(schema().safeParse({ ...controls, actions: [] }).success).toBe(false)
})

test('touchStick: none reads as fixed, "floating" is kept, any other word is named with its file and line', () => {
  expect(schema().safeParse(controls).success).toBe(true)
  expect((controls as Controls).touchStick ?? 'fixed').toBe('fixed')
  const floating = schema().safeParse({ ...controls, touchStick: 'floating' })
  expect(floating?.success).toBe(true)
  expect((floating?.data as Controls | undefined)?.touchStick).toBe('floating')
  expect(schema().safeParse({ ...controls, touchStick: 'fixed' }).success).toBe(true)
  const text = JSON.stringify({ ...controls, touchStick: 'wobbly' }, null, 2)
  const parsed = parseJson(text)
  if (!parsed.ok) throw new Error(parsed.message)
  const wobbly = schema().safeParse(parsed.value)
  expect(wobbly?.success).toBe(false)
  if (!wobbly || wobbly.success) return
  const [found] = sayAll(wobbly.error.issues, {
    file: 'config/controls.json',
    kind: 'controls',
    value: parsed.value,
    lineOf: parsed.lineOf,
  })
  const line = text.split('\n').findIndex((row) => row.includes('"touchStick"')) + 1
  expect(found?.file).toBe('config/controls.json')
  expect(found?.line).toBe(line)
  expect(found?.message).toContain('"touchStick"')
})

test('"touch": false is kept, so the shell gives that action no standing touch button; no word means a button', () => {
  const read = (touch: unknown) => schema().safeParse({ ...controls, actions: [{ ...controls.actions[1], touch }] })
  expect((read(false)?.data as Controls | undefined)?.actions[0]?.touch).toBe(false)
  expect((read(true)?.data as Controls | undefined)?.actions[0]?.touch).toBe(true)
  expect((schema().safeParse(controls).data as Controls | undefined)?.actions[1]?.touch).toBeUndefined()
  expect(read('no')?.success).toBe(false)
})

test("default bindings: one per player, each player's own keys where given, nothing set to tap", () => {
  const [one, two] = defaultBindings(controls)
  expect(one).toEqual({
    keys: { move: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], jump: ['Space'] },
    pad: { move: ['stick:left'], jump: ['button:0'] },
    mouse: { move: [], jump: [] },
    tap: [],
  })
  expect(two?.keys.jump).toEqual(['KeyI'])
  expect(defaultBindings({ ...controls, players: [] })).toHaveLength(1)
})
test('move belongs to sticks and touch look names a stick and a button on their own lines', () => {
  const valid = {
    ...controls,
    actions: [{ ...controls.actions[0], mouse: ['move'] }, controls.actions[1]],
    aimHelp: true,
    touchLook: { drag: 'move', doubleTap: 'jump' },
  }
  expect(schema().safeParse(valid).success).toBe(true)
  expect(schema().safeParse({ ...valid, aimHelp: 1 }).success).toBe(false)
  expect(
    schema().safeParse({ ...valid, actions: [{ ...controls.actions[1], mouse: ['move'] }], touchLook: undefined })
      .success,
  ).toBe(false)
  for (const [field, name] of [
    ['drag', 'jump'],
    ['doubleTap', 'move'],
    ['drag', 'missing'],
    ['doubleTap', 'missing'],
  ] as const) {
    const text = JSON.stringify({ ...valid, touchLook: { ...valid.touchLook, [field]: name } }, null, 2)
    const parsed = parseJson(text)
    if (!parsed.ok) throw Error(parsed.message)
    const result = schema().safeParse(parsed.value)
    if (result.success) throw Error('accepted invalid touch look')
    const [problem] = sayAll(result.error.issues, {
      file: 'controls.json',
      kind: 'controls',
      value: parsed.value,
      lineOf: parsed.lineOf,
    })
    expect(problem?.line).toBe(text.split('\n').findIndex((line) => line.includes('"' + field + '"')) + 1)
  }
})
