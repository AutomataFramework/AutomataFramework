import { expect, test } from 'bun:test'
import { z } from 'zod'
import { extensionStart } from '../../../src/features/extension-start/extensions.ts'
import { loadFiles } from '../../../src/features/load-files/page.ts'

test('E21 · unmatched UI fails synchronously before loading', () => {
  expect(() => extensionStart({ ui: [{ name: 'atlas' }] })).toThrow('Hand in the "atlas" extension with its UI.')
})

test('E21 · duplicate UI fails before loading', () => {
  const atlas = { name: 'atlas' }
  expect(() => extensionStart({ extensions: [atlas], ui: [atlas, atlas] })).toThrow('Hand in each extension UI once.')
})

for (const [kind, key] of [
  ['hud', 'items'],
  ['select', 'tabs'],
] as const) {
  test(`E22 · missing ${kind} UI names its file, line and import`, async () => {
    const path = kind + '.json'
    const manifest = {
      format: 1,
      id: 'game',
      name: 'Game',
      languages: ['en'],
      extensions: ['atlas'],
      start: 'play',
      size: [640, 360],
      content: [{ id: kind, kind, path }],
      assets: [],
    }
    const file = { format: 1, id: kind, kind, [key]: [{ type: 'route' }] }
    const text = JSON.stringify(file, null, 2)
    const schemas = { route: z.object({ type: z.literal('route') }) }
    const options = extensionStart({ extensions: [{ name: 'atlas', hudItems: schemas, tabs: schemas }] })
    const result = await loadFiles(
      async (name) => (name === 'automata.json' ? JSON.stringify(manifest) : text),
      undefined,
      options.load,
    )
    expect(result.ok).toBe(false)
    if (!result.ok)
      expect(result.problems).toEqual([
        expect.objectContaining({
          file: path,
          line: 7,
          message: 'No UI draws "route".',
          fix: 'Hand in "atlasUi" from "@automataframework/extensions/ui/atlas".',
        }),
      ])
  })
}
