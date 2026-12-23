import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Blockers,
  type PathsFile,
  type Walk,
  createBlockers,
  createPathMap,
  createWalk,
  followRoute2D,
  registerPathActions,
  requestRoute,
  setBlocker,
} from '../../../src/entries/paths.ts'
import { type Game, type Vector2D, createRuleManager, createRuleMemory } from '@automataframework/core'
import { kinds as coreKinds } from '../../lib/kinds.ts'
import { checkReplay } from '../../../../core/tests/lib/replay.ts'

const town = (cellSize: number) =>
  coreKinds.paths.parse({
    format: 1,
    kind: 'paths',
    id: 'town',
    grid: { rows: ['.....', '.###.', '.###.', '.....'], cellSize, diagonals: false },
    places: [
      { id: 'home', cell: [0, 0] },
      { id: 'market', cell: [4, 0] },
    ],
    blockers: [
      { id: 'gate', cells: [[2, 0]], closed: true },
      { id: 'ford', cells: [[0, 1]], closed: false },
    ],
  })
const roads = coreKinds.paths.parse({
  format: 1,
  kind: 'paths',
  id: 'roads',
  graph: {
    places: ['home', 'bridge', 'market', 'river'].map((id, index) => ({ id, position2D: { x: index * 10, y: 0 } })),
    edges: [
      { from: 'home', to: 'bridge', cost: 1 },
      { from: 'bridge', to: 'market', cost: 1, blocker: 'gate' },
      { from: 'home', to: 'river', cost: 4, blocker: 'ford' },
      { from: 'river', to: 'market', cost: 4, oneWay: true },
    ],
  },
  blockers: [
    { id: 'gate', closed: true },
    { id: 'ford', closed: false },
  ],
})
const longWay = [0, 5, 10, 15, 16, 17, 18, 19, 14, 9, 4]
const shortcut = [0, 1, 2, 3, 4]

function fixture(file: PathsFile) {
  const map = createPathMap(file)
  const blockers = createBlockers(file)
  const walk = createWalk()
  const position2D = { ...map.positions2D[0]! }
  const searches: number[] = []
  const route = map.route
  map.route = (state, from, goal) => {
    searches.push(from)
    return route(state, from, goal)
  }
  const plan = () => requestRoute(map, blockers, walk, 0, map.places.get('market')!)
  const tick = (speed = 1) => followRoute2D(map, blockers, walk, position2D, speed)
  return { map, blockers, walk, position2D, searches, plan, tick }
}

test('P6: the grid and graph both switch from the long way to the shortcut', () => {
  for (const file of [town(4), roads]) {
    const { plan, walk, blockers, tick, position2D, map } = fixture(file)
    expect(tick()).toBe('idle')
    expect(plan()).toBe(true)
    expect(walk.places).toEqual(file.graph ? [0, 3, 2] : longWay)
    setBlocker(blockers, 'gate', false)
    expect(plan()).toBe(true)
    expect(walk.places).toEqual(file.graph ? [0, 1, 2] : shortcut)
    for (let step = 1; step < walk.places.length; step++)
      expect(tick(20)).toBe(step === walk.places.length - 1 ? 'arrived' : 'walking')
    expect(position2D).toEqual(map.positions2D[map.places.get('market')!]!)
    expect(tick()).toBe('idle')
  }
})

test('P7: code and paths.block share one version and repeated values leave it alone', () => {
  const { blockers } = fixture(town(4))
  const rules = createRuleManager<Blockers>()
  registerPathActions(rules, (event) => event.subject!)
  rules.registerTrigger('use')
  const add = (closed: unknown) =>
    rules.addRule({
      id: 'open',
      trigger: 'use',
      when: [],
      // oxlint-disable-next-line no-thenable -- rule actions
      then: [{ type: 'custom', name: 'paths.block', params: { id: 'gate', closed } }],
    })
  expect(() => add('no')).toThrow()
  add(false)
  setBlocker(blockers, 'gate', true)
  expect(blockers.version).toBe(0)
  const memory = createRuleMemory()
  for (const tick of [1, 2]) rules.fire(testSimulation(), memory, 'use', { tick, subject: blockers })
  expect(blockers).toEqual({ version: 1, closed: { gate: false, ford: false } })
  setBlocker(blockers, 'ford', true)
  expect(blockers.version).toBe(2)
  expect(() => setBlocker(blockers, 'missing', true)).toThrow()
})

