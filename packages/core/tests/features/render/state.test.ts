import { expect, test } from 'bun:test'
import { globalValues } from '../../../src/render/owner/globals.ts'
import { completeState, programKey } from '../../../src/render/programs/program.ts'

test('global nodes keep declaration order and identity across updates', () => {
  const registry = globalValues()
  registry.declare('wind', 'vec3')
  registry.declare('clock', 'f32')
  const node = registry.node('wind')
  registry.declare('wind', 'vec3')
  registry.set('wind', [1, 2, 3])
  expect(registry.names).toEqual(['wind', 'clock'])
  expect(registry.node('wind')).toBe(node)
  expect(() => registry.set('rain', 1)).toThrow(/rain.*wind, clock/)
  expect(() => registry.declare('wind', 'f32')).toThrow(/wind.*vec3.*f32/)
  expect(() => registry.set('wind', 2)).toThrow('3 numbers')
})
const key = (stencil: { compare: 'equal' | 'always'; reference: number; order: number }) =>
  programKey('paint', { features: [], parameters: {} }, completeState({ stencil }))

test('stencil tests choose a program while the draw supplies its reference and order', () => {
  const mask = key({ compare: 'equal', reference: 1, order: 1 })
  expect(key({ compare: 'equal', reference: 3, order: 2 })).toBe(mask)
  expect(key({ compare: 'always', reference: 1, order: 1 })).not.toBe(mask)
})
