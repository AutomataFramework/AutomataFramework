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
  newState,
  observe,
  position2D,
  restoreState,
  serialize,
  startScene,
  startTimeline,
  startTween,
  step,
  stopTween,
  tween,
  type GameDefinition,
  type Simulation,
} from '../../../src/index.ts'

const start = { players: 1, seed: 17 }
type Yard = { door: number; lamp: { light: number }; name: string }
const door = { game: ['door'] }
const lamp = { game: ['lamp', 'light'] }
const line = { from: 0, to: 10, ticks: 5, ease: 'linear' } as const

async function running(more: Partial<GameDefinition<Yard>> = {}) {
  const source = { start: () => ({ door: 0, lamp: { light: 0 }, name: 'yard' }), ...more }
  const { plan, content } = await engineFor(defineGame(source as never)).build()
  return createSimulation<Yard>(plan, content, start)
}
/** The value after each of some ticks. */
function values(simulation: Simulation<Yard>, read: () => number, ticks: number) {
  return Array.from({ length: ticks }, () => {
    step(simulation, [])
    return read()
  })
}
/** Writes down each event with the tick it came on. */
function hearing() {
  const heard: string[] = []
  return {
    heard,
    observers: [
      observe(Events.tweenFinished, ({ state }, { id }) => void heard.push(`${state.tick} ${id}`)),
      observe(Events.timelineMarker, ({ state }, { marker }) => void heard.push(`${state.tick} ${marker}`)),
    ],
  }
}

test('a tween is a function of the tick, ends on its target and then leaves the state', async () => {
  const { heard, observers } = hearing()
  using simulation = await running({ observers })
  const id = startTween(simulation, { ...line, target: door, ease: 'inQuad' })
  expect(simulation.state.tweens?.tweens).toHaveLength(1)
  const wanted = [0, 1, 2, 3, 4, 5].map((tick) => tween(0, 10, tick / 5, 'inQuad'))
  expect(values(simulation, () => simulation.game.door, 6)).toEqual(wanted)
  expect(simulation.game.door).toBe(10)
  expect(heard).toEqual([`5 ${id}`])
  expect('tweens' in simulation.state).toBe(false)
})

test('a tween that ended leaves the hash of a game that never had one', async () => {
  using plain = await running()
  using moved = await running()
  startTween(moved, { ...line, from: 3, to: 0, target: door })
  startTimeline(moved, { tracks: [{ at: 1, tween: { ...line, from: 3, to: 0, target: lamp } }], markers: [] })
  for (let tick = 0; tick < 8; tick++) for (const simulation of [plain, moved]) step(simulation, [])
  expect(serialize(moved)).toEqual(serialize(plain))
  expect(hashState(moved)).toBe(hashState(plain))
})

test('a repeat plays again, and with mirror every second play runs back', async () => {
  using simulation = await running()
  const short = { ...line, to: 4, ticks: 2 }
  startTween(simulation, { ...short, target: door, repeat: { times: 1, mirror: false } })
  startTween(simulation, { ...short, target: lamp, repeat: { times: 2, mirror: true } })
  const both = Array.from({ length: 8 }, () => {
    step(simulation, [])
    return [simulation.game.door, simulation.game.lamp.light]
  })
  expect(both).toEqual([
    [0, 0],
    [2, 2],
    [0, 4],
    [2, 2],
    [4, 0],
    [4, 2],
    [4, 4],
    [4, 4],
  ])
})

test('an entity field moves until the entity goes, and then the tween ends in silence', async () => {
  const { heard, observers } = hearing()
  using simulation = await running({ observers })
  const entity = simulation.spawn(position2D({ x: 1, y: 7 }))
  startTween(simulation, { ...line, target: { entity, trait: 'position2D', field: 'x' } })
  step(simulation, [])
  step(simulation, [])
  expect(entity.get(position2D)).toEqual({ x: 2, y: 7 })
  entity.destroy()
  step(simulation, [])
  expect('tweens' in simulation.state).toBe(false)
  expect(heard).toEqual([])
})

