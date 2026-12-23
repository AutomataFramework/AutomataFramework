import { afterEach, expect, spyOn, test } from 'bun:test'
import { universe } from 'koota'
import {
  Events,
  createEngine,
  createSaves,
  createSimulation,
  createSimulationHost,
  effect,
  gameFromPlan,
  hashState,
  newState,
  observe,
  openRenderer,
  position2D,
  randomInteger,
  rendererShared,
  restartSimulation,
  restoreState,
  serialize,
  sharedCache,
  sharedObject,
  startScene,
  step,
  takeEffects,
  type Simulation,
  type SimulationHost,
} from '../../../src/index.ts'

const start = { players: 1, seed: 17 }
const parent = {} as HTMLElement
const openWorlds = () => universe.worlds.filter((world) => world !== null).length
const hosts: SimulationHost[] = []
function host(name?: string) {
  const own = createSimulationHost(name)
  hosts.push(own)
  return own
}
afterEach(() => {
  for (const own of hosts.splice(0)) own.destroy()
})

/** A plan takes its id from its modules. */
const engineCalled = (name: string) => createEngine().add({ name, build() {} })

const sound = effect<string>('sound')
/** A game that keeps something of every kind: an entity, a shared object, a cache, an effect and random numbers. */
async function wholeGame(log: string[] = []) {
  const part = (name: string, needs?: () => void) => ({
    create() {
      needs?.()
      log.push('make ' + name)
      return { value: 0 }
    },
    stop: () => void log.push('stop ' + name),
  })
  const store = sharedObject('store', {
    ...part('store'),
    save: ({ value }) => value,
    load: (value) => ({ value: value as number }),
  })
  const cache = sharedCache('cache', part('cache'))
  return engineCalled('whole')
    .shared(store, cache, sound)
    .systems({
      onStart: [(simulation) => void simulation.spawn(position2D({ x: simulation.state.seed, y: 0 }))],
      onTick: [
        (simulation) => {
          simulation.shared(cache)
          simulation.shared(store).value += randomInteger(simulation.state, 1, 6)
          simulation.query(position2D).updateEach(([place]) => void place.x++)
          simulation.emit(sound, 'beep')
        },
      ],
    })
    .build()
}
function play(simulation: Simulation, ticks = 5) {
  for (let tick = 0; tick < ticks; tick++) step(simulation, [])
  return hashState(simulation)
}

test('40 restarts keep one world and free everything else, and each run equals a new simulation', async () => {
  const log: string[] = []
  const { plan, content } = await wholeGame(log)
  const before = openWorlds()
  const fresh = (seed: number) => {
    using simulation = createSimulation(plan, content, { players: 1, seed })
    return play(simulation)
  }
  const simulation = createSimulation(plan, content, start)
  const world = simulation.entities
  play(simulation)
  for (let run = 0; run < 40; run++) {
    if (run % 2) simulation.shutdown() // By hand or by the restart itself, the end of a run is the same.
    restartSimulation(simulation, { players: 1, seed: run + 1 })
    expect(simulation.state).toMatchObject({ tick: 0, seed: run + 1 })
    expect(simulation.entities).toBe(world)
    expect(simulation.query(position2D)).toHaveLength(1)
    expect(takeEffects(simulation, sound)).toEqual([])
    expect(openWorlds()).toBe(before + 1)
    expect(play(simulation)).toBe(fresh(run + 1))
  }
  simulation.destroy()
  expect(openWorlds()).toBe(before)
  for (const name of ['store', 'cache'])
    expect(log.filter((line) => line === 'stop ' + name)).toHaveLength(
      log.filter((line) => line === 'make ' + name).length,
    )
})

test('40 simulations made and destroyed one after another never reach the limit of 16 worlds', async () => {
  const { plan, content } = await wholeGame()
  const before = openWorlds()
  for (let run = 0; run < 40; run++) {
    using simulation = createSimulation(plan, content, start)
    play(simulation, 1)
  }
  expect(openWorlds()).toBe(before)
})

test('a run that shut down or was destroyed says so by name, and both calls may be repeated', async () => {
  const { plan, content } = await wholeGame()
  const simulation = createSimulation(plan, content, start)
  simulation.shutdown()
  simulation.shutdown()
  expect(() => simulation.state).toThrow('Simulation "whole" is shut down. Start it again with restartSimulation.')
  expect(() => simulation.spawn()).toThrow('"whole" is shut down')
  restartSimulation(simulation, start)
  play(simulation)
  simulation.destroy()
  simulation.destroy()
  simulation.shutdown()
  expect(() => simulation.state).toThrow('Simulation "whole" is destroyed.')
  expect(() => simulation.emit(sound, 'beep')).toThrow('"whole" is destroyed')
  expect(() => step(simulation, [])).toThrow('"whole" is destroyed')
  expect(() => restartSimulation(simulation, start)).toThrow('"whole" is destroyed')
  expect(() => startScene(simulation, 'unknown')).toThrow('Simulation "whole" is destroyed.')
})

