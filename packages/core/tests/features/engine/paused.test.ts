// Spec A, section 4.9: edits while the game is paused, before its first tick, and at Stop.
import { afterAll, afterEach, expect, test } from 'bun:test'
import { z } from 'zod'
import {
  type ContentSet,
  type Simulation,
  type Start,
  Events,
  createEngine,
  createSimulation,
  createSimulationHost,
  drawFrame,
  firedRules,
  hashState,
  hostOf,
  kind,
  loadGame,
  contentSet,
  observe,
  openRenderer,
  position2D,
  randomInteger,
  recordChanges,
  restartSimulation,
  sharedCache,
  sharedObject,
  serialize,
  step,
  stopSimulation,
  swapContent,
  swapPaused,
  timed,
  timeSystems,
} from '../../../src/index.ts'

const start = { players: 2, seed: 17 }
const level = kind({
  name: 'level',
  format: 1,
  path: 'content/{id}.json',
  schema: z.looseObject({ coins: z.number() }),
})
async function levelWith(coins: number): Promise<ContentSet> {
  const manifest = { format: 1, id: 'game', name: 'Game', size: [1, 1], languages: ['en'], start: 'play', assets: [] }
  const files: Record<string, unknown> = {
    'automata.json': { ...manifest, content: [{ id: 'hall', kind: 'level', path: 'hall.json' }] },
    'hall.json': { format: 1, id: 'hall', kind: 'level', coins },
  }
  const own = createSimulationHost()
  const loaded = await loadGame(async (path) => JSON.stringify(files[path]), own, { kinds: { level } })
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems))
  return contentSet(own)
}
const [one, two, three] = await Promise.all([levelWith(1), levelWith(2), levelWith(3)])

const log: string[] = []
let drawFails = false
const cache = sharedCache('twice', {
  create: (simulation) => ({ coins: simulation.content(level, 'hall').coins * 2 }),
  stop: ({ coins }) => void log.push(`stop ${coins}`),
})
const store = sharedObject('store', {
  create: () => ({ taken: 0 }),
  save: ({ taken }) => taken,
  load: (taken) => ({ taken: taken as number }),
})
const plan = await createEngine()
  .add({ name: 'paused', build() {} })
  .kinds(level)
  .shared(cache, store)
  .observers(observe(Events.contentReloaded, (_simulation, { ids }) => void log.push(`reloaded ${ids.join()}`)))
  .systems({
    onStart: [(simulation) => void simulation.spawn(position2D({ x: simulation.content(level, 'hall').coins, y: 0 }))],
    onTick: [
      (simulation) => {
        simulation.shared(store).taken += simulation.shared(cache).coins + randomInteger(simulation.state, 0, 3)
      },
    ],
    onPrepare: [(view) => void log.push(`prepare ${view.content(level, 'hall').coins} ${view.shared(cache).coins}`)],
    onDraw: [
      (renderer) => {
        if (drawFails) throw new Error('the drawing failed')
        log.push(`draw at ${renderer.tickProgress}`)
      },
    ],
  })
  .build({ content: null })
  .then((built) => built.plan)
const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
afterAll(() => plan.destroy())
const open: Simulation[] = []
afterEach(() => {
  for (const simulation of open.splice(0)) simulation.destroy()
})

function heard(run: () => void): string[] {
  log.length = 0
  run()
  return [...log]
}
function played(content: ContentSet, ticks: number): Simulation {
  const simulation = createSimulation(plan, content, start)
  open.push(simulation)
  for (let tick = 0; tick < ticks; tick++) step(simulation, [])
  return simulation
}

