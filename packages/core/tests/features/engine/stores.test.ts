import { expect, test } from 'bun:test'
import {
  createRollbackSession,
  createSimulation,
  createSimulationHost,
  defineGame,
  drawFrame,
  engineFor,
  event,
  findSubject,
  gameFromPlan,
  hashState,
  observe,
  openRenderer,
  placeSubject,
  recordPlay,
  replayPlay,
  restoreState,
  serialize,
  shared,
  sharedAtom,
  sharedComputed,
  sharedDeepMap,
  sharedMap,
  simulationOf,
  startTimeline,
  startTween,
  step,
  type Simulation,
  type SimulationView,
  type SharedThings,
} from '../../../src/index.ts'

const start = { players: 1, seed: 17 }
const idle = () => ({ down: [], sticks: {} })
const parent = {} as HTMLElement
const score = sharedAtom('score', 0)
const bag = sharedMap('bag', { coins: 0 })
const yard = sharedDeepMap('yard', { player: { x: 0, y: 4, speed: 2 } })
const total = sharedComputed(
  'total',
  [score, bag, yard],
  (points, inventory, scene) => points + inventory.coins + scene.player.x,
)
const keys = [score, bag, yard, total] as const

// Compiled by the workspace type check, never executed.
export function storeTypes(
  simulation: Simulation<SharedThings<typeof keys>>,
  view: SimulationView,
  invalid: Map<string, number> | null,
) {
  simulation.shared(score).set(1)
  simulation.shared(bag).setKey('coins', 2)
  simulation.shared(yard).setKey('player.x', 3)
  const sum: number = view.shared(total).get() + simulation.game.score + simulation.game.bag.coins
  const mode = sharedAtom<'mode', 'idle' | 'play'>('mode', 'idle')
  simulation.shared(mode).set('play')
  // @ts-expect-error A value cannot change without a write to the store.
  simulation.shared(bag).get().coins += 1
  // @ts-expect-error A view cannot write.
  view.shared(score).set(sum)
  // @ts-expect-error Nested paths are checked.
  simulation.shared(yard).setKey('player.missing', 0)
  // @ts-expect-error A Map cannot be saved.
  sharedAtom('map', new Map<string, number>())
  // @ts-expect-error The whole union must be plain.
  sharedAtom('nullable', invalid)
}

test('stores belong to one simulation and save the same JSON as plain things', async () => {
  const old = defineGame({ shared: [shared('yard', { player: { x: 7, y: 4, speed: 2 } })] })
  const built = await engineFor(old).build()
  using original = createSimulation(built.plan, built.content, start)
  const { plan, content } = await engineFor(defineGame({ shared: [yard] })).build()
  using first = createSimulation(plan, content, start)
  using second = createSimulation(plan, content, start)
  const store = first.shared(yard)
  expect(store).not.toBe(second.shared(yard))
  const saved = JSON.parse(JSON.stringify(serialize(original)))
  expect(restoreState(saved, first).ok).toBe(true)
  expect(first.shared(yard)).toBe(store)
  expect(store.get().player.x).toBe(7)
  expect(second.shared(yard).get().player.x).toBe(0)
  expect(JSON.stringify(serialize(first))).toBe(JSON.stringify(saved))
  expect(hashState(first.state)).toBe(hashState(original.state))
  expect(Object.isFrozen(store.get().player)).toBe(true)
  expect(() => {
    ;(store.get().player as { x: number }).x++
  }).toThrow('yard')
})

test('computed reads are live in a tick and listeners hear only the final frame after a load', async () => {
  const game = defineGame({
    shared: keys,
    update(_, simulation) {
      const points = simulation.shared(score)
      points.set(points.get() + 1)
      const count = points.get()
      simulation.shared(bag).setKey('coins', count)
      simulation.shared(yard).setKey('player.x', count)
      expect(simulation.shared(total).get()).toBe(count * 3)
      expect(simulation.game.yard).toBe(simulation.shared(yard).get())
    },
  })
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation(plan, content, start)
  using renderer = await openRenderer(plan, { parent })
  const heard: number[] = []
  const stop = simulation.shared(total).subscribe((value) => heard.push(value))
  const positions: number[] = []
  simulation.shared(yard).listen((value) => positions.push(value.player.x))
  step(simulation, [])
  const saved = structuredClone(serialize(simulation))
  expect(Object.keys(saved.game as object)).toEqual(['score', 'bag', 'yard'])
  step(simulation, [])
  expect(heard).toEqual([0])
  drawFrame(simulation, renderer)
  expect(heard).toEqual([0, 6])
  restoreState(saved, simulation)
  expect(positions).toEqual([2])
  step(simulation, [])
  drawFrame(simulation, renderer)
  expect(positions).toEqual([2])
  restoreState(saved, simulation)
  expect(heard).toEqual([0, 6])
  drawFrame(simulation, renderer)
  expect(heard).toEqual([0, 6, 3])
  expect(positions).toEqual([2, 1])
  stop()
  step(simulation, [])
  drawFrame(simulation, renderer)
  expect(heard).toEqual([0, 6, 3])
})

