import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { contentValue, createRuleManager, createRuleMemory } from '@automataframework/core'
import { mapKind, mapsProblems, canTravel, findPlace } from '@automataframework/extensions/maps'
import { compileEnvironment3D } from '../../../src/index.ts'
import { harbour } from '../../fixtures/harbour/harbour.ts'

test('PHY-77 map places are graph sectors and preserve travel', () => {
  const file = structuredClone(harbour)
  const travel = { to: 'port', arrive: 'pier' }
  file.sectors[0]!.travel = travel
  const built = compileEnvironment3D(file)
  const map = contentValue(mapKind, built.map)
  const door = { id: 'pier', position2D: { x: 1, y: 2 }, ...travel }
  expect(
    mapsProblems(map, {
      paths: [built.paths],
      places: [{ format: 1, kind: 'places', id: 'port', doors: [door], checkpoints: [], signs: [] }],
    }),
  ).toEqual([])
  for (const { id } of map.places) {
    expect(built.paths.graph!.places.some((place) => place.id === id)).toBe(true)
    expect(file.sectors.some((sector) => sector.id === id)).toBe(true)
  }
  const memory = createRuleMemory()
  const allowed = () => canTravel(map, memory, 'quay', createRuleManager(), { tick: 0, player: 0 })
  expect(allowed()).toBe(false)
  findPlace(testSimulation(), map, memory, 'quay')
  expect(allowed()).toBe(true)
})
