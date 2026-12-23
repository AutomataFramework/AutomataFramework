import { expect, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  group,
  shared,
  trait,
  step,
  openRenderer,
  drawFrame,
  timeSystems,
  rendererShared,
  hashState,
  createRollbackSession,
  defineGame,
  engineFor,
  gameFromPlan,
  serialize,
  restoreState,
  sharedObject,
  sharedCache,
  effect,
  takeEffects,
  observe,
  event,
  type Simulation,
  type Module,
  hostOf,
  createSimulationHost,
  isDown,
  type TickPhase,
  type SimulationView,
} from '../../../src/index.ts'

const start = { players: 1, seed: 17 }
const parent = {} as HTMLElement
function left() {}
function right() {}
function score(simulation: Simulation<{ score: number }>) {
  simulation.game.score++
}
async function wait() {}
function illegal(view: SimulationView) {
  ;(view.state as { tick: number }).tick++
}

test('modules build and load once after their needs, and open only for a renderer', async () => {
  const log: string[] = []
  const signal = new AbortController().signal
  const ready = event<number>('ready')
  function part(name: string, ...needs: string[]): Module {
    return {
      name,
      needs,
      build(engine) {
        log.push('build ' + name)
        engine.observers(observe(ready, (_, value) => log.push(name + value)))
      },
      async load(loader) {
        expect(loader.signal).toBe(signal)
        log.push('load ' + name + (await loader.read(name))[0])
      },
      async openRenderer(renderer) {
        expect(renderer.parent).toBe(parent)
        log.push('open ' + name)
      },
    }
  }
  const engine = createEngine().add(part('game', 'base'), part('other'), part('base'))
  const version = { part: 'game' as const, from: 1, step: () => 2 }
  const { plan, content } = await engine.versions(version).build({ signal, read: async () => new Uint8Array([1]) })
  expect(plan.moduleNames).toEqual(['other', 'base', 'game'])
  expect(plan.version).toBe(2)
  expect(plan.versions[0]?.step(1)).toBe(2)
  expect(log).toEqual(['build other', 'build base', 'build game', 'load other1', 'load base1', 'load game1'])
  const simulation = createSimulation(plan, content, start)
  simulation.trigger(ready, 3)
  await openRenderer(plan, { parent })
  expect(log.slice(6)).toEqual(['other3', 'base3', 'game3', 'open other', 'open base', 'open game'])
  expect(Object.isFrozen(plan)).toBe(true)
  expect(Object.isFrozen(plan.order.onTick)).toBe(true)
  expect('set' in plan.traits).toBe(false)
  expect('content' in plan).toBe(false)
  expect(() => engine.add(part('later'))).toThrow(/before building/)
  expect(() => engine.systems({})).toThrow(/built/)
  await expect(engine.build()).rejects.toThrow(/already/)
  plan.destroy()
})

test('a build names both callers, missing prerequisites, repeated keys and cycles', async () => {
  const first = { name: 'same', build: left }
  expect(() => createEngine().add(first, { name: 'same', build: right })).toThrow(/same.*left.*right/)
  await expect(
    createEngine()
      .add({ ...first, needs: ['base'] })
      .build(),
  ).rejects.toThrow(/same.*base.*Add/)
  await expect(
    createEngine()
      .add({ ...first, needs: ['base'] }, { name: 'base', needs: ['same'], build() {} })
      .build(),
  ).rejects.toThrow(/same.*base/)
  await expect(createEngine().shared(shared('coins', {}), effect('coins')).build()).rejects.toThrow(/coins/)
  const speed = trait('speed', { by: 1 })
  await expect(createEngine().traits(speed, speed).build()).rejects.toThrow(/trait.*speed/)
  await expect(
    createEngine()
      .systems({ onDraw: [group('bad', [], { phase: 'late' })] })
      .build(),
  ).rejects.toThrow(/phase.*onDraw/)
  await expect(
    createEngine()
      .systems({ onTick: [group('left', [], { after: ['right'] }), group('right', [], { after: ['left'] })] })
      .build(),
  ).rejects.toThrow(/left.*right/)
  await expect(
    createEngine()
      .systems({ onTick: [group('wait', [], { before: ['missing'] })] })
      .build(),
  ).rejects.toThrow(/missing/)
})