test('eight corrected ticks and a recorded play keep listeners silent until drawing', async () => {
  const definition = defineGame({
    shared: [score],
    update(_, simulation) {
      const points = simulation.shared(score)
      points.set(points.get() + (simulation.input.isDown('go', 1) ? 2 : 1))
    },
  })
  const { plan } = await engineFor(definition).build()
  using renderer = await openRenderer(plan, { parent })
  const game = gameFromPlan(definition, plan, renderer)
  using own = createSimulationHost()
  const session = createRollbackSession(game, { ...start, players: 2 }, { place: 0, context: own })
  const heard: number[] = []
  simulationOf(own)!
    .shared(score)
    .listen((value) => heard.push(value))
  session.catchUp(10, idle)
  drawFrame(game, session.state)
  expect(heard).toEqual([10])
  session.receive({
    type: 'inputs',
    place: 1,
    from: 2,
    at: 0,
    list: Array.from({ length: 8 }, () => ({ down: ['go'], sticks: {} })),
  })
  session.advance()
  expect(session.rollbacks).toBe(1)
  expect(session.state.game.score).toBe(18)
  expect(heard).toEqual([10])
  drawFrame(game, session.state)
  expect(heard).toEqual([10, 18])
  const play = recordPlay(game, start, undefined, own)
  simulationOf(own)!
    .shared(score)
    .listen((value) => heard.push(value))
  let last = play.push([idle()])
  for (let tick = 1; tick < 8; tick++) last = play.push([idle()])
  expect(heard).toEqual([10, 18])
  drawFrame(game, last)
  expect(heard).toEqual([10, 18, 8])
  expect(replayPlay(game, play.finish(), own).same).toBe(true)
  expect(heard).toEqual([10, 18, 8])
})

test('systems and observers cannot listen to a store', async () => {
  const signal = event<void>('test')
  const { plan, content } = await engineFor(
    defineGame({
      shared: [score],
      systems: { onTick: [(simulation) => simulation.shared(score).listen(() => {})] },
      observers: [observe(signal, (simulation) => simulation.shared(score).subscribe(() => {}))],
    }),
  ).build()
  using simulation = createSimulation(plan, content, start)
  expect(() => step(simulation, [])).toThrow('outside systems')
  expect(() => simulation.trigger(signal, undefined)).toThrow('outside systems')
})

test('subject placement copies the path through each kind of writable store', async () => {
  const initial = { player: { position3D: { x: 0, y: 1, z: 2 }, speed: 3 } }
  await Promise.all(
    [sharedAtom('area', initial), sharedMap('area', initial), sharedDeepMap('area', initial)].map(async (key) => {
      const { plan, content } = await engineFor(defineGame({ shared: [key] })).build()
      using simulation = createSimulation(plan, content, start)
      const before = simulation.shared(key).get()
      expect(findSubject(simulation, 'player')?.key).toBe('area.player')
      placeSubject(simulation, 'area.player', { x: 4, y: 5, z: 6 })
      expect(before).toEqual(initial)
      expect(simulation.shared(key).get().player).toEqual({ position3D: { x: 4, y: 5, z: 6 }, speed: 3 })
    }),
  )
})

test('commands cannot listen or subscribe, even before the first system runs', async () => {
  expect.assertions(2)
  const game = defineGame({
    shared: [score],
    command(simulation) {
      const store = simulation.shared(score)
      expect(() => store.listen(() => {})).toThrow('outside systems')
      expect(() => store.subscribe(() => {})).toThrow('outside systems')
    },
  })
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation(plan, content, start)
  step(simulation, [{ ...idle(), commands: [{ name: 'point' }] }])
  simulation.shared(score).listen(() => {})()
})

test('computed stores reject tween writes', async () => {
  const { plan, content } = await engineFor(defineGame({ shared: keys })).build()
  using simulation = createSimulation(plan, content, start)
  const target = { game: ['total'] }
  expect(() => startTween(simulation, { target, from: 0, to: 1, ticks: 1, ease: 'linear' })).toThrow('computed')
})

test('tweens and timelines update frozen store paths and notify once after drawing', async () => {
  const initial = { player: { x: 0 } }
  await Promise.all(
    [sharedAtom('yard', initial), sharedMap('yard', initial), sharedDeepMap('yard', initial)].map(async (key) => {
      const { plan, content } = await engineFor(defineGame({ shared: [key] })).build()
      using simulation = createSimulation(plan, content, start)
      using renderer = await openRenderer(plan, { parent })
      const store = simulation.shared(key)
      const before = store.get()
      const heard: number[] = []
      store.listen((value) => heard.push(value.player.x))
      const target = { game: ['yard', 'player', 'x'] }
      startTween(simulation, { target, from: 0, to: 2, ticks: 1, ease: 'linear' })
      const tween = { target, from: 2, to: 4, ticks: 1, ease: 'linear' } as const
      startTimeline(simulation, { tracks: [{ at: 1, tween }], markers: [] })
      step(simulation, [])
      step(simulation, [])
      expect(store.get().player.x).toBe(2)
      step(simulation, [])
      expect(store.get().player.x).toBe(4)
      expect(before.player.x).toBe(0)
      expect(heard).toEqual([])
      drawFrame(simulation, renderer)
      drawFrame(simulation, renderer)
      expect(heard).toEqual([4])
    }),
  )
})
