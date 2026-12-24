// Spec A, section 4.9: edits while the game is paused, before its first tick, and at Stop.
import { afterAll, afterEach, expect, test } from 'bun:test'
import { z } from 'zod'
import {
  type ContentSet,
  type Simulation,
  Events,
  createEngine,
  createSimulation,
  createSimulationHost,
  drawFrame,
  hashState,
  kind,
  loadGame,
  contentSet,
  observe,
  openRenderer,
  position2D,
  randomInteger,
  sharedCache,
  sharedObject,
  serialize,
  step,
  stopSimulation,
  swapContent,
  swapPaused,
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
    onDraw: [(renderer) => void log.push(`draw at ${renderer.tickProgress}`)],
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

test('a system that fails while it draws an edit leaves the simulation as it was', () => {
  const simulation = played(one, 5)
  const before = hashState(simulation)
  const broken = {
    ...two,
    hash: 'broken',
    get: () => {
      throw new Error('no such file')
    },
  }
  expect(() => swapPaused(renderer, simulation, broken)).toThrow('no such file')
  expect(simulation.content(level, 'hall').coins).toBe(1)
  expect(hashState(simulation)).toBe(before)
})
