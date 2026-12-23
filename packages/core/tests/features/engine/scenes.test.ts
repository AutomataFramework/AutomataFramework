import { expect, test } from 'bun:test'
import {
  Events,
  createRollbackSession,
  createSimulation,
  createSimulationHost,
  defineGame,
  engineFor,
  gameFromPlan,
  hashState,
  inScene,
  newState,
  observe,
  pauseScene,
  restartSimulation,
  restoreState,
  serialize,
  simulationOf,
  startScene,
  step,
  stopScene,
  trait,
  type Entity,
  type GameDefinition,
  type SceneDefinition,
  type Simulation,
} from '../../../src/index.ts'

const start = { players: 1, seed: 17 }
const mark = trait('mark', { of: '', ticks: 0 })

async function running(scenes: readonly SceneDefinition[], more: Partial<GameDefinition> = {}) {
  const { plan, content } = await engineFor(
    defineGame({ id: 'staged', traits: [mark], scenes, ...more } as never),
  ).build()
  return createSimulation(plan, content, start)
}
const marks = (simulation: Simulation) => simulation.query(mark).map((entity) => entity.get(mark)!.of)
/** Makes a thing at the start, and counts on it while it runs. */
const counting = (name: string, log: string[] = []): SceneDefinition => ({
  name,
  start(simulation, data) {
    log.push(`start ${name} ${JSON.stringify(data)}`)
    simulation.spawn(mark({ of: name, ticks: 0 }))
  },
  update(simulation, { id }) {
    log.push(`update ${id}`)
    simulation.query(mark).updateEach(([value]) => {
      if (value.of === name) value.ticks++
    })
  },
  stop: () => void log.push('stop ' + name),
})

test('scenes run side by side in the order they started, and a paused one waits', async () => {
  const log: string[] = []
  using simulation = await running([counting('rain', log), counting('talk', log)])
  expect('scenes' in simulation.state).toBe(false)
  expect(startScene(simulation, 'talk', { data: { who: 'Mina' } })).toBe('talk')
  expect(startScene(simulation, 'rain')).toBe('rain')
  expect(startScene(simulation, 'talk')).toBe('talk-2')
  expect(simulation.state.scenes).toEqual([
    { id: 'talk', scene: 'talk', since: 0, paused: false, data: { who: 'Mina' } },
    { id: 'rain', scene: 'rain', since: 0, paused: false },
    { id: 'talk-2', scene: 'talk', since: 0, paused: false },
  ])
  expect(log.splice(0)).toEqual(['start talk {"who":"Mina"}', 'start rain undefined', 'start talk undefined'])
  step(simulation, [])
  expect(log.splice(0)).toEqual(['update talk', 'update rain', 'update talk-2'])
  pauseScene(simulation, 'rain', true)
  step(simulation, [])
  expect(log.splice(0)).toEqual(['update talk', 'update talk-2'])
  expect(marks(simulation)).toContain('rain')
  pauseScene(simulation, 'rain', false)
  step(simulation, [])
  expect(log.splice(0)).toEqual(['update talk', 'update rain', 'update talk-2'])
})

const ids = (simulation: Simulation) => (simulation.state.scenes ?? []).map(({ id }) => id).join()

test('what a system asks for happens at the end of the tick, before the tick number goes up', async () => {
  const seen: string[] = []
  const note = (name: string) => (simulation: Simulation) =>
    void seen.push(`${simulation.state.tick} ${name} [${ids(simulation)}]`)
  using simulation = await running([counting('cave')], {
    systems: {
      onTick: [
        (now: Simulation) => {
          if (now.state.tick === 0) startScene(now, 'cave')
          if (now.state.tick === 2) stopScene(now, 'cave')
        },
        note('system'),
      ],
    },
    observers: [observe(Events.sceneStarted, note('started')), observe(Events.sceneStopped, note('stopped'))],
  })
  for (let tick = 0; tick < 4; tick++) step(simulation, [])
  expect(seen).toEqual([
    '0 system []',
    '0 started [cave]',
    '1 system [cave]',
    '2 system [cave]',
    '2 stopped []',
    '3 system []',
  ])
})

test('stopping a scene removes what it made in the order of a save, and nothing else', async () => {
  const removed: Entity[] = []
  using simulation = await running(
    [
      {
        name: 'shop',
        start(now) {
          for (const of of ['shelf', 'till']) now.spawn(mark({ of }))
        },
        update: (now) => void (now.state.tick === 0 && now.spawn(mark({ of: 'guest' }))),
      },
      counting('street'),
    ],
    { observers: [observe(Events.entityRemoved, (_, { entity }) => void removed.push(entity))] },
  )
  simulation.spawn(mark({ of: 'player' }))
  startScene(simulation, 'shop')
  startScene(simulation, 'street')
  step(simulation, [])
  expect(restoreState(serialize(simulation), simulation).ok).toBe(true)
  expect(simulation.query(mark, inScene('*'))).toHaveLength(4)
  const names = new Map(simulation.query(mark).map((entity) => [entity, entity.get(mark)!.of]))
  stopScene(simulation, 'shop')
  expect(removed.filter((entity) => names.has(entity)).map((entity) => names.get(entity)!)).toEqual([
    'shelf',
    'till',
    'guest',
  ])
  expect(marks(simulation).toSorted()).toEqual(['player', 'street'])
  stopScene(simulation, 'street')
  stopScene(simulation, 'street')
  expect('scenes' in simulation.state).toBe(false)
  expect(serialize(simulation).entities).toEqual([{ mark: { of: 'player', ticks: 0 } }])
})

