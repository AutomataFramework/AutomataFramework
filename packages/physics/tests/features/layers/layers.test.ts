import { expect, test } from 'bun:test'
import { checkFile } from '@automataframework/core'
import { collisionGroups } from '../../../src/world/layers.ts'
import { physics3D, physicsKinds3D } from '../../../src/kinds.ts'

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

test('props and world keep explicit layer positions and never alias a full legacy table', () => {
  expect(physics3D({}).layers).toEqual(['world', 'props'])
  const { layers } = physics3D({ layers: ['actors', 'props', 'actors', 'world'] })
  expect(layers).toEqual(['actors', 'props', 'world'])
  expect(collisionGroups(layers, 'world', ['props'])).toBe(0x40002)
  const full = physics3D({ layers: Array.from({ length: 15 }, (_, index) => String(index)) }).layers
  expect(collisionGroups(full, 'world', ['props'])).toBe(0x80000000)
  expect(() => collisionGroups(full, 'props')).toThrow('Add layer')
})

function read(format: number, layers?: string[]) {
  const entry = { id: 'physics', kind: 'physics3D', path: 'config/physics.json' }
  const text = JSON.stringify({ format, id: 'physics', kind: 'physics3D', layers }, null, 2)
  const result = checkFile(text, entry, { physics3D: physicsKinds3D.physics3D })
  return result.ok ? (result.value as { layers: string[] }).layers : result.problems.map(({ message }) => message)
}
test('a format 1 file gains the layers it could not see, and a format 2 file lists every layer itself', () => {
  expect(read(1)).toEqual(['world', 'props'])
  expect(read(1, ['actors'])).toEqual(['actors', 'world', 'props'])
  expect(read(2)).toEqual(['world', 'props'])
  expect(read(2, ['actors', 'world'])).toEqual(['actors', 'world'])
  expect(read(2, ['actors'])).toEqual(['"layers" is not right: Add "world" to the physics layers..'])
  expect(read(2, ['world', 'world'])).toEqual(['"layers" is not right: Name each physics layer once..'])
  expect(read(1, [''])).toEqual(read(2, ['']))
  expect(read(3)).toEqual(['config/physics.json has format 3. This version reads format 2.'])
})