test('the four schedules respect phases, constraints, registration order and conditions', async () => {
  const log: string[] = []
  const mark = (name: string) => () => {
    log.push(name)
  }
  const phase = (name: TickPhase) => group(name, [mark(name)], { phase: name })
  const picture = rendererShared('picture', { create: () => ({ frame: 0 }) })
  const { plan, content } = await createEngine()
    .shared(picture)
    .systems<{ score: number }>({
      onStart: [
        (simulation, options) => {
          simulation.state.game = { score: options.seed }
          log.push('start')
        },
      ],
      onTick: [
        phase('late'),
        phase('physics'),
        group('third', [mark('third')], { after: ['second'] }),
        group('first', [mark('first')], { before: ['second'], when: (view) => view.state.tick === 0 }),
        group('second', [mark('second')]),
        phase('update'),
        phase('input'),
        score,
      ],
      onPrepare: [
        (view, renderer) => {
          expect('emit' in view || 'spawn' in view || 'trigger' in view || 'entities' in view).toBe(false)
          expect(view.game.score).toBe(19)
          renderer.shared(picture).frame++
          log.push('prepare')
        },
      ],
      onDraw: [
        function draw(renderer) {
          expect(arguments.length).toBe(1)
          expect('query' in renderer).toBe(false)
          log.push('draw ' + renderer.shared(picture).frame)
        },
      ],
    })
    .build()
  expect(plan.order.onTick).toEqual(['input', 'update', 'first', 'second', 'third', 'score', 'physics', 'late'])
  const simulation = createSimulation(plan, content, start)
  const renderer = await openRenderer(plan, { parent })
  const second = await openRenderer(plan, { parent })
  renderer.beforeTick(simulation)
  step(simulation, [])
  step(simulation, [])
  const hash = hashState(simulation)
  drawFrame(simulation, renderer, 24, 0.5)
  drawFrame(simulation, renderer, 32, 0.75)
  expect(log).toEqual([
    'start',
    'input',
    'update',
    'first',
    'second',
    'third',
    'physics',
    'late',
    'input',
    'update',
    'second',
    'third',
    'physics',
    'late',
    'prepare',
    'draw 1',
    'prepare',
    'draw 2',
  ])
  expect(renderer.tickProgress).toBe(0.75)
  expect(renderer.milliseconds).toBe(32)
  expect(second.shared(picture).frame).toBe(0)
  expect(hashState(simulation)).toBe(hash)
  plan.destroy()
  expect(() => renderer.shared(picture)).toThrow(/destroyed/)
})

test('a shared object that saves nothing is made again by a load', async () => {
  const made: string[] = []
  const nothing = (name: string) =>
    sharedObject(name, {
      create: () => {
        made.push(name)
        return { count: 0 }
      },
      save: ({ count }) => (count > 1 ? count : undefined),
      load: (saved) => ({ count: Number(saved) }),
    })
  const inGame = nothing('inGame')
  const inModule = nothing('inModule')
  const game = defineGame({
    modules: [{ name: 'module', build: (engine) => void engine.shared(inModule) }],
    shared: [inGame],
  })
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation(plan, content, start)
  const objects = () => [simulation.shared(inGame), simulation.shared(inModule)]
  for (const one of objects()) one.count = 1
  const empty = serialize(simulation)
  expect(empty.game).toEqual({})
  expect(Object.hasOwn(empty.game as object, 'inGame')).toBe(false)
  made.length = 0
  expect(restoreState(empty, simulation).ok).toBe(true)
  expect(objects()).toEqual([{ count: 0 }, { count: 0 }])
  expect(made.toSorted()).toEqual(['inGame', 'inModule'])

  for (const one of objects()) one.count = 2
  const full = serialize(simulation)
  expect(full).toMatchObject({ game: { inGame: 2 }, shared: { inModule: 2 } })
  const hash = hashState(simulation)
  expect(restoreState(full, simulation).ok).toBe(true)
  expect(objects()).toEqual([{ count: 2 }, { count: 2 }])
  expect(hashState(simulation)).toBe(hash)

  for (const one of objects()) one.count = 1
  expect(Object.hasOwn(serialize(simulation), 'shared')).toBe(false)
})

