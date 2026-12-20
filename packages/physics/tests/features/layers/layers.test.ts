import { expect, test } from 'bun:test'
import { collisionGroups } from '../../../src/features/layers/layers.ts'
import { physics3D } from '../../../src/kinds.ts'

test('world counts toward sixteen layers and masks occupy only the low half', () => {
  const names = Array.from({ length: 15 }, (_, index) => String(index))
  const { layers } = physics3D({ layers: names })
  expect(layers).toEqual([...names, 'world'])
  expect(collisionGroups(layers)).toBe(0x8000ffff)
  expect(collisionGroups(layers, '0', ['world'])).toBe(0x18000)
  expect(collisionGroups(layers, 'world', [])).toBe(0x80000000)
  expect(() => collisionGroups(layers, 'world', ['missing'])).toThrow('Add layer')
  expect(() => physics3D({ layers: [...names, 'extra'] })).toThrow('16 physics layers')
})
