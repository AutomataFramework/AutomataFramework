import { beforeAll, expect, test } from 'bun:test'
import { type Game, type KeyValue, type State, createSaves, hashState, newState, step } from '@automataframework/core'
import { addBox, bodyAt, loadPhysics, startPhysics } from '../../../src/index.ts'
import { sceneQuery } from '../../../src/features/query/query.ts'

beforeAll(loadPhysics)

type Drop = { box: number }
const drop: Game<Drop> = {
  init() {
    startPhysics()
    addBox({ at: [0, -0.5, 0], size: [20, 1, 20], fixed: true, id: 'floor' })
    addBox({ at: [3, 2, 0], size: [1, 4, 6], fixed: true, id: 'wall' })
    return { box: addBox({ at: [0, 8, 0], size: [1, 1, 1], velocity: [1, 0, 0.5] }) }
  },
  update: (state) => state,
}
const none = [{ down: [], sticks: {} }]
const run = (state: State<Drop>, ticks: number): State<Drop> => {
  for (let n = 0; n < ticks; n += 1) state = step(drop, state, none)
  return state
}
const memory = (): KeyValue => {
  const all = new Map<string, string>()
  return { get: (k) => all.get(k) ?? null, set: (k, v) => void all.set(k, v), remove: (k) => void all.delete(k) }
}

test('a box falls, lands on the floor and the same start always gives the same hash', () => {
  const a = run(newState(drop, { players: 1, seed: 1 }), 240)
  const landed = bodyAt(a.game.box)
  expect(landed[1]).toBeGreaterThan(0.4)
  expect(landed[1]).toBeLessThan(0.6)
  const hash = hashState(a as State<unknown>)
  expect(hashState(run(newState(drop, { players: 1, seed: 1 }), 240) as State<unknown>)).toBe(hash)
})

test('a save made mid-fall loads, and the fall ends where it would have (criterion 10)', () => {
  const saves = createSaves(memory(), 'drop', () => 0)
  const mid = run(newState(drop, { players: 1, seed: 1 }), 30)
  expect(bodyAt(mid.game.box)[1]).toBeGreaterThan(3)
  expect(saves.write('1', mid as State<unknown>).ok).toBe(true)
  const straight = run(mid, 210)
  const end = { at: bodyAt(straight.game.box), hash: hashState(straight as State<unknown>) }
  // A new game, then the save: the world comes back from the save, not from the new game's start.
  run(newState(drop, { players: 1, seed: 1 }), 5)
  const read = saves.read('1')
  if (!read.ok) throw new Error('the save did not load')
  const resumed = run(read.value as State<Drop>, 210)
  expect(bodyAt(resumed.game.box)).toEqual(end.at)
  expect(hashState(resumed as State<unknown>)).toBe(end.hash)
})

test('the camera asks the level: the nearest piece on a ray or a swept ball, and pieces can be left out', () => {
  run(newState(drop, { players: 1, seed: 1 }), 1)
  const query = sceneQuery()
  const ray = query.castRay([0, 1, 0], [10, 1, 0])
  expect(ray?.id).toBe('wall')
  expect(ray?.distance).toBeCloseTo(2.5, 3)
  expect(query.castRay([0, 1, 0], [2, 1, 0])).toBeNull()
  expect(query.castRay([0, 1, 0], [10, 1, 0], ['wall'])).toBeNull()
  expect(query.castShape([0, 1, 0], [10, 1, 0], 0.5)?.distance).toBeCloseTo(2, 3)
  // The falling box is not a level piece, so a ray down through it reaches the floor.
  expect(query.castRay([0, 20, 0], [0, -5, 0])?.id).toBe('floor')
})

test('physics that has not started says how to start it', () => {
  newState({ init: () => ({}), update: (s) => s }, { players: 1, seed: 1 })
  expect(() => bodyAt(0)).toThrow('Call startPhysics()')
})