const idle = () => ({ down: [], sticks: {} })
test('a rollback makes a shared object that saved nothing again', async () => {
  const loaded: unknown[] = []
  const idea = sharedObject('idea', {
    create: () => ({ ticks: 0 }),
    save: () => undefined,
    load: (saved) => {
      loaded.push(saved)
      return { ticks: 0 }
    },
  })
  const game = defineGame({ shared: [idea], systems: { onTick: [(simulation) => simulation.shared(idea).ticks++] } })
  const { plan } = await engineFor(game).build()
  const session = createRollbackSession(gameFromPlan(game, plan), { players: 2, seed: 1 }, { place: 0 })
  for (let tick = 0; tick < 8; tick++) session.advance(idle)
  session.receive({ type: 'inputs', place: 1, at: 0, from: 2, list: [{ down: ['hit'], sticks: {} }, idle()] })
  session.advance(idle)
  expect(session.rollbacks).toBe(1)
  expect(loaded).toHaveLength(0)
})

test('simulations share a plan but own their inputs, effects, saved objects and caches', async () => {
  const points = shared('score', { points: 0 })
  let starts = 0
  const sound = effect<number>('sound')
  const music = effect<number>('music', { keep: 'latest' })
  const stopped: string[] = []
  const counter = sharedObject('counter', {
    create: () => ({ count: 0 }),
    save: (value) => value.count,
    load: (saved) => ({ count: Number(saved) }),
    stop: (value) => {
      stopped.push('counter ' + value.count)
    },
  })
  const cache = sharedCache('cache', {
    create: () => ({}),
    stop: () => {
      stopped.push('cache')
    },
  })
  const { plan, content } = await createEngine()
    .shared(points, counter, cache, sound, music)
    .systems<{ total: number }>({
      onStart: [
        (simulation) => {
          starts++
          simulation.state.game = { total: 0 }
        },
      ],
      onTick: [
        (simulation) => {
          const { input } = simulation
          if (input.wasPressed('jump')) simulation.shared(points).points++
          simulation.shared(counter).count++
          simulation.game.total += input.stick('move')[0]
          for (const key of [music, sound]) simulation.emit(key, simulation.game.total)
        },
      ],
    })
    .build()
  const first = createSimulation<{ total: number }>(plan, content, start)
  const second = createSimulation(plan, content, start)
  const original = first.game
  const item = first.shared(cache)
  const inputs = [{ down: ['jump'], sticks: { move: [1, 0] as [number, number] } }]
  step(first, inputs)
  const saved = structuredClone(serialize(first))
  const hash = hashState(first.state)
  step(first, inputs)
  expect(first.input.heldTicks('jump')).toBe(1)
  expect(first.shared(points).points).toBe(1)
  expect(Object.is(first.shared(points), first.state.shared?.score)).toBe(true)
  expect(second.shared(points).points).toBe(0)
  expect(second.input.isDown('jump')).toBe(false)
  expect(takeEffects(first, sound)).toEqual([1, 2])
  expect(takeEffects(first, sound)).toEqual([])
  expect(takeEffects(first, music)).toEqual([2])
  expect('takeEffects' in first).toBe(false)
  expect(restoreState(saved, first).ok).toBe(true)
  expect(starts).toBe(2)
  expect(first.game).not.toBe(original)
  expect(first.game.total).toBe(1)
  expect(first.shared(counter).count).toBe(1)
  expect(first.shared(cache)).not.toBe(item)
  expect(first.input.isDown('jump')).toBe(false)
  expect(hashState(first)).toBe(hash)
  step(first, inputs)
  expect(first.input.wasPressed('jump')).toBe(false)
  expect(first.shared(points).points).toBe(1)
  plan.destroy()
  plan.destroy()
  expect(stopped).toEqual(['cache', 'counter 2', 'counter 0', 'cache', 'counter 2'])
  expect(() => second.entities).toThrow(/destroyed/)
  expect(() => step(first, [])).toThrow(/destroyed/)
  expect(() => createSimulation(plan, content, start)).toThrow(/destroyed/)
})

test('a plan owns its named traits, entity snapshots and restores', async () => {
  const weight = trait('weight', { kilograms: 1 }, {})
  const other = trait('weight', { grams: 1 }, {})
  const { plan, content } = await createEngine().traits(weight).build()
  const alternate = await createEngine().traits(other).build()
  using simulation = createSimulation(plan, content, start)
  using another = createSimulation(alternate.plan, content, start)
  expect(() => simulation.spawn(other)).toThrow(/weight/)
  simulation.spawn(weight({ kilograms: 3 }))
  another.spawn(other)
  const saved = serialize(simulation)
  expect(saved.entities).toEqual([{ weight: { kilograms: 3 } }])
  expect(hashState(another)).not.toBe(hashState(simulation))
  simulation.spawn(weight)
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(simulation.query(weight)).toHaveLength(1)
  expect(serialize(simulation)).toEqual(saved)
})