test('P8: opening mid-step changes the route exactly at the next place', () => {
  const { plan, tick, blockers, walk, position2D, searches } = fixture(town(4))
  plan()
  tick()
  setBlocker(blockers, 'gate', false)
  for (const y of [4, 5]) {
    tick()
    expect(position2D).toEqual({ x: 2, y })
    expect(walk.places).toEqual(longWay)
    expect(searches).toEqual([0])
  }
  expect(tick()).toBe('walking')
  expect(position2D).toEqual({ x: 2, y: 6 })
  expect(walk.places).toEqual([5, ...shortcut])
  expect(searches).toEqual([0, 5])
  tick()
  expect(position2D).toEqual({ x: 2, y: 5 })
})

test('P9: closing the next step turns the walker back and a blocked walker waits without searching', () => {
  const { plan, tick, blockers, walk, position2D, searches } = fixture(town(4))
  setBlocker(blockers, 'gate', false)
  plan()
  tick(4)
  setBlocker(blockers, 'gate', true)
  tick()
  expect(walk.places).toEqual([1, ...longWay])
  expect(position2D).toEqual({ x: 5, y: 2 })
  tick(3)
  setBlocker(blockers, 'ford', true)
  for (let tickNumber = 0; tickNumber < 60; tickNumber++) expect(tick()).toBe('blocked')
  expect(walk.places).toEqual([])
  expect(position2D).toEqual({ x: 2, y: 2 })
  expect(searches).toEqual([0, 1, 0])
  setBlocker(blockers, 'gate', false)
  expect(tick()).toBe('walking')
  expect(position2D).toEqual({ x: 3, y: 2 })
  expect(searches).toEqual([0, 1, 0, 0])
})

test('P10: 600 ticks and two gate changes cost exactly three searches', () => {
  const { plan, tick, blockers, searches } = fixture(town(100))
  plan()
  for (let time = 0; time < 600; time++) {
    if (time === 50 || time === 250) setBlocker(blockers, 'gate', time === 250)
    expect(tick()).toBe('walking')
  }
  expect(searches).toEqual([0, 5, 1])
})

test('P11: three walkers replay every route and resume a mid-step save across four gate changes', () => {
  const file = town(40)
  const { map, searches } = fixture(file)
  type Town = { blockers: Blockers; walkers: { walk: Walk; position2D: Vector2D; speed: number }[] }
  const history: number[][][] = []
  const game: Game<Town> = {
    init() {
      const blockers = createBlockers(file)
      const walkers = [1, 2, 3].map((speed) => {
        const walk = createWalk()
        requestRoute(map, blockers, walk, 0, 4)
        return { walk, speed, position2D: { ...map.positions2D[0]! } }
      })
      return { blockers, walkers }
    },
    update(state) {
      const { blockers, walkers } = state.game
      if ([13, 34, 65, 95].includes(state.tick)) setBlocker(blockers, 'gate', !blockers.closed['gate'])
      for (const { walk, position2D, speed } of walkers) followRoute2D(map, blockers, walk, position2D, speed)
      if (history.length === 1200) expect(searches).toEqual([])
      history.push(walkers.map(({ walk }) => walk.places.slice()))
      return state
    },
  }
  const end = checkReplay(game, 53, 600, (saved) => {
    expect(saved.blockers.version).toBe(2)
    expect(saved.walkers[0]!.position2D).toEqual({ x: 20, y: 73 })
    searches.length = 0
  })
  expect(history.slice(600, 1200)).toEqual(history.slice(0, 600))
  expect(history.slice(1200)).toEqual(history.slice(53, 600))
  expect(end.blockers.version).toBe(4)
  for (const walker of end.walkers) expect(walker.position2D).toEqual(map.positions2D[4]!)
})

test('a blocked graph route resumes from the bridge when its gate opens', () => {
  const { map, walk, blockers, tick, position2D, searches } = fixture(roads)
  setBlocker(blockers, 'ford', true)
  Object.assign(position2D, map.positions2D[1])
  expect(requestRoute(map, blockers, walk, 1, 2)).toBe(false)
  expect(walk.places).toEqual([])
  expect(tick()).toBe('blocked')
  setBlocker(blockers, 'gate', false)
  expect(tick()).toBe('walking')
  expect(walk.places).toEqual([1, 2])
  expect(position2D).toEqual({ x: 11, y: 0 })
  expect(searches).toEqual([1, 1])
})

test('a blocker change mid-step does not search from the goal to itself', () => {
  const { map, walk, blockers, tick, position2D, searches } = fixture(roads)
  setBlocker(blockers, 'gate', false)
  Object.assign(position2D, map.positions2D[1])
  expect(requestRoute(map, blockers, walk, 1, 2)).toBe(true)
  expect(tick()).toBe('walking')
  setBlocker(blockers, 'gate', true)
  expect(tick(100)).toBe('arrived')
  expect(searches).toEqual([1])
})
