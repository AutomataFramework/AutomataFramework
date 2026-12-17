import { expect, test } from 'bun:test'
import { loadGame, rulesSchema } from '../../../src/index.ts'

// oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
const rule = { id: 'gate', trigger: 'use', when: [], then: [{ type: 'addItem', name: 'key' }] }
const entry = { id: 'gates', kind: 'rules', path: 'content/gates.json' }
const manifest = {
  format: 1,
  id: 'game',
  name: 'Game',
  size: [320, 180],
  languages: ['en'],
  start: 'play',
  content: [entry],
  assets: [],
}

const cases = [
  { change: { repeat: 'cooldown' }, field: 'repeat', fix: 'Add "cooldownTicks"' },
  { change: { cooldownTicks: 3 }, field: 'cooldownTicks', fix: 'Remove "cooldownTicks"' },
  // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
  { change: { then: [] }, field: 'then', fix: 'Add at least one action' },
  { change: { when: [{ type: 'item', name: 'key' }] }, field: 'when.0', fix: 'Give the item an "atLeast" or "atMost"' },
  {
    change: { when: [{ type: 'item', name: 'key', atLeast: 2, atMost: 1 }] },
    field: 'atLeast',
    fix: 'Make "atLeast" no greater',
  },
  ...['>=', '>', '<=', '<'].map((operator) => ({
    change: { when: [{ type: 'quality', name: 'open', is: operator, value: false }] },
    field: 'is',
    fix: 'Use "==" or "!="',
  })),
]

for (const { change, field, fix } of cases)
  test(`a bad rule names its file, line, field and fix for ${JSON.stringify(change)}`, async () => {
    const file = { format: 1, id: 'gates', kind: 'rules', rules: [{ ...rule, ...change }] }
    expect(rulesSchema.safeParse(file).success).toBe(false)
    const text = JSON.stringify(file, null, 2)
    const checked = await loadGame(async (path) => (path === 'automata.json' ? JSON.stringify(manifest) : text))
    if (checked.ok) throw new Error('The bad file passed.')
    const lines = text.split('\n')
    const line =
      field === 'when.0'
        ? lines.findIndex((row) => row.includes('"when":')) + 2
        : lines.findIndex((row) => row.includes(`"${field}":`)) + 1
    expect(line).toBeGreaterThan(1)
    expect(checked.problems).toEqual([
      { file: entry.path, line, message: expect.stringContaining(field), fix: expect.stringContaining(fix) },
    ])
  })

test('within a file the duplicate rule id is blamed on its second occurrence', async () => {
  const file = { format: 1, id: 'gates', kind: 'rules', rules: [rule, rule] }
  const text = JSON.stringify(file, null, 2)
  const checked = await loadGame(async (path) => (path === 'automata.json' ? JSON.stringify(manifest) : text))
  if (checked.ok) throw new Error('The duplicate passed.')
  expect(checked.problems).toEqual([
    {
      file: entry.path,
      line: text.split('\n').lastIndexOf('      "id": "gate",') + 1,
      message: expect.stringContaining('rules.1.id'),
      fix: expect.stringContaining('Give each rule its own id'),
    },
  ])
})