test('a second tween of one number names the first, and may start once it is free', async () => {
  using simulation = await running()
  const first = startTween(simulation, { ...line, target: door })
  expect(() => startTween(simulation, { ...line, target: door })).toThrow(`"${first}" already moves "door"`)
  expect(() =>
    startTimeline(simulation, { tracks: [{ at: 4, tween: { ...line, target: door } }], markers: [] }),
  ).toThrow(`"${first}" already moves "door"`)
  stopTween(simulation, first)
  stopTween(simulation, first)
  expect('tweens' in simulation.state).toBe(false)
  const next = startTween(simulation, { ...line, target: door })
  startTimeline(simulation, { tracks: [{ at: 5, tween: { ...line, target: door } }], markers: [] })
  expect(() =>
    startTimeline(simulation, {
      tracks: [
        { at: 0, tween: { ...line, target: lamp } },
        { at: 4, tween: { ...line, target: lamp } },
      ],
      markers: [],
    }),
  ).toThrow('an earlier track of this timeline')
  expect(next).toBeString()
})

test('a tween that cannot work says what is wrong with it', async () => {
  using simulation = await running()
  const wrong = (change: object) => () => startTween(simulation, { ...line, target: door, ...change })
  expect(wrong({ target: { game: ['dor'] } })).toThrow('There is no number at "dor"')
  expect(wrong({ target: { game: ['name'] } })).toThrow('There is no number at "name"')
  expect(wrong({ target: { game: [] } })).toThrow('There is no number')
  expect(wrong({ target: { entity: 99, trait: 'position2D', field: 'x' } })).toThrow('"position2D.x"')
  expect(wrong({ to: Number.NaN })).toThrow('needs a number')
  expect(wrong({ ticks: 0 })).toThrow('`ticks` of a tween must be a whole number, 1 or more.')
  expect(wrong({ ease: 'bounce' })).toThrow('Unknown ease "bounce"')
  expect(wrong({ repeat: { times: -1, mirror: false } })).toThrow('`times` of a repeat')
  expect(() => startTimeline(simulation, { tracks: [], markers: [] })).toThrow('A timeline needs a track')
  expect('tweens' in simulation.state).toBe(false)
})

const cutscene = {
  tracks: [
    { at: 0, tween: { ...line, ticks: 2, target: door } },
    { at: 2, tween: { ...line, from: 10, to: 0, ticks: 2, target: door } },
    { at: 1, tween: { ...line, ticks: 4, target: lamp } },
  ],
  markers: [
    { at: 0, name: 'open' },
    { at: 2, name: 'wide' },
    { at: 6, name: 'done' },
  ],
}

test('a timeline moves its tracks by one clock and tells each marker once', async () => {
  const { heard, observers } = hearing()
  using simulation = await running({ observers })
  startTimeline(simulation, cutscene)
  const seen = Array.from({ length: 7 }, () => {
    step(simulation, [])
    return [simulation.game.door, simulation.game.lamp.light]
  })
  expect(seen).toEqual([
    [0, 0],
    [5, 0],
    [10, 2.5],
    [5, 5],
    [0, 7.5],
    [0, 10],
    [0, 10],
  ])
  expect(heard).toEqual(['0 open', '2 wide', '6 done'])
  expect('tweens' in simulation.state).toBe(false)
})

test('a finished tween can start a scene, and that scene a tween, all in one tick', async () => {
  using simulation = await running({
    observers: [observe(Events.tweenFinished, (now) => void (now.state.scenes || startScene(now, 'night')))],
    scenes: [{ name: 'night', start: (now) => void startTween(now, { ...line, from: 9, target: lamp }) }],
  })
  startTween(simulation, { ...line, ticks: 1, target: door })
  step(simulation, [])
  step(simulation, [])
  expect(simulation.state.scenes).toMatchObject([{ id: 'night', since: 1 }])
  expect(simulation.game.lamp.light).toBe(9)
})

