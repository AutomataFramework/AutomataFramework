import { expect, test } from 'bun:test'
import { orderedNodes } from '../../../src/render-graph/order.ts'
import type { RenderNode3D } from '../../../src/render-graph/types.ts'

function node(name: string, options: Partial<RenderNode3D> = {}): RenderNode3D {
  return { name, reads: [], writes: [name], build: () => ({}), ...options }
}
test('picture dependencies order readers and before orders writers transitively', () => {
  const a = node('scene', { before: ['copy'] })
  const b = node('copy', { after: ['scene'] })
  const c = node('water', { reads: ['copy'], writes: ['scene'] })
  const d = node('present', { reads: ['scene'] })
  expect(orderedNodes([d, c, b, a])).toEqual([a, b, c, d])
})
test('a reader can use a picture before a later writer replaces it', () => {
  const first = node('first', { writes: ['colour'] })
  const copy = node('copy', { reads: ['colour'] })
  const last = node('last', { writes: ['colour'], after: ['copy'] })
  expect(orderedNodes([last, copy, first])).toEqual([first, copy, last])
  const middle = node('middle', { before: ['last'] })
  const reader = { ...copy, before: ['middle'] }
  const writer = node('last', { writes: ['colour'] })
  expect(orderedNodes([writer, middle, reader, first])).toEqual([first, reader, middle, writer])
})
test('graph refuses ambiguous writes, cycles and missing named steps', () => {
  expect(() => orderedNodes([node('a'), node('b', { writes: ['a'] })])).toThrow('both write')
  expect(() => orderedNodes([node('a', { reads: ['b'] }), node('b', { reads: ['a'] })])).toThrow('neither')
  expect(() => orderedNodes([node('a', { before: ['missing'] })])).toThrow('missing')
})
