import { expect, test } from 'bun:test'
import * as paths from '../src/entries/paths.ts'
import { readFileSync } from 'node:fs'
test('both paths examples run with the public helpers', () => {
  const readme = readFileSync(import.meta.dir + '/../README.md', 'utf8').split('## Health')[0]!
  const examples = [...readme.slice(readme.indexOf('## Paths')).matchAll(/```ts\n([\s\S]*?)```/g)]
  expect(examples).toHaveLength(2)
  for (const [, code] of examples)
    new Function(...Object.keys(paths), new Bun.Transpiler({ loader: 'ts' }).transformSync(code!))(
      ...Object.values(paths),
    )
  const grid = { columns: 3, rows: 2, cellSize: 32, diagonals: true, open: [true, false, true, true, true, true] }
  const neighbours = paths.gridNeighbours(grid, () => false)
  expect(paths.findRoute(0, 2, neighbours, { estimate: paths.gridEstimate(grid, 2) })).toEqual({
    places: [0, 3, 4, 5, 2],
    cost: 40,
  })
})
