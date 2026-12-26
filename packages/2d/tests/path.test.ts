import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  createEngine,
  createSimulationHost,
  type Game,
  hashState,
  newState,
  recordRound,
  seekRound,
  step,
  type Vector2D,
} from '@automataframework/core'
import { module2D, path2D, pathLength2D, pathPoint2D } from '../src/index.ts'

const patrol = path2D.schema.parse(
  JSON.parse(readFileSync(new URL('../../../docs/examples/path2D.json', import.meta.url), 'utf8')),
)

test('module2D exposes the path control for the entire point list', async () => {
  const { plan } = await createEngine().add(module2D()).build()
  expect(plan.kinds.get('path2D')?.schema.toJSONSchema()).toMatchObject({
    properties: { points: { 'x-automata': { control: 'path2D' } } },
  })
})

test('the open curve keeps the rail draft coordinates including both end segments', () => {
  const open = { ...patrol, closed: false }
  expect(pathPoint2D(open, 0.17)).toEqual({ x: 29.275285000000004, y: 17.16635 })
  expect(pathPoint2D(open, 1.325)).toEqual({ x: 124.174921875, y: 78.74859375 })
  expect(pathPoint2D(open, 2.75)).toEqual({ x: 63.515625, y: 122.34375 })
  expect(pathPoint2D(open, 9)).toEqual({ x: 40, y: 130 })
  expect(pathPoint2D(open, -1)).toEqual({ x: 20, y: 10 })
  expect(pathPoint2D(patrol, 4)).toEqual(pathPoint2D(patrol, 0))
  expect(pathPoint2D(patrol, 3.5)).toEqual({ x: 18.125, y: 68.75 })
})

test('straight lengths count pixels through partial segments and the closing edge', () => {
  const straight = { ...patrol, curve: 'straight' as const, points: patrol.points.slice(0, 2) }
  expect(pathPoint2D(straight, 1.25)).toEqual({ x: 80, y: 55 })
  expect(pathLength2D(straight, -1)).toBe(0)
  expect(pathLength2D(straight, 1.25)).toBe(125)
  expect(pathLength2D(straight)).toBe(200)
  expect(pathLength2D({ ...straight, closed: false })).toBe(100)
  expect(pathLength2D(patrol, 1)).toBeGreaterThan(100)
  expect(pathLength2D(patrol, 4)).toBe(pathLength2D(patrol))
})

test('a path needs two named points with distinct ids and finite coordinates', () => {
  const first = patrol.points[0]!
  for (const points of [[], [first], [first, first], [first, { id: 'end', position2D: { x: Infinity, y: 0 } }]])
    expect(path2D.schema.safeParse({ ...patrol, points }).success).toBe(false)
})

test('seeking a patrol reproduces the exact positions and state hashes on both sides of a checkpoint', () => {
  const game: Game<Vector2D> = {
    init: () => pathPoint2D(patrol, 0),
    update(state) {
      state.game = pathPoint2D(patrol, (state.tick % 400) / 100)
      return state
    },
  }
  using live = createSimulationHost()
  using replay = createSimulationHost()
  let state = newState(game, { players: 1, seed: 9 }, live)
  const recorder = recordRound(state)
  const samples = []
  for (let tick = 0; tick < 410; tick++) {
    recorder.note([])
    state = step(game, state, [])
    recorder.stepped(state, false)
    samples.push({ point: { ...state.game }, hash: hashState(state) })
  }
  const round = recorder.finish(state)
  for (const tick of [405, 287, 303, 1, 287]) {
    const sought = seekRound(game, round, tick, replay)
    expect({ point: sought.game, hash: hashState(sought) }).toEqual(samples[tick - 1]!)
  }
})