test('an edit of a paused game is drawn once, and the simulation is not touched', () => {
  const simulation = played(one, 5)
  const before = {
    hash: hashState(simulation),
    saved: serialize(simulation),
    entities: simulation.query(position2D).length,
  }
  const kept = simulation.shared(cache)
  expect(heard(() => drawFrame(simulation, renderer, 0, 0.5))).toEqual(['prepare 1 2', 'draw at 0.5'])
  expect(heard(() => swapPaused(renderer, simulation, two))).toEqual(['prepare 2 4', 'draw at 1'])
  expect(simulation.state.tick).toBe(5)
  expect(simulation.content(level, 'hall').coins).toBe(1)
  expect(simulation.shared(cache)).toBe(kept)
  expect({
    hash: hashState(simulation),
    saved: serialize(simulation),
    entities: simulation.query(position2D).length,
  }).toEqual(before)
  // The next frames of the pause show the edit too.
  expect(heard(() => drawFrame(simulation, renderer, 0, 0.5))).toEqual(['prepare 2 4', 'draw at 1'])
})

test('the first tick after a pause gets the last of its edits, as one swap', () => {
  const paused = played(one, 5)
  const swapped = played(one, 5)
  swapPaused(renderer, paused, two)
  swapPaused(renderer, paused, three)
  expect(heard(() => step(paused, []))).toEqual(['stop 6', 'stop 2', 'reloaded hall'])
  swapContent(swapped, three)
  step(swapped, [])
  expect(hashState(paused)).toBe(hashState(swapped))
  expect(heard(() => step(paused, []))).toEqual([])
  expect(heard(() => drawFrame(paused, renderer, 0, 0.5))).toEqual(['prepare 3 6', 'draw at 0.5'])
})

test('an edit that is taken back in the pause changes nothing', () => {
  const paused = played(one, 5)
  swapPaused(renderer, paused, two)
  swapPaused(renderer, paused, one)
  expect(heard(() => step(paused, []))).toEqual([])
  expect(hashState(paused)).toBe(hashState(played(one, 6)))
})

test('an edit before the first tick begins the same run again from the new content', () => {
  const simulation = played(one, 0)
  expect(swapContent(simulation, two)).toEqual(['hall'])
  expect(simulation.state).toMatchObject({ tick: 0, seed: 17, players: [{ id: 0 }, { id: 1 }] })
  expect(hashState(simulation)).toBe(hashState(played(two, 0)))
  const shown = played(one, 0)
  swapPaused(renderer, shown, two)
  step(shown, [])
  expect(hashState(shown)).toBe(hashState(played(two, 1)))
})

test('Stop goes to tick 0 of the last run, with the content as it is now', () => {
  const simulation = played(one, 5)
  swapContent(simulation, two)
  step(simulation, [])
  stopSimulation(simulation)
  expect(simulation.state).toMatchObject({ tick: 0, seed: 17 })
  expect(hashState(simulation)).toBe(hashState(played(two, 0)))
  step(simulation, [])
  // An edit that the pause only showed is content of now as well.
  swapPaused(renderer, simulation, three)
  stopSimulation(simulation)
  expect(hashState(simulation)).toBe(hashState(played(three, 0)))
})

test('Stop forgets what tools and frames noted of the last run', () => {
  const simulation = played(one, 0)
  const own = hostOf(simulation.state)
  const changes = recordChanges(simulation)
  const times = timeSystems(() => 1, own)
  const child = createSimulationHost('child')
  own.children.add(child)
  function use() {
    step(simulation, [])
    own.rules.push({ tick: 1, ruleId: 'open-gate', trigger: 'use' })
    timed(simulation, 'find a path', () => {})
    times().groups.set('update', 1)
    times().sets.set('update/move', 1)
    own.listener2D = { position2D: { x: 1, y: 1 }, width: 10 }
    const ahead = { x: 0, y: 0, z: 1 }
    own.listener3D = { position3D: ahead, forward3D: ahead, up3D: ahead }
    child.world.spawn()
  }
  const kept = () => ({
    rules: firedRules(own).length,
    times: Object.values(times()).map((map) => map.size),
    listeners: [own.listener2D, own.listener3D].filter(Boolean).length,
    changes: changes().length > 0,
    child: child.world.entities.length,
  })
  const nothing = { ...kept(), rules: 0, times: [0, 0, 0], listeners: 0, changes: false }
  use()
  expect(kept()).toEqual({ rules: 1, times: [1, 1, 1], listeners: 2, changes: true, child: nothing.child + 1 })
  stopSimulation(simulation)
  expect(kept()).toEqual(nothing)
  // The tools still listen, and the child is still destroyed with its owner.
  use()
  expect(kept()).toMatchObject({ rules: 1, times: [1, 1, 1], changes: true })
  const used = child.world
  simulation.destroy()
  expect(child.world).not.toBe(used)
  child.destroy()
})

