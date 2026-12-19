import { expect, test } from 'bun:test'
import {
  type Game,
  type RuleMemory,
  createLife,
  createRuleManager,
  createRuleMemory,
  hashState,
  hitMark,
  listenFrom2D,
  marker,
  newState,
  placeSound2D,
  registerLifeActions,
  step,
  takeFeedback,
  takeListener2D,
  takeMarkers,
  takeSounds,
} from '../../../src/index.ts'

test('B24: markers and the listener leave the hash unchanged and drain once', () => {
  const game: Game<RuleMemory> = {
    init: createRuleMemory,
    update: (state) => state,
  }
  const state = newState(game, { players: 1, seed: 12 })
  const before = hashState(state)
  const position2D = { x: 2, y: 3 }
  for (let index = 0; index < 17; index++) marker({ kind: 'goal', label: String(index), position2D })
  listenFrom2D(position2D, 200)
  position2D.x = 4
  expect(hashState(state)).toBe(before)
  expect(takeListener2D()).toEqual({ position2D: { x: 2, y: 3 }, width: 200 })
  expect(takeListener2D()).toBeUndefined()
  const markers = takeMarkers()
  expect(markers).toHaveLength(16)
  expect(markers[15]).toEqual({ kind: 'goal', label: '15', position2D: { x: 2, y: 3 } })
  expect(takeMarkers()).toEqual([])
  marker({ kind: 'player', position2D })
  step(game, state, [])
  expect(takeMarkers()).toEqual([])
})

test('B25: sound pans to the view edges and falls linearly from near to far', () => {
  const listener = { position2D: { x: 20, y: 10 }, width: 200 }
  const place = (x: number, y = 10) => placeSound2D({ x, y }, listener)
  expect(place(20)).toEqual({ pan: 0, gain: 1 })
  expect(place(-80)).toEqual({ pan: -0.8, gain: 1 })
  expect(place(-530)).toEqual({ pan: -0.8, gain: 0.5 })
  expect(place(920)).toEqual({ pan: 0.8, gain: 0 })
  expect(place(20, 911)).toEqual({ pan: 0, gain: 0 })
  expect(placeSound2D({ x: 23, y: 14 }, listener, { near: 3, far: 7 })).toEqual({ pan: 0.03, gain: 0.5 })
})

test('a directional rule hit flashes from the attacker and a defeat sounds at the target', () => {
  const manager = createRuleManager()
  const life = createLife(4, { level: 'town', position2D: { x: 0, y: 0 } })
  registerLifeActions(manager, () => life)
  manager.registerTrigger('strike')
  const from2D = { x: -2, y: 1 }
  manager.addRule({
    id: 'hit',
    trigger: 'strike',
    when: [],
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [{ type: 'custom', name: 'life.hurt', params: { amount: 2, from2D } }],
  })
  manager.fire(createRuleMemory(), 'strike', { tick: 0 })
  const position2D = { x: 10, y: 5 }
  hitMark(position2D, { defeat: true, sound: 'fall' })
  position2D.x = 99
  const feedback = takeFeedback()
  expect(feedback).toContainEqual({ type: 'flash', strength: 0.5, from2D })
  expect(feedback).toContainEqual({ type: 'hit', defeat: true, position2D: { x: 10, y: 5 } })
  expect(takeSounds()).toEqual([{ id: 'fall', options: { position2D: { x: 10, y: 5 } } }])
})
