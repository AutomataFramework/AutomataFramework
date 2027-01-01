import { expect, test } from 'bun:test'
import { passProblems } from '../../../src/check-content/render/passes.ts'

function file(id: string, nextPass?: string) {
  const value = { id, ...(nextPass && { nextPass }) }
  return { path: 'content/' + id + '.json', kind: 'material3D', value, text: JSON.stringify(value, null, 2) }
}

test('nextPass locates self references and cycles across files', () => {
  expect(passProblems([file('a', 'a')])).toMatchObject([
    { file: 'content/a.json', line: 3, message: expect.stringContaining('cycle') },
  ])
  const cycle = passProblems([file('a', 'b'), file('b', 'a')])
  expect(cycle).toHaveLength(1)
  expect(cycle[0]!.message).toContain('content/a.json:3 -> content/b.json:3 -> content/a.json:3')
})

test('three links fit, a fourth names every file and line', () => {
  const chain = [file('a', 'b'), file('b', 'c'), file('c', 'd'), file('d')]
  expect(passProblems(chain)).toEqual([])
  const longer = passProblems([file('start', 'a'), ...chain])
  expect(longer).toHaveLength(1)
  expect(longer[0]!.message).toContain(
    'content/start.json:3 -> content/a.json:3 -> content/b.json:3 -> content/c.json:3 -> content/d.json:2',
  )
})

test('material references resolve independently of file order', () => {
  expect(passProblems([file('b'), file('a', 'b')])).toEqual([])
  expect(passProblems([file('a', 'missing')])).toMatchObject([{ line: 3, message: expect.stringContaining('missing') }])
})