const options = () => ({ players: 2, here: [0], seed: 17, carried: { hp: 5 }, plus: { cycle: 1, kept: null } })
function change(given: Start) {
  given.seed = 99
  given.here!.push(1)
  ;(given.carried as { hp: number }).hp = 1
  given.plus!.cycle = 7
}

test('Stop uses the options as they were when the run began', async () => {
  const seen: unknown[] = []
  const built = await createEngine()
    .add({ name: 'options', build() {} })
    .kinds(level)
    .systems({
      onStart: [
        (_simulation, given) => {
          const carried = given.carried as { hp: number }
          seen.push([given.seed, carried.hp, given.plus?.cycle])
          carried.hp = 0 // A system that uses up what it was given.
        },
      ],
    })
    .build({ content: null })
  const first = options()
  const simulation = createSimulation(built.plan, one, first)
  const hash = hashState(simulation)
  change(first)
  stopSimulation(simulation)
  expect(hashState(simulation)).toBe(hash)
  const second = options()
  restartSimulation(simulation, second)
  expect(second.carried.hp).toBe(5)
  change(second)
  stopSimulation(simulation)
  stopSimulation(simulation)
  expect(hashState(simulation)).toBe(hash)
  expect(seen).toEqual(Array.from({ length: 5 }, () => [17, 5, 1]))
  built.plan.destroy()
})

const broken: ContentSet = {
  ...two,
  hash: 'broken',
  get: () => {
    throw new Error('no such file')
  },
}

test('a system that fails while it draws an edit leaves the simulation as it was', () => {
  const simulation = played(one, 5)
  const before = hashState(simulation)
  expect(() => swapPaused(renderer, simulation, broken)).toThrow('no such file')
  expect(simulation.content(level, 'hall').coins).toBe(1)
  expect(hashState(simulation)).toBe(before)
  expect(heard(() => drawFrame(simulation, renderer, 0, 0.5))).toEqual(['prepare 1 2', 'draw at 0.5'])
  expect(heard(() => step(simulation, []))).toEqual([])
  expect(hashState(simulation)).toBe(hashState(played(one, 6)))
})

test('after an edit that cannot be drawn, the edit of before is shown and is what the next tick gets', () => {
  const simulation = played(one, 5)
  swapPaused(renderer, simulation, three)
  expect(() => swapPaused(renderer, simulation, broken)).toThrow('no such file')
  drawFrame(simulation, renderer)
  // This one fails only after it made a cache, which must not stay for the next frame.
  drawFails = true
  try {
    expect(heard(() => expect(() => swapPaused(renderer, simulation, two)).toThrow('the drawing failed'))).toEqual([
      'stop 6',
      'prepare 2 4',
      'stop 4',
    ])
  } finally {
    drawFails = false
  }
  expect(heard(() => drawFrame(simulation, renderer, 0, 0.5))).toEqual(['prepare 3 6', 'draw at 1'])
  expect(heard(() => step(simulation, []))).toEqual(['stop 6', 'stop 2', 'reloaded hall'])
  const swapped = played(one, 5)
  swapContent(swapped, three)
  step(swapped, [])
  expect(hashState(simulation)).toBe(hashState(swapped))
})
