import { expect, test } from 'bun:test'
import { type BrainState, createBrainRunner, registerWalkAction } from '../../../src/entries/brains.ts'
import { kinds as coreKinds } from '../../lib/kinds.ts'
import { createBlockers, createPathMap, createWalk, setBlocker } from '../../../src/entries/paths.ts'
import { createRuleManager, createRuleMemory } from '@automataframework/core'

test('P12: walk-to fails while the gate is closed and finishes at the market when it opens', () => {
  const file = coreKinds.paths.parse({
    format: 1,
    kind: 'paths',
    id: 'town',
    grid: { rows: ['...'], cellSize: 4, diagonals: false },
    places: [{ id: 'market', cell: [2, 0] }],
    blockers: [{ id: 'gate', cells: [[1, 0]], closed: true }],
  })
  const map = createPathMap(file)
  const resident = { blockers: createBlockers(file), walk: createWalk(), position2D: { x: 2, y: 2 }, speed: 2 }
  const brain = coreKinds.brain.parse({
    format: 1,
    kind: 'brain',
    id: 'baker',
    dayTicks: 240,
    near: { steps: 3, stepSize: 1 },
    schedule: [{ from: 0, want: 'shop' }],
    wants: [
      {
        id: 'shop',
        score: 0,
        tree: {
          type: 'selector',
          children: [
            {
              type: 'sequence',
              children: [
                { type: 'action', name: 'walk-to', params: { place: 'market' } },
                { type: 'action', name: 'buy' },
              ],
            },
            { type: 'action', name: 'stay' },
          ],
        },
      },
    ],
  })
  const runner = createBrainRunner(createRuleManager<typeof resident>())
  const log: string[] = []
  registerWalkAction(runner, (subject) => ({ ...subject, map }))
  for (const action of ['buy', 'stay'])
    runner.registerAction(action, () => {
      log.push(action)
      return 'done'
    })
  const memory = createRuleMemory()
  const own: BrainState = { stack: [], path: [], waitUntil: 0 }
  const step = (tick: number) => runner.update({ tick }, own, brain, memory, resident, false)
  let searches = 0
  const route = map.route
  map.route = (...args) => {
    searches++
    return route(...args)
  }
  step(0)
  step(1)
  expect(log).toEqual(['stay', 'stay'])
  expect(searches).toBe(1)
  setBlocker(resident.blockers, 'gate', false)
  for (let tick = 2; tick <= 4; tick++) step(tick)
  expect(log).toEqual(['stay', 'stay'])
  expect(resident.position2D).toEqual({ x: 8, y: 2 })
  step(5)
  expect(log).toEqual(['stay', 'stay', 'buy'])
  expect(resident.position2D).toEqual({ x: 10, y: 2 })
  expect(searches).toBe(2)
})

test('changing wants during a step finishes the step before turning back', () => {
  const file = coreKinds.paths.parse({
    format: 1,
    kind: 'paths',
    id: 'town',
    grid: { rows: ['...'], cellSize: 4, diagonals: false },
    places: [
      { id: 'home', cell: [0, 0] },
      { id: 'market', cell: [2, 0] },
    ],
  })
  const resident = {
    map: createPathMap(file),
    blockers: createBlockers(file),
    walk: createWalk(),
    position2D: { x: 2, y: 2 },
    speed: 1,
  }
  const brain = coreKinds.brain.parse({
    format: 1,
    kind: 'brain',
    id: 'baker',
    near: { steps: 1, stepSize: 1 },
    dayTicks: 24,
    schedule: [
      { from: 0, want: 'market' },
      { from: 1, want: 'home' },
    ],
    wants: ['market', 'home'].map((id) => ({
      id,
      score: 0,
      tree: { type: 'action', name: 'walk-to', params: { place: id } },
    })),
  })
  const runner = createBrainRunner(createRuleManager<typeof resident>())
  registerWalkAction(runner, (subject) => subject)
  const memory = createRuleMemory()
  const own: BrainState = { stack: [], path: [], waitUntil: 0 }
  const positions: number[] = []
  for (let tick = 0; tick < 9; tick++) {
    runner.update({ tick }, own, brain, memory, resident, false)
    positions.push(resident.position2D.x)
  }
  expect(positions).toEqual([3, 4, 5, 6, 5, 4, 3, 2, 2])
})
