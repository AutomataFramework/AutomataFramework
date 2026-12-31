import { hostOf } from '@automataframework/core'
import { testRenderer } from '../../../../../tests/lib/renderer.ts'
import { createSimulationHost } from '../../../src/index.ts'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type RuleMemory,
  createRuleMemory,
  hashState,
  listenFrom2D,
  marker,
  newState,
  placeSound2D,
  step,
  takeListener2D,
  takeMarkers,
} from '../../../src/index.ts'

test('B24: markers and the listener leave the hash unchanged and drain once', async () => {
  const game: Game<RuleMemory> = {
    init: createRuleMemory,
    update: (state) => state,
  }
  const state = newState(game, { players: 1, seed: 12 })
  const before = hashState(state)
  const position2D = { x: 2, y: 3 }
  for (let index = 0; index < 17; index++)
    marker(testSimulation(hostOf(state)), { kind: 'goal', label: String(index), position2D })
  const own = createSimulationHost()
  listenFrom2D(await testRenderer(own), position2D, 200)
  position2D.x = 4
  expect(hashState(state)).toBe(before)
  expect(takeListener2D(own)).toEqual({ position2D: { x: 2, y: 3 }, width: 200 })
  expect(takeListener2D(own)).toBeUndefined()
  const markers = takeMarkers(testSimulation(hostOf(state)))
  expect(markers).toHaveLength(16)
  expect(markers[15]).toEqual({ kind: 'goal', label: '15', position2D: { x: 2, y: 3 } })
  expect(takeMarkers(testSimulation(hostOf(state)))).toEqual([])
  marker(testSimulation(hostOf(state)), { kind: 'player', position2D })
  step(game, state, [])
  expect(takeMarkers(testSimulation(hostOf(state)))).toEqual([])
})

test('B25: sound pans to the view edges and falls linearly from near to far', async () => {
  const listener = { position2D: { x: 20, y: 10 }, width: 200 }
  const place = (x: number, y = 10) => placeSound2D({ x, y }, listener)
  expect(place(20)).toEqual({ pan: 0, gain: 1 })
  expect(place(-80)).toEqual({ pan: -0.8, gain: 1 })
  expect(place(-530)).toEqual({ pan: -0.8, gain: 0.5 })
  expect(place(920)).toEqual({ pan: 0.8, gain: 0 })
  expect(place(20, 911)).toEqual({ pan: 0, gain: 0 })
  expect(placeSound2D({ x: 23, y: 14 }, listener, { near: 3, far: 7 })).toEqual({ pan: 0.03, gain: 0.5 })
})

test('waypoints and entities keep their labels and ids on the map plane', () => {
  const simulation = testSimulation()
  const position3D = { x: 4, y: 8, z: -2 }
  const position2D = { x: 4, y: -2 }
  const entity = { kind: 'entity', id: 'guide', label: 'Guide', glyph: 'person', position3D } as const
  const waypoint = { kind: 'waypoint', id: 'next', position2D } as const
  marker(simulation, entity)
  marker(simulation, waypoint)
  expect(takeMarkers(simulation)).toEqual([{ ...entity, position2D }, waypoint])
})
