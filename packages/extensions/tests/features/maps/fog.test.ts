import { expect, test } from 'bun:test'
import { createRuleMemory, setFlag } from '@automataframework/core'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { checkReplay } from '../../../../core/tests/lib/replay.ts'
import {
  fogGrid,
  mapWaypoint,
  type MapFile,
  type MapFloor,
  type MapGeometry,
  revealFog,
  revealedRooms,
  revealedRows,
  setWaypoint,
  updateMap,
} from '../../../src/entries/maps.ts'
import { rectangle } from '../../../src/map-geometry/geometry.ts'
import { mapPlan } from '../../../src/ui-map/plan/plan.ts'

const bounds2D = { x: -10, y: 2, width: 128, height: 10 }
const floor: MapFloor = {
  id: 'hall',
  from: 0,
  to: 4,
  areas: [
    { id: 'post', kind: 'solid', room: 'post', loops2D: [rectangle(0, 2, 20, 10)] },
    { id: 'entry', kind: 'floor', room: 'lobby', loops2D: [rectangle(0, 2, 20, 10), rectangle(4, 4, 4, 4)] },
    { id: 'wing', kind: 'floor', room: 'lobby', loops2D: [rectangle(20, 2, 5, 10)] },
  ],
  walls2D: [],
  doors2D: [],
  lines2D: [],
}
const geometry: MapGeometry = { unit: 'pixel', bounds2D, floors: [floor] }
const file: MapFile = {
  id: 'town',
  kind: 'map',
  format: 3,
  places: [],
  legend: [],
  source: { type: 'geometry', geometry: 'plan' },
  fog: { mode: 'radius', radius: 4 },
}
const rooms: MapFile = { ...file, fog: { mode: 'room' } }
const grid = fogGrid(bounds2D, 4)
const from = { x: 37, y: 7 }

test('fogGrid grows square cells just enough to fit the longer side into 64 cells', () => {
  expect(grid).toEqual({ bounds2D, cell: 2, columns: 64, rows: 5, words: 3 })
  expect(fogGrid({ ...bounds2D, height: 320 }, 2)).toMatchObject({ cell: 5, columns: 26, rows: 64, words: 2 })
  expect(fogGrid(bounds2D, 12)).toMatchObject({ cell: 6, columns: 22, rows: 2, words: 1 })
})

test('radius includes boundary centres and merges runs across all three unsigned words', () => {
  const memory = createRuleMemory()
  revealFog(file, memory, geometry, from)
  expect(revealedRows(file.id, memory, floor.id, grid)).toEqual([
    { x: 36, y: 2, width: 2, height: 2 },
    { x: 34, y: 4, width: 6, height: 2 },
    { x: 32, y: 6, width: 10, height: 2 },
    { x: 34, y: 8, width: 6, height: 2 },
    { x: 36, y: 10, width: 2, height: 2 },
  ])
  expect(memory.qualities['map.town.fog.hall.2.0']).toBe(0xe00000)
  expect(memory.qualities['map.town.fog.hall.2.1']).toBe(3)
  for (let x = -9; x < 118; x += 2) revealFog(file, memory, geometry, { x, y: 7 })
  expect(memory.qualities).toMatchObject({
    'map.town.fog.hall.2.0': 0xffffff,
    'map.town.fog.hall.2.1': 0xffffff,
    'map.town.fog.hall.2.2': 0xffff,
  })
  expect(revealedRows(file.id, memory, floor.id, grid)[2]).toEqual({ x: -10, y: 6, width: 128, height: 2 })
  Object.freeze(memory.qualities)
  revealFog(file, memory, geometry, from)
})

test('room exploration skips solids and holes and reveals all parts of the same room once', () => {
  const memory = createRuleMemory()
  revealFog(rooms, memory, geometry, { x: 5, y: 6 })
  revealFog(rooms, memory, geometry, from)
  expect(memory.qualities).toEqual({})
  revealFog(rooms, memory, geometry, { x: 2, y: 6 })
  expect(memory.qualities).toEqual({ 'map.town.room.lobby': true })
  expect(revealedRooms(file.id, memory, floor)).toEqual(floor.areas.slice(1).map((area) => area.loops2D))
  Object.freeze(memory.qualities)
  revealFog(rooms, memory, geometry, { x: 21, y: 6 })
})

test('without geometry or with fog off updateMap only discovers places', () => {
  const memory = createRuleMemory()
  const place = { id: 'inn', name: 'inn', legend: 'inns', position2D: from, reach: 1 }
  updateMap(testSimulation(), { ...file, places: [place] }, memory, from)
  updateMap(testSimulation(), { ...file, fog: { mode: 'off' } }, memory, from, geometry)
  expect(memory.qualities).toEqual({ 'map.town.found.inn': true })
})

test('a floor picture reads the same fog after loading and ignores other floors and unrelated changes', () => {
  const upper = { ...floor, id: 'upper', from: 4, to: 8 }
  const plan = { ...geometry, id: 'plan', kind: 'mapGeometry', floors: [upper, floor] }
  const town = {
    ...file,
    floors: [
      { id: 'hall', from: 0, to: 2 },
      { id: 'upper', from: 2, to: 8, picture: 'ink' },
    ],
  }
  const drawing = mapPlan({ town, plan }, 'town')
  const memory = createRuleMemory()
  const read = drawing.layer(3).readFog!
  const empty = read(memory)
  revealFog(town, memory, plan, from)
  expect(read(memory)).toBe(empty)
  revealFog(town, memory, plan, { ...from, height: 3 })
  const explored = read(memory)
  expect(explored.rectangles).toHaveLength(5)
  setFlag(memory, 'unrelated', true)
  expect(read(structuredClone(memory))).toBe(explored)
  expect(read(createRuleMemory())).toEqual(empty)
})

for (const map of [file, rooms]) {
  test(`saved ${map.fog!.mode} fog and a waypoint survive loading and replay`, () => {
    checkReplay(
      {
        init: createRuleMemory,
        update(state, _inputs, simulation) {
          const position = { x: state.tick < 3 ? 3 : 37, y: 7 }
          updateMap(simulation, map, state.game, position, geometry)
          if (state.tick === 1) setWaypoint(map, state.game, from)
          return state
        },
      },
      2,
      6,
      (loaded) => {
        expect(mapWaypoint(map, loaded)).toEqual(from)
        if (map === rooms) expect(revealedRooms(map.id, loaded, floor)).toHaveLength(2)
        else expect(revealedRows(map.id, loaded, floor.id, grid)).toHaveLength(5)
      },
    )
  })
}
