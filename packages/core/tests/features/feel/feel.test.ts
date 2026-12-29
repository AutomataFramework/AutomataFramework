import { expect, test } from 'bun:test'
import {
  emitter,
  createEngine,
  sceneActions,
  sceneEffects,
  takeEffects,
  loadGame,
  simulationOf,
  feelParticles,
  rendererHost,
  type FeelTable,
  type PlayerInput,
  Events,
  combineFeel,
  createFeel,
  registerFeelDefaults,
  createSimulation,
  createRollbackSession,
  defineGame,
  engineFor,
  gameFromPlan,
  gameTick,
  hashState,
  hostOf,
  newState,
  recordPlay,
  replayPlay,
  runCommandsNow,
  step,
  takePress,
  takeFeedback,
  takeSounds,
  takeSlowMotion,
  takeBuzzes,
  withRunCommands,
  timerAfter,
  timerLeft,
  createSimulationHost,
  shake,
  event,
  feel,
  drawFrame,
  openRenderer,
  feelTarget,
  shared,
} from '../../../src/index.ts'
import { mementoOf, restoreMemento } from '../../../src/replay/memento.ts'

const table: FeelTable = {
  format: 1,
  kind: 'feel',
  id: 'feel',
  entries: [
    {
      id: 'hard',
      event: 'hit',
      fromStrength: 0.5,
      scaleByStrength: true,
      camera: { trauma: 0.8, kickPercent: 2 },
      sound: { id: 'thud', pitchSpread: 0.1 },
      hitstopTicks: 3,
      slowMotion: { scale: 0.5, ticks: 2 },
      flash: { strength: 0.6 },
      haptics: { strength: 0.75, milliseconds: 90, phone: true },
    },
    { id: 'soft', event: 'hit', camera: { trauma: 0.1 }, slowMotion: { scale: 0.75, ticks: 5 } },
  ],
}
const start = { players: 2, seed: 7 }
const idle = (): PlayerInput => ({ down: [], sticks: {} })
const jump = { down: ['jump'], sticks: {}, commands: [{ name: 'up' }] }

function vibration(fromStrength: number, minimumStrength: number, strength: number) {
  const haptics = { strength: 0.6, minimumStrength, milliseconds: 90 }
  const entries = [{ id: 'hard', event: 'hit', fromStrength, haptics }]
  return combineFeel({ ...table, entries }, [{ name: 'hit', impact: { strength } }], 0).haptics
}

test('haptics scale from the row threshold up to the configured strength', () => {
  expect(vibration(1, 0.2, 1)?.strength).toBe(0.6)
  expect(vibration(0.5, 0, 0.5)).toBeUndefined()
  expect(vibration(0.5, 0, 0.75)?.strength).toBeCloseTo(0.3)
  expect(vibration(0.5, 0.2, 0.5)?.strength).toBeCloseTo(0.12)
})