test('hitstop holds a tween and a timeline still and does not repeat a marker', async () => {
  const { heard, observers } = hearing()
  using simulation = await running({
    observers,
    systems: {
      onTick: [
        ({ state }: Simulation) => {
          // Feel does this part later: ticks 2, 3 and 4 are frozen.
          if (state.tick === 2) state.pace = { frozenTicks: 0, frozenUntil: 5 }
          if (state.tick >= 2 && state.tick < 5) state.pace!.frozenTicks++
        },
      ],
    } as never,
  })
  startTween(simulation, { ...line, target: door })
  startTimeline(simulation, { tracks: [], markers: [1, 2, 3].map((at) => ({ at, name: 'marker ' + at })) })
  expect(values(simulation, () => simulation.game.door, 9)).toEqual([0, 2, 2, 2, 2, 4, 6, 8, 10])
  expect(heard.slice(0, 3)).toEqual(['1 marker 1', '5 marker 2', '6 marker 3'])
  expect(heard[3]).toStartWith('8 tween-')
})

const idle = () => ({ down: [], sticks: {} })
const looping: Partial<GameDefinition<Yard>> = {
  systems: {
    onStart: [(simulation: Simulation) => void simulation.spawn(position2D)],
    onTick: [
      (simulation: Simulation) => {
        const { tick } = simulation.state
        if (tick % 9 === 0) startTimeline(simulation, cutscene)
        if (tick % 6 !== 1) return
        // An old entity goes, so that a load gives the ones after it another number.
        simulation.query(position2D)[0]?.destroy()
        simulation.spawn(position2D)
        const entity = simulation.spawn(position2D)
        startTween(simulation, { ...line, target: { entity, trait: 'position2D', field: 'y' } })
      },
    ],
  } as never,
}

test('a save in the middle of a tween plays on as the run it came from', async () => {
  using played = await running(looping)
  using loaded = await running(looping)
  loaded.spawn() // Its entities get other numbers than those of the first world.
  for (let tick = 0; tick < 40; tick++) {
    expect(restoreState(serialize(played), loaded).ok).toBe(true)
    expect(hashState(loaded)).toBe(hashState(played))
    for (let more = 0; more < 3; more++) for (const simulation of [played, loaded]) step(simulation, [])
    expect(serialize(loaded)).toEqual(serialize(played))
  }
})

test('a rollback in the middle of a tween ends as a run that knew every input', async () => {
  const source = defineGame({
    start: () => ({ door: 0, lamp: { light: 0 }, name: 'yard' }),
    systems: {
      onStart: looping.systems!.onStart,
      onTick: [
        ...(looping.systems!.onTick as []),
        (simulation: Simulation) => {
          const [entity] = simulation.query(position2D)
          if (entity !== undefined && simulation.input.wasPressed('jump', 1))
            startTween(simulation, { ...line, target: { entity, trait: 'position2D', field: 'x' } })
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
  for (let tick = 0; tick < 9; tick++) session.advance(idle)
  session.receive({ type: 'inputs', place: 1, at: 0, from: 2, list: [idle(), idle(), late, idle()] })
  session.advance(idle)
  expect(session.rollbacks).toBeGreaterThan(0)
  let state = newState(game, { players: 2, seed: 3 }, straight)
  while (state.tick < session.state.tick) state = step(game, state, [idle(), state.tick === 4 ? late : idle()])
  expect(hashState(session.state)).toBe(hashState(state))
  const quiet = createSimulationHost()
  let without = newState(game, { players: 2, seed: 3 }, quiet)
  while (without.tick < session.state.tick) without = step(game, without, [idle(), idle()])
  expect(hashState(without)).not.toBe(hashState(state))
  quiet.destroy()
})