test('a promise fails on the first call and the prepare guard names the writer', async () => {
  const { plan, content } = await createEngine()
    .systems({
      onTick: [wait],
      onPrepare: [illegal],
    })
    .build()
  const simulation = createSimulation(plan, content, start)
  expect(() => step(simulation, [])).toThrow(/wait.*promise/)
  expect(simulation.state.tick).toBe(0)
  const renderer = await openRenderer(plan, { parent })
  expect(() => drawFrame(simulation, renderer)).toThrow(/illegal.*onTick/)
  plan.destroy()
})

test('invalid shared data is reported by path and failed starts release their resources', async () => {
  let stops = 0
  const object = sharedObject('part', {
    create: () => 1,
    save: () => 0,
    load: () => 1,
    stop: () => {
      stops++
    },
  })
  const { plan, content } = await createEngine()
    .shared(object)
    .systems({
      onStart: [
        (simulation) => {
          const player = {}
          simulation.state.game = { player, enemy: { target: player } }
        },
      ],
    })
    .build()
  expect(() => createSimulation(plan, content, start)).toThrow(/enemy.target.*game.player/)
  expect(stops).toBe(1)
})

test('a system sees only its own input and restores the caller even on failure', async () => {
  const caller = createSimulationHost()
  const { plan, content } = await createEngine()
    .systems({
      onTick: [
        (simulation) => {
          expect(isDown(simulation, 'use')).toBe(simulation.input.isDown('use'))
          expect(hostOf(simulation.state)).not.toBe(caller)
          throw Error('interrupted')
        },
      ],
    })
    .build()
  using simulation = createSimulation(plan, content, start)
  expect(() => step(simulation, [{ down: ['use'], sticks: {} }])).toThrow('interrupted')
  expect(caller.now).toEqual([])
  expect(simulation.state.tick).toBe(0)
})

test('a renderer opening failure stops resources and a rejected system fails synchronously', async () => {
  let stopped = 0
  const texture = rendererShared('texture', {
    create: () => ({}),
    stop: () => {
      stopped++
    },
  })
  const { plan, content } = await createEngine()
    .shared(texture)
    .add({
      name: 'screen',
      build() {},
      async openRenderer(renderer) {
        renderer.shared(texture)
        throw Error('no device')
      },
    })
    .systems({ onStart: [() => Promise.reject(Error('failed'))] })
    .build()
  await expect(openRenderer(plan, { parent })).rejects.toThrow('no device')
  expect(stopped).toBe(1)
  expect(() => createSimulation(plan, content, start)).toThrow(/promise/)
  plan.destroy()
})

test('with a clock, each group and system set of a frame is timed for ?debug', async () => {
  let now = 0
  let times: ReturnType<typeof timeSystems> | undefined
  const { plan, content } = await createEngine()
    .systems({
      onStart: [(simulation) => void (times = timeSystems(() => (now += 1), hostOf(simulation.state)))],
      onPrepare: [group('two', [left, right]), group('off', [left], { when: () => false })],
      onDraw: [group('present', [left])],
    })
    .build()
  const renderer = await openRenderer(plan, { parent })
  const simulation = createSimulation(plan, content, start)
  drawFrame(simulation, renderer)
  expect([...times!().sets]).toEqual([
    ['onPrepare/two', 2],
    ['onPrepare/off', 0],
    ['onDraw/present', 1],
  ])
  expect([...times!().groups]).toEqual([
    ['onPrepare', 2],
    ['onDraw', 1],
  ])
  plan.destroy()
})

test('a frame with no systems adds no row to the ?debug times', async () => {
  const { plan, content } = await createEngine()
    .systems({ onPrepare: [group('two', [left])] })
    .build()
  const renderer = await openRenderer(plan, { parent })
  const simulation = createSimulation(plan, content, start)
  const times = timeSystems(() => 0, hostOf(simulation.state))
  drawFrame(simulation, renderer)
  expect([...times().groups.keys()]).toEqual(['onPrepare'])
  plan.destroy()
})
