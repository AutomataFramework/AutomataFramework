import { test, expect } from 'bun:test'
import { checkFile } from '@automataframework/core'
import { figureKinds3D } from '../../../src/scene.ts'
import data from '../../fixtures/figures/bendy.json' with { type: 'json' }
import { bendyFigure } from '../../fixtures/figures/bendy.ts'

const schema = figureKinds3D.figure3D
test('FIG-15 JSON and code have the same figure and defaults', () => {
  expect(schema.parse(data)).toEqual(bendyFigure)
  expect(schema.parse({ ...data, surface: undefined })).toMatchObject({
    surface: 'splat',
    bake: { count: 20000, seed: 1, density: { face: 4, hands: 3 } },
    rig: { names: 'humanoid' },
  })
})
for (const [field, value] of Object.entries({
  extra: { extra: true },
  format: { format: 2 },
  face: { bake: { density: { face: 0 } } },
  hands: { bake: { density: { hands: 17 } } },
  count: { bake: { count: 50 } },
  typo: { clips: [{ name: 'a', clip: 'b', typo: true }] },
})) {
  test('FIG-15 reports the line of ' + field, () => {
    const text = JSON.stringify({ ...data, ...value }, null, 2)
    const result = checkFile(
      text,
      { id: 'bendy', kind: 'figure3D', path: 'bendy.json' },
      { figure3D: { own: false, check: schema, shape: undefined } },
    )
    expect(result.ok).toBe(false)
    if (!result.ok)
      expect(result.problems).toEqual([
        {
          file: 'bendy.json',
          line: text.split('\n').findIndex((line) => line.includes('"' + field + '"')) + 1,
          message: expect.stringMatching(/\.$/),
          fix: expect.any(String),
        },
      ])
  })
}
for (const count of [99, 100.5, 262145])
  test('rejects count ' + count, () => expect(schema.safeParse({ ...data, bake: { count } }).success).toBe(false))
test('reports every unknown field in the same object', () => {
  const text = JSON.stringify({ ...data, rig: { first: 1, second: 2 } }, null, 2)
  const result = checkFile(
    text,
    { id: 'bendy', kind: 'figure3D', path: 'bendy.json' },
    { figure3D: { own: false, check: schema, shape: undefined } },
  )
  if (result.ok) throw new Error('Accepted extra fields')
  expect(result.problems.map((problem) => problem.line)).toEqual(
    text.split('\n').flatMap((line, index) => (/first|second/.test(line) ? [index + 1] : [])),
  )
})