test('shared things stop newest first, and all their errors come in one', async () => {
  const log: string[] = []
  const thing = (name: string, needs?: () => unknown) =>
    sharedCache(name, {
      create: () => (needs?.(), name),
      stop() {
        log.push(name)
        if (name !== 'second') throw Error(name + ' would not stop')
      },
    })
  const [first, second, third] = [thing('first'), thing('second'), thing('third')]
  const { plan, content } = await engineCalled('noisy').shared(first, second, third).build()
  for (const end of ['shutdown', 'destroy'] as const) {
    log.length = 0
    const before = openWorlds()
    const simulation = createSimulation(plan, content, start)
    simulation.spawn(position2D)
    for (const key of [first, second, third]) simulation.shared(key)
    let error: unknown
    try {
      simulation[end]()
    } catch (caught) {
      error = caught
    }
    expect(log).toEqual(['third', 'second', 'first'])
    expect(error).toBeInstanceOf(AggregateError)
    expect((error as AggregateError).errors.map(({ message }) => message)).toEqual([
      'third would not stop',
      'first would not stop',
    ])
    if (end === 'shutdown') {
      restartSimulation(simulation, start) // The failed end left nothing behind.
      expect(simulation.entities.entities).toHaveLength(1) // Koota's own world entity.
    }
    simulation.destroy()
    expect(openWorlds()).toBe(before)
  }
})

test('a restart that fails leaves the simulation ready for another', async () => {
  const { plan, content } = await engineCalled('picky')
    .systems({
      onStart: [
        ({ state }) => {
          if (state.seed === 2) throw Error('Not seed 2.')
        },
      ],
    })
    .build()
  using simulation = createSimulation(plan, content, start)
  expect(() => restartSimulation(simulation, { players: 1, seed: 2 })).toThrow('Not seed 2.')
  expect(() => simulation.state).toThrow('is shut down')
  restartSimulation(simulation, { players: 1, seed: 3 })
  expect(simulation.state.seed).toBe(3)
})

test('observers still hear about entities after a restart', async () => {
  let added = 0
  const { plan, content } = await createEngine()
    .observers(observe(Events.entityAdded, () => void added++))
    .build()
  using simulation = createSimulation(plan, content, start)
  simulation.spawn()
  restartSimulation(simulation, start)
  simulation.spawn()
  expect(added).toBe(2)
})

test('a renderer keeps what it loaded through 40 runs and frees it once', async () => {
  const log: string[] = []
  const camera = rendererShared('camera', {
    create: () => (log.push('make camera'), { shake: 0 }),
    shutdown: (value) => void (value.shake = 0),
    stop: () => void log.push('stop camera'),
  })
  const textures = rendererShared('textures', {
    create: () => (log.push('make textures'), {}),
    stop: () => void log.push('stop textures'),
  })
  const { plan } = await engineCalled('drawn').shared(camera, textures).build()
  const renderer = await openRenderer(plan, { parent })
  const loaded = renderer.shared(textures)
  for (let run = 0; run < 40; run++) {
    const now = renderer.shared(camera)
    expect(now.shake).toBe(0)
    now.shake = 1
    renderer.shutdown()
    expect(renderer.shared(textures)).toBe(loaded)
  }
  expect(log).toEqual(['make textures', 'make camera'])
  renderer.destroy()
  renderer[Symbol.dispose]()
  renderer.shutdown()
  expect(log.slice(2)).toEqual(['stop camera', 'stop textures'])
  expect(() => renderer.shared(camera)).toThrow('Renderer "drawn" is destroyed.')
})

test('a development build warns at 12 open worlds and refuses the 17th, naming each holder', async () => {
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    const { plan, content } = await engineCalled('crowd').build()
    using simulation = createSimulation(plan, content, start)
    simulation.spawn()
    let count = 0
    while (openWorlds() < 11) void host(`card ${++count}`).world
    expect(warn).not.toHaveBeenCalled()
    void host('the twelfth').world
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toMatch(/^12 of 16 worlds are open\..*"crowd", \(card 1\).*\(the twelfth\)\.$/)
    while (openWorlds() < 16) void host().world
    expect(warn).toHaveBeenCalledTimes(1)
    const last = host('one too many')
    expect(() => last.world).toThrow(
      /^\(one too many\) needs a world, but all 16 are open\..*"crowd", \(card 1\).*\(the twelfth\), a world with no name/,
    )
    hosts[0]!.destroy()
    expect(last.world).toBeDefined()
  } finally {
    warn.mockRestore()
  }
})

test('the world that saves are looked at in goes when its host does', async () => {
  const { plan } = await wholeGame()
  const own = host()
  const game = gameFromPlan({ start: () => ({}) } as never, plan)
  const items = new Map<string, string>()
  const store = {
    get: (key: string) => items.get(key) ?? null,
    set: (key: string, value: string) => void items.set(key, value),
    remove: (key: string) => void items.delete(key),
  }
  const before = openWorlds()
  const state = newState(game, start, own)
  const saves = createSaves(store, 'game', () => 1, 1, own)
  expect(saves.write('1', state).ok).toBe(true)
  expect(saves.read('1').ok).toBe(true)
  expect(openWorlds()).toBe(before + 2)
  own.destroy()
  expect(openWorlds()).toBe(before)
})

test('a restarted run saves and loads as any other', async () => {
  const { plan, content } = await wholeGame()
  using simulation = createSimulation(plan, content, start)
  play(simulation)
  restartSimulation(simulation, { players: 1, seed: 5 })
  play(simulation)
  const saved = structuredClone(serialize(simulation))
  const expected = play(simulation)
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(play(simulation)).toBe(expected)
})
