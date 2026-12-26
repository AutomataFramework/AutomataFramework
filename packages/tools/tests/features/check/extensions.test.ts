import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
import { extensionsFor } from '../../../src/check-content/packages/extensions.ts'
import { content } from '../../../src/export/content.ts'

function game(extensions: string[], kind?: string, fields: object = {}) {
  const cwd = templateGame()
  const path = join(cwd, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  if (kind) {
    manifest.content.unshift({ kind, id: 'one', path: 'content/one.json' })
    writeFileSync(
      join(cwd, 'public/content/one.json'),
      JSON.stringify({ format: 1, id: 'one', kind, ...fields }, null, 2),
    )
  }
  writeFileSync(path, JSON.stringify({ extensions, ...manifest }, null, 2))
  return cwd
}

test('E15: suggest the extension by name', async () => {
  expect(await cli(game(['itmes']), ['check'])).toEqual({
    code: 1,
    said: 'public/automata.json, line 3: "itmes" is not an extension. Did you mean "items"?',
  })
})
test('E16: name the missing extension at the reference', async () => {
  const cases: [string, string, string][] = [
    [game(['trade']), 'public/automata.json, line 3: "trade" needs "items".', 'items'],
    [game([], 'shop'), '"shop" files need the "trade" extension.', 'trade'],
    [
      game([], 'hud', { items: [{ type: 'minimap' }] }),
      'public/content/one.json, line 7: A "minimap" item needs the "maps" extension.',
      'maps',
    ],
    [
      game([], 'select', { tabs: [{ type: 'skills' }] }),
      'public/content/one.json, line 7: A "skills" tab needs the "skills" extension.',
      'skills',
    ],
    [
      // oxlint-disable-next-line no-thenable -- rule actions
      game([], 'rules', { rules: [{ then: [{ type: 'custom', name: 'objective' }] }] }),
      'public/content/one.json, line 10: "objective" needs the "goals" extension.',
      'goals',
    ],
    [
      // oxlint-disable-next-line no-thenable -- rule actions
      game([], 'rules', { rules: [{ then: [{ type: 'custom', name: 'items.give' }] }] }),
      'public/content/one.json, line 10: "items.give" needs the "items" extension.',
      'items',
    ],
  ]
  await Promise.all(
    cases.map(async ([cwd, message, name]) => {
      expect((await cli(cwd, ['check'])).said).toContain(
        message + ' Add "' + name + '" to "extensions" in automata.json.',
      )
    }),
  )
})
const absent = async () => []
test('E17: only games listing extensions require the package', async () => {
  expect((await extensionsFor(game([]), absent)).problems).toEqual([])
  expect((await extensionsFor(game(['life']), absent)).problems).toMatchObject([
    { line: 3, message: 'The game lists extensions, but @automataframework/extensions is not installed.' },
  ])
})
test('E19: content returns the extension schema', async () => {
  const result = await content.run({}, { cwd: game(['items'], 'items'), env: {}, say() {} })
  expect(result.ok && result.value[0]).toMatchObject({
    kind: 'items',
    schema: { properties: { items: { type: 'array' } } },
  })
})

{
  const effects = [{ type: 'custom', name: 'items.give', params: { id: 'ticket' } }]
  const cases: [string, object, number][] = [
    // oxlint-disable-next-line no-thenable -- rule actions
    ['dialogue', { cards: [{ id: 'hello', lines: [{ words: 'howToPlay', then: effects }] }] }, 14],
    [
      'sequence',
      {
        steps: [
          {
            type: 'together',
            steps: [
              // oxlint-disable-next-line no-thenable -- rule actions
              { type: 'run', then: effects },
              { type: 'wait', ticks: 1 },
            ],
          },
        ],
      },
      14,
    ],
  ]
  for (const [kind, fields, line] of cases)
    test(`Nested actions in ${kind} need their extension listed`, async () => {
      const cwd = game(['talk', 'paths', 'sequences'], kind, fields)
      expect(await cli(cwd, ['check'])).toEqual({
        code: 1,
        said: `public/content/one.json, line ${line}: "items.give" needs the "items" extension. Add "items" to "extensions" in automata.json.`,
      })
    })
}
