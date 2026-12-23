import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { createRuleMemory } from '@automataframework/core'
import { type MapFile, mapPins, placeFound, updateMap } from '@automataframework/extensions/maps'
import { mapPlace3D, pinMap3D, updateMap3D } from '../../../src/index.ts'

test('PHY-62 discovery and pins use the projected point', () => {
  const simulation = testSimulation()
  const plane = { origin3D: { x: -3, y: 9, z: 1 }, scale: 2 }
  const position3D = { x: 2, y: 5, z: 4 }
  const position2D = { x: 10, y: 6 }
  const file: MapFile = {
    format: 1,
    kind: 'map',
    id: 'town',
    picture: 'town',
    legend: [{ id: 'shop', label: 'Shop', icon: 'pin' }],
    places: [{ id: 'mill', name: 'Mill', legend: 'shop', reach: 1, position2D }],
  }
  const memory = createRuleMemory()
  const expected = createRuleMemory()
  updateMap(simulation, file, expected, position2D)
  updateMap3D(simulation, file, memory, plane, position3D)
  expect(memory).toEqual(expected)
  expect(placeFound(file, memory, 'mill')).toBe(true)
  expect(pinMap3D(file, memory, plane, position3D)).toBe(0)
  expect(mapPins(file, memory)).toEqual([{ slot: 0, position2D }])
  const ground = () => ({ position3D, normal3D: { x: 0, y: 1, z: 0 }, body: 'floor', ground: 'wood', distance: 4 })
  expect(mapPlace3D(file, 'mill', plane, { ground }, 8)).toEqual(position3D)
  expect(mapPlace3D(file, 'missing', plane, { ground }, 8)).toBeNull()
})