test('ten hits give one impact and ten sounds', async () => {
  const hit = { name: 'hit', impact: { strength: 0.75, direction3D: { x: 1, y: 0, z: 0 } } }
  const ten = Array.from({ length: 10 }, () => hit)
  const one = combineFeel(table, [hit], 2)
  const many = combineFeel(table, ten, 2)
  expect(many).toEqual({ ...one, sounds: ten.map(() => one.sounds[0]!) })
  expect(many.kickDirection).toEqual([1, 0, 0])
  expect(many.trauma).toBeCloseTo(0.6)
  expect(combineFeel(table, [...ten, { name: 'hit', impact: { strength: 0.3 } }], 2).slowMotion).toEqual({
    scale: 0.5,
    untilTick: 7,
  })
  const game = defineGame({
    modules: [createFeel(table)],
    systems: {
      onTick: [
        (simulation) => {
          if (gameTick(simulation)) return
          for (const item of ten) simulation.trigger(Events.hit, item.impact)
          shake(simulation, 0.2)
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation(plan, content, start)
  step(simulation, [])
  expect(simulation.state.seed).toBe(7)
  expect(takeSounds(simulation)).toHaveLength(10)
  expect(takeFeedback(simulation).map((item) => item.type)).toEqual(['shake', 'flash', 'kick', 'rumble'])
  expect(takeBuzzes(simulation)).toEqual([90])
  expect(takeSlowMotion(simulation)).toBe(0.5)
  expect(simulation.state.pace).toEqual({ frozenTicks: 0, frozenUntil: 4 })
  const deadline = timerAfter(simulation, 2)
  for (let index = 0; index < 3; index++) step(simulation, [])
  expect(timerLeft(simulation, deadline)).toBe(2)
  step(simulation, [])
  expect(takeSlowMotion(simulation)).toBe(0.5)
  step(simulation, [])
  expect(takeSlowMotion(simulation)).toBe(1)
})

const game = defineGame({
  modules: [createFeel(table)],
  start: () => ({ log: [] as string[] }),
  command(simulation, command, player) {
    simulation.game.log.push(player + command.name)
  },
  update({ log }, simulation) {
    const tick = gameTick(simulation)
    if (tick === 0) simulation.trigger(Events.hit)
    if (
      simulation.input.wasPressed('jump', 1) &&
      simulation.input.isDown('jump', 1) &&
      takePress(simulation, 'jump', 1)
    )
      log.push('jump')
    log.push(String(tick))
  },
})

test('a paused command and a released press survive hitstop, memento restore and replay', () => {
  const live = gameFromPlan(game)
  using own = createSimulationHost()
  const state = newState(live, start, own)
  step(live, state, [idle(), idle()])
  runCommandsNow(live, state, 0, [{ name: 'menu' }])
  expect(state.game.log).toEqual(['0'])
  const recorded = withRunCommands([idle(), jump], hostOf(state))
  step(live, state, recorded)
  const saved = mementoOf(state, own)
  expect(saved.frozenCommands.map((item) => item.command.name)).toEqual(['menu', 'up'])
  using other = createSimulationHost()
  const restored = restoreMemento(saved, other)
  const recording = recordPlay(live, start)
  recording.push([idle(), idle()])
  recording.push(recorded)
  for (let tick = 2; tick <= 5; tick++) {
    const inputs = [tick === 3 ? { ...idle(), commands: [{ name: 'later' }] } : idle(), idle()]
    step(live, state, inputs)
    step(live, restored, inputs)
    recording.push(inputs)
  }
  expect(state.game.log).toEqual(['0', '0menu', '1up', '0later', 'jump', '1', '2'])
  expect(hashState(restored)).toBe(hashState(state))
  const replay = replayPlay(live, recording.finish())
  expect(replay.same).toBe(true)
  expect(replay.hash).toBe(hashState(state))
})

test('a correction inside hitstop matches an on-time run', () => {
  const late = createRollbackSession(game, start, { place: 0 })
  const early = createRollbackSession(game, start, { place: 0 })
  const packet = { type: 'inputs', place: 1, from: 2, at: 0, list: [jump, idle(), idle(), idle()] } as const
  early.receive({ ...packet, list: [...packet.list] })
  for (let tick = 0; tick < 6; tick++) {
    late.advance(idle)
    early.advance(idle)
  }
  late.receive({ ...packet, list: [...packet.list] })
  late.advance(idle)
  early.advance(idle)
  expect(late.rollbacks).toBe(1)
  expect(late.state.game.log).toContain('jump')
  expect(hashState(late.state)).toBe(hashState(early.state))
  late.context.destroy()
  early.context.destroy()
})

test('a custom event squashes a shared target only in the drawing', async () => {
  const yard = shared('yard', { guard: { x: 4, y: 5 } })
  const slam = event<{ target: string }>('slam')
  const file = feel.schema.parse({
    ...table,
    entries: [{ id: 'door', event: 'slam', squash: { amount: 0.3, ticks: 12 } }],
  })
  const definition = defineGame({
    modules: [createFeel(file)],
    shared: [yard],
    systems: { onTick: [(simulation) => simulation.trigger(slam, { target: 'yard.guard' })] },
  })
  const { plan, content } = await engineFor(definition).build()
  using simulation = createSimulation(plan, content, start)
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  step(simulation, [])
  const guard = simulation.shared(yard).guard
  drawFrame(simulation, renderer, 0, 0)
  expect(feelTarget(renderer, guard)?.squash).toBeCloseTo(0.3)
  expect(guard).toEqual({ x: 4, y: 5 })
  renderer.destroy()
})

async function sparkFiles() {
  const manifest = {
    format: 2,
    id: 'game',
    name: 'Sparks',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    content: [
      { id: 'feel', kind: 'feel', path: 'config/feel.json' },
      { id: 'sparks', kind: 'emitter', path: 'content/sparks.json' },
    ],
    assets: [{ id: 'ember', kind: 'image', path: 'ember.png' }],
  }
  const sparks = await Bun.file('docs/examples/sparks.json').json()
  const files: Record<string, unknown> = {
    'automata.json': manifest,
    'config/feel.json': {
      ...table,
      entries: [{ id: 'sparks', event: 'hit', particles: 'sparks', scaleByStrength: true }],
    },
    'content/sparks.json': sparks,
  }
  return (path: string) => JSON.stringify(files[path])
}

test('sound and effect requests follow subjects in two and three dimensions', async () => {
  const read = await sparkFiles()
  const position2D = { x: 3, y: 5 }
  const position3D = { x: 2, y: 7, z: 11 }
  const { plan, content } = await createEngine()
    .add(createFeel())
    .kinds(emitter)
    .actions(...sceneActions)
    .shared(shared('yard', { bell: position2D, torch: position3D }))
    .build({ read: async (path) => new TextEncoder().encode(read(path)) })
  using simulation = createSimulation(plan, content, start)
  const sound = plan.actions.get('sound')!
  const effect = plan.actions.get('effect')!
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  try {
    expect(sound.run(simulation, { sound: 'chime' }, { own: {} })).toBe('done')
    expect(sound.run(simulation, { sound: 'bell', at: 'yard.bell', volume: 0 }, { own: {} })).toBe('done')
    expect(sound.run(simulation, { sound: 'fire', at: 'yard.torch', volume: 0.4 }, { own: {} })).toBe('done')
    expect(takeSounds(simulation)).toEqual([
      { id: 'chime', options: {} },
      { id: 'bell', options: { position2D, volume: 0 } },
      { id: 'fire', options: { position3D, volume: 0.4 } },
    ])
    const burst = (at: string) => effect.run(simulation, { emitter: 'sparks', at }, { own: {} })
    expect(burst('yard.bell')).toBe('done')
    expect(burst('yard.torch')).toBe('done')
    drawFrame(simulation, renderer, 0, 0)
    expect(feelParticles(renderer).map(({ file, impact }) => [file.id, impact])).toEqual([
      ['sparks', { position2D }],
      ['sparks', { position3D }],
    ])
    expect(takeEffects(simulation, sceneEffects)).toEqual([])
    expect(() => burst('missing')).toThrow('No effect position')
    expect(() => sound.run(simulation, { sound: 'chime', at: 'missing' }, { own: {} })).toThrow('No sound source')
  } finally {
    renderer.destroy()
  }
})

test('config/feel.json drives a seeded emitter and obeys reduced motion', async () => {
  const read = await sparkFiles()
  const { plan, content } = await engineFor(defineGame({ modules: [createFeel()], kinds: [emitter] })).build({
    read: async (path) => new TextEncoder().encode(read(path)),
  })
  using simulation = createSimulation(plan, content, start)
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const point = { x: 4, y: 5 }
  simulation.trigger(Events.hit, { position2D: point, strength: 0.5 })
  point.x = 20
  step(simulation, [])
  drawFrame(simulation, renderer, 0, 0.5)
  expect(feelParticles(renderer)).toMatchObject([
    { file: { count: 12 }, impact: { position2D: { x: 4 } }, time: { tick: 1, tickProgress: 0.5 } },
  ])
  rendererHost(renderer).motion = 2
  drawFrame(simulation, renderer, 0, 0.5)
  expect(feelParticles(renderer)[0]?.time).toEqual({ startTick: 0, tick: 0, tickProgress: 0 })
  expect(simulation.state.pace).toBeUndefined()
  renderer.destroy()
})

test('a harder correction emits only the extra trauma', () => {
  const impacts: number[] = []
  const definition = defineGame({
    systems: {
      onTick: [
        (simulation) => {
          if (gameTick(simulation) === 3) shake(simulation, simulation.input.isDown('jump', 1) ? 0.8 : 0.5)
        },
      ],
    },
  })
  const session = createRollbackSession(definition, start, {
    place: 0,
    effects: ({ feedback }) => {
      for (const item of feedback) if (item.type === 'shake') impacts.push(item.strength)
    },
  })
  for (let index = 0; index < 6; index++) session.advance(idle)
  session.receive({ type: 'inputs', place: 1, from: 2, list: [jump], at: 0 })
  session.advance(idle)
  session.receive({ type: 'inputs', place: 1, from: 3, list: [idle()], at: 1 })
  session.advance(idle)
  expect(impacts).toHaveLength(2)
  expect(impacts[0]).toBe(0.5)
  expect(impacts[1]).toBeCloseTo(0.3)
  session.context.destroy()
})

test('frozen ticks preserve the early press window and defer presence changes', async () => {
  const seen: number[][] = []
  const presses: boolean[] = []
  const { plan, content } = await engineFor(
    defineGame({
      modules: [createFeel(table)],
      systems: {
        onTick: [
          (simulation) => {
            seen.push(simulation.state.players.map(({ id }) => id))
            if (!gameTick(simulation)) simulation.trigger(Events.hit)
            else presses.push(takePress(simulation, 'dash'))
          },
        ],
      },
    }),
  ).build()
  using simulation = createSimulation(plan, content, start)
  step(simulation, [{ ...idle(), down: ['dash'] }, idle()])
  for (let tick = 0; tick < 3; tick++) step(simulation, [idle(), { ...idle(), away: true }])
  expect(seen).toEqual([[0, 1]])
  expect(simulation.state.players).toHaveLength(2)
  step(simulation, [
    { ...idle(), early: { dash: 1 } },
    { ...idle(), away: true },
  ])
  step(simulation, [{ ...idle(), early: { dash: 3 } }, idle()])
  expect(presses).toEqual([true, false])
  expect(seen).toEqual([[0, 1], [0], [0, 1]])
})

test('a held press during a freeze gives one edge', async () => {
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation<{ log: string[] }>(plan, content, start)
  step(simulation, [idle(), idle()])
  step(simulation, [idle(), jump])
  const held = { ...idle(), down: ['jump'] }
  for (let tick = 0; tick < 4; tick++) step(simulation, [idle(), held])
  expect(simulation.game.log).toEqual(['0', '1up', 'jump', '1', '2'])
})

test('a correction keeps earlier particles and rebuilds identical bursts once each', async () => {
  const definition = defineGame({
    modules: [createFeel()],
    kinds: [emitter],
    systems: {
      onTick: [
        (simulation) => {
          const tick = gameTick(simulation)
          if (tick === 0 || tick === 3) simulation.trigger(Events.hit, { position2D: { x: tick, y: 1 } })
          if (tick === 3) simulation.trigger(Events.hit, { position2D: { x: tick, y: 1 } })
        },
      ],
    },
  })
  using own = createSimulationHost()
  const read = await sparkFiles()
  expect((await loadGame(async (path) => read(path), own)).ok).toBe(true)
  const session = createRollbackSession(definition, start, { place: 0, context: own })
  const simulation = simulationOf(own)!
  const renderer = await openRenderer(simulation.plan, { parent: {} as HTMLElement })
  for (let tick = 0; tick < 6; tick++) session.advance(idle)
  drawFrame(simulation, renderer)
  const before = feelParticles(renderer).map(({ file, startTick }) => [file.seed, startTick])
  expect(before.map((entry) => entry[1])).toEqual([0, 3, 3])
  session.receive({ type: 'inputs', place: 1, from: 2, list: [jump], at: 0 })
  session.advance(idle)
  expect(session.rollbacks).toBe(1)
  drawFrame(simulation, renderer)
  expect(feelParticles(renderer).map(({ file, startTick }) => [file.seed, startTick])).toEqual(before)
  renderer.destroy()
})

const shakingGame = defineGame({
  command: (simulation) => shake(simulation, 0.7),
  systems: { onTick: [(simulation) => shake(simulation, 0.3)] },
})

test('commands and tick systems share the strongest shake for the tick', async () => {
  const { plan, content } = await engineFor(shakingGame).build()
  using simulation = createSimulation(plan, content, start)
  step(simulation, [jump, idle()])
  expect(takeFeedback(simulation)).toEqual([{ type: 'shake', strength: 0.7 }])
})

test.each(['input', 'immediate'])('%s commands share one shake with the live game tick', (mode) => {
  const live = gameFromPlan(shakingGame)
  using own = createSimulationHost()
  const state = newState(live, start, own)
  if (mode === 'immediate') runCommandsNow(live, state, 0, jump.commands)
  step(live, state, mode === 'immediate' ? withRunCommands([idle(), idle()], own) : [jump, idle()])
  expect(takeFeedback(simulationOf(own))).toEqual([{ type: 'shake', strength: 0.7 }])
})

test('a correction cannot move a second target flash inside the first flash cooldown', () =>
  checkFlash(20, { amount: 0.2, ticks: 30 }))
test('a flash without squash stays on cooldown when tick 19 is corrected', () => checkFlash(19))

async function checkFlash(lastTick: number, squash?: { amount: number; ticks: number }) {
  const yard = shared('yard', { guard: { x: 4, y: 5 } })
  const definition = defineGame({
    shared: [yard],
    modules: [
      createFeel({
        ...table,
        entries: [{ id: 'hit', event: 'hit', flash: { strength: 1 }, ...(squash && { squash }) }],
      }),
    ],
    systems: {
      onTick: [
        (simulation) => {
          const tick = gameTick(simulation)
          if (tick === 0 || tick === (simulation.input.isDown('jump', 1) ? 19 : 20))
            simulation.trigger(Events.hit, { target: 'yard.guard' })
        },
      ],
    },
  })
  using own = createSimulationHost()
  const session = createRollbackSession(definition, start, { place: 0, context: own })
  const simulation = simulationOf(own)!
  const renderer = await openRenderer(simulation.plan, { parent: {} as HTMLElement })
  rendererHost(renderer).hitFlash = true
  session.receive({ type: 'idle', place: 1, from: 2, to: 18 })
  for (let tick = 0; tick <= lastTick; tick++) session.advance(idle)
  drawFrame(simulation, renderer)
  const flash = () => feelTarget(renderer, simulation.shared(yard).guard)?.flash
  if (lastTick === 20) expect(flash()).toBeGreaterThan(0)
  else expect(flash() ?? 0).toBe(0)
  session.receive({ type: 'inputs', place: 1, from: 19, list: [jump], at: 17 })
  session.advance(idle)
  expect(session.rollbacks).toBe(1)
  drawFrame(simulation, renderer)
  expect(flash()).toBe(0)
  renderer.destroy()
}

test('defaults belong to one simulation and any authored row owns its whole event', async () => {
  const feedbackGame = defineGame({
    modules: [
      createFeel({ ...table, entries: [{ id: 'strong', event: 'hit', fromStrength: 0.8, camera: { trauma: 0.9 } }] }),
    ],
  })
  const { plan, content } = await engineFor(feedbackGame).build()
  using first = createSimulation(plan, content, start)
  using second = createSimulation(plan, content, start)
  const defaults = [
    { id: 'land', event: 'land', sound: { id: 'thud' } },
    { id: 'hit', event: 'hit', camera: { trauma: 0.3 } },
  ]
  registerFeelDefaults(first, defaults)
  registerFeelDefaults(first, defaults)
  for (const simulation of [first, second]) {
    simulation.trigger(Events.land, {})
    simulation.trigger(Events.hit, { strength: 0.5 })
    step(simulation, [])
    expect(takeSounds(simulation).map((sound) => sound.id)).toEqual(simulation === first ? ['thud'] : [])
    expect(takeFeedback(simulation)).toEqual([])
    simulation.trigger(Events.hit, { strength: 1 })
    step(simulation, [])
    expect(takeFeedback(simulation)).toEqual([{ type: 'shake', strength: 0.9 }])
  }
})