test('a scene that came and went leaves the hash of a game without one', async () => {
  using plain = await running([])
  using staged = await running([counting('cave')])
  for (const simulation of [plain, staged]) simulation.spawn(mark({ of: 'player' }))
  const cave = startScene(staged, 'cave')
  step(staged, [])
  stopScene(staged, cave)
  step(plain, [])
  expect(hashState(staged)).toBe(hashState(plain))
  for (const simulation of [plain, staged]) step(simulation, [])
  expect(serialize(staged)).toEqual(serialize(plain))
})

test('a wrong scene or id says what to do', async () => {
  using simulation = await running([counting('cave')])
  expect(() => startScene(simulation, 'cvae')).toThrow('No scene is called "cvae". Did you mean "cave"?')
  startScene(simulation, 'cave', { id: 'home' })
  expect(() => startScene(simulation, 'cave', { id: 'home' })).toThrow('A scene with the id "home" already runs.')
  expect(() => pauseScene(simulation, 'cave', true)).toThrow('These do: home.')
  expect(() => startScene(simulation, 'cave', { data: { when: new Date() } as never })).toThrow('data')
  await expect(running([counting('cave'), counting('cave')])).rejects.toThrow('cave')
})

const idle = () => ({ down: [], sticks: {} })
const script: Partial<GameDefinition> = {
  systems: {
    onTick: [
      (simulation: Simulation) => {
        const { tick } = simulation.state
        if (tick % 7 === 1) startScene(simulation, tick % 2 ? 'rain' : 'talk')
        if (tick % 7 === 4) pauseScene(simulation, simulation.state.scenes![0]!.id, tick % 2 === 0)
        if (tick % 11 === 9) stopScene(simulation, simulation.state.scenes![0]!.id)
      },
    ],
  },
}

test('a scene that was still waiting when its run ended never starts in the next one', async () => {
  let ending = true
  using simulation = await running([counting('cave')], {
    systems: {
      onTick: [
        (now: Simulation) => {
          if (!ending) return
          startScene(now, 'cave')
          now.shutdown()
        },
      ],
    },
  })
  expect(() => step(simulation, [])).toThrow('is shut down')
  ending = false
  restartSimulation(simulation, start)
  step(simulation, [])
  expect(simulation.state.scenes).toBeUndefined()
  expect(marks(simulation)).toEqual([])
})

test('a scene that was still waiting when a save was loaded never starts in it', async () => {
  const source = defineGame({
    traits: [mark],
    scenes: [counting('cave')],
    systems: {
      onTick: [
        (now: Simulation) => {
          if (now.state.tick !== 1) return
          startScene(now, 'cave')
          expect(restoreState(saved, own).ok).toBe(true)
        },
      ],
    },
  } as never)
  const { plan } = await engineFor(source).build()
  const game = gameFromPlan(source, plan)
  using own = createSimulationHost()
  const state = newState(game, start, own)
  const saved = structuredClone(serialize(state))
  step(game, step(game, state, [idle()]), [idle()])
  expect(marks(simulationOf(own)!)).toEqual([])
})

test('a save in the middle of scenes plays on as the run it came from', async () => {
  using played = await running([counting('rain'), counting('talk')], script)
  using loaded = await running([counting('rain'), counting('talk')], script)
  for (let tick = 0; tick < 40; tick++) {
    const saved = serialize(played)
    expect(restoreState(saved, loaded).ok).toBe(true)
    expect(hashState(loaded)).toBe(hashState(played))
    for (const simulation of [played, loaded]) step(simulation, [])
    expect(serialize(loaded)).toEqual(serialize(played))
  }
  using without = await running([counting('rain')])
  expect(restoreState(serialize(played), without)).toEqual({ ok: false, missing: 'talk' })
})

test('a rollback across scene changes ends as a run that knew every input', async () => {
  const source = defineGame({
    traits: [mark],
    scenes: [counting('rain'), counting('talk')],
    systems: {
      onTick: [
        ...(script.systems!.onTick as []),
        (simulation: Simulation) => {
          if (simulation.input.wasPressed('jump', 1)) startScene(simulation, 'talk', { id: 'late' })
        },
      ],
    },
  } as never)
  const { plan } = await engineFor(source).build()
  const game = gameFromPlan(source, plan)
  using own = createSimulationHost()
  using straight = createSimulationHost()
  const late = { down: ['jump'], sticks: {} }
  const session = createRollbackSession(game, { players: 2, seed: 3 }, { place: 0, context: own })
  for (let tick = 0; tick < 10; tick++) session.advance(idle)
  session.receive({ type: 'inputs', place: 1, at: 0, from: 2, list: [idle(), idle(), idle(), late, idle()] })
  session.advance(idle)
  expect(session.rollbacks).toBeGreaterThan(0)
  let state = newState(game, { players: 2, seed: 3 }, straight)
  while (state.tick < session.state.tick) state = step(game, state, [idle(), state.tick === 5 ? late : idle()])
  const rolledBack = serialize(session.state)
  expect(rolledBack).toEqual(serialize(state))
  expect(JSON.stringify(rolledBack)).toContain('"id":"late"')
  expect(hashState(session.state)).toBe(hashState(state))
})
