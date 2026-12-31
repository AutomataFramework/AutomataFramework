import { expect, test } from 'bun:test'
import { parseJson } from '../../../src/kinds/locate.ts'
import { sayAll } from '../../../src/kinds/say.ts'
import { controlsSchema, stickDirections } from '../../../src/index.ts'

const pair = ['KeyW', 'KeyS']
const incomplete = ['KeyA', ...pair]
const move = { id: 'move', label: 'Move', kind: 'stick', axis: 'vertical', keys: pair, pad: [] }
const controls = { format: 2, id: 'controls', kind: 'controls', actions: [move], players: [] }

test('G24: an axis stick accepts complete pairs of keys or none on the action, player and layout', () => {
  for (const axis of ['horizontal', 'vertical'] as const) {
    for (const keys of [pair, [...pair, 'ArrowUp', 'ArrowDown'], []]) {
      const parsed = controlsSchema.parse({
        ...controls,
        actions: [{ ...move, axis, keys }],
        players: [{ id: 'player-1', keys: { move: keys } }],
        layouts: [{ id: 'normal', keys: { move: keys } }],
      })
      expect(parsed.actions[0]?.axis).toBe(axis)
      expect(stickDirections(parsed.actions[0]!)).toEqual(axis === 'horizontal' ? ['left', 'right'] : ['up', 'down'])
    }
  }
  expect(stickDirections({})).toEqual(['left', 'right', 'up', 'down'])
})

function check(change: object, field: string, fix: string) {
  const text = JSON.stringify({ ...controls, ...change }, null, 2)
  const parsed = parseJson(text)
  if (!parsed.ok) throw new Error(parsed.message)
  const result = controlsSchema.safeParse(parsed.value)
  if (result.success) throw new Error('Accepted invalid controls')
  const problems = sayAll(result.error.issues, { ...parsed, kind: 'controls', file: 'config/controls.json' })
  const line = text.split('\n').findIndex((row) => row.includes('"' + field + '":')) + 1
  expect(problems).toMatchObject([{ file: 'config/controls.json', line, fix: expect.stringContaining(fix) }])
}

test('G24: each wrong key count and axis has a file, line and fix', () => {
  check({ actions: [{ ...move, keys: incomplete }] }, 'keys', 'up, down')
  check({ players: [{ id: 'player-1', keys: { move: incomplete } }] }, 'move', 'up, down')
  check({ layouts: [{ id: 'normal', keys: { move: incomplete } }] }, 'move', 'up, down')
  check({ actions: [{ ...move, axis: 'horizontal', keys: ['KeyA'] }] }, 'keys', 'left, right')
  check({ actions: [{ ...move, kind: 'button' }] }, 'axis', 'Remove')
  check({ actions: [{ ...move, axis: 'diagonal' }] }, 'axis', '"horizontal" or "vertical"')
})

test('a two-axis stick takes complete groups on actions, players and layouts', () => {
  const keys = ['KeyA', 'KeyD', ...pair, 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
  const actions = [{ ...move, axis: undefined, keys }]
  expect(
    controlsSchema.safeParse({
      ...controls,
      actions,
      players: [{ id: 'one', keys: { move: keys } }],
      layouts: [{ id: 'normal', keys: { move: keys } }],
    }).success,
  ).toBe(true)
  check({ actions: [{ ...actions[0], keys: keys.slice(1) }] }, 'keys', 'left, right, up, down')
})
