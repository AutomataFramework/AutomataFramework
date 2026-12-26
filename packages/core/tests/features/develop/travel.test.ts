import { expect, test } from 'bun:test'
import {
  type Play,
  type Inputs,
  type Json,
  type Start,
  type Simulation,
  createSimulation,
  createSimulationHost,
  createTimeTravel,
  developModule,
  drawFrame,
  engineFor,
  gameTick,
  hashState,
  newState,
  openRenderer,
  simulationOf,
  recordPlay,
  replayPlay,
  step,
  timeTravel,
  trait,
  wasPressed,
  effect,
  takeEffects,
  buzz,
  takeBuzzes,
  playSound,
  takeSounds,
  createRuleManager,
  createRuleMemory,
  ruleTraces,
  hostOf,
} from '../../../src/index.ts'

const start: Start = { seed: 12, players: 1 }
const emptyPlay = {
  seed: 12,
  players: 1,
  id: 'game',
  format: 1,
  game: 'game',
  build: '',
  runs: [],
  end: { tick: 0, hash: '' },
}
const cargo = trait('cargo', { weight: 1 })
const noise = effect<number>('noise')
const frame = (tick: number): Inputs => [{ down: tick % 7 < 4 ? ['run'] : [], sticks: {} }]
function counter() {
  let updates = 0
  return {
    updates: () => updates,
    game: {
      id: 'counter',
      traits: [cargo],
      modules: [
        {
          name: 'audio',
          build(engine: import('../../../src/index.ts').Engine) {
            engine.shared(noise)
          },
        },
      ],
      start(_: Start, simulation: Simulation) {
        simulation.spawn(cargo({ weight: 4 }))
        return { points: 0 }
      },
      systems: {
        onTick: [
          (simulation: Simulation) => {
            updates++
            const game = simulation.game as { points: number }
            game.points += wasPressed(simulation, 'run') ? 10 : 1
            simulation.emit(noise, gameTick(simulation))
            playSound(simulation, 'bell')
            buzz(simulation, 10)
          },
        ],
      },
    },
  }
}
test('the last 600 ticks each cost at most 29 updates, including the partial first interval', async () => {
  const { game, updates } = counter()
  const { plan, content } = await engineFor(game).build()
  using host = createSimulationHost()
  const recorded = recordPlay(game, start, undefined, host)
  const hashes: string[] = []
  for (let index = 0; index < 1237; index++) hashes.push(hashState(recorded.push(frame(index))))
  const play = recorded.finish()
  const offered: Play[] = []
  using tool = createTimeTravel(plan, content, play as Json, { offer: (old) => offered.push(old) })
  expect(tool.last).toBe(1237)
  expect(tool.first).toBe(0)
  const originalBytes = tool.mementoBytes
  expect(originalBytes).toBeGreaterThan(0)
  for (let tick = 1237; tick >= 637; tick--) {
    const before = updates()
    tool.seek(tick)
    expect(updates() - before).toBeLessThanOrEqual(29)
    expect(tool.snapshot().hash).toBe(hashes[tick - 1]!)
  }
  const before = updates()
  tool.seek(599)
  expect(updates() - before).toBe(299)
  tool.step(3)
  expect(tool.snapshot().hash).toBe(hashes[601]!)
  const saved = JSON.parse(JSON.stringify(tool.snapshot()))
  tool.seek(20)
  tool.restore(saved)
  expect(tool.snapshot().hash).toBe(hashes[601]!)
  tool.resume()
  expect(offered).toEqual([play])
  expect(tool).not.toHaveProperty('discarded')
  expect(tool.last).toBe(602)
  tool.step(10)
  expect(tool.last).toBe(612)
  const branched = updates()
  tool.seek(299)
  expect(updates() - branched).toBeLessThanOrEqual(29)
  expect(tool.snapshot().hash).toBe(hashes[298]!)
  tool.seek(612)
  expect(tool.snapshot().hash).not.toBe(hashes[611]!)
  expect(replayPlay(game, tool.play() as Play, host).same).toBe(true)
  expect(tool.inspect.entities({ trait: 'cargo' })).toMatchObject([{ traits: { cargo: { weight: 4 } } }])
  expect(tool.inspect.entities({ trait: 'missing' })).toEqual([])
  using wide = createTimeTravel(plan, content, play as Json, { every: 150 })
  expect(wide.mementoBytes).toBeLessThan(originalBytes)
})
test('a renderer watches three steps per draw, pauses the game and suppresses seek effects', async () => {
  const { game } = counter()
  const { plan, content } = await engineFor({ ...game, modules: [...game.modules, developModule()] }).build()
  using simulation = createSimulation(plan, content, start)
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  for (let index = 0; index < 3; index++) step(simulation, frame(index))
  drawFrame(simulation, renderer)
  const tool = renderer.shared(timeTravel)
  expect(tool.inspect.changes()).toEqual([
    { tick: 0, key: 'points', before: 0, after: 10 },
    { tick: 1, key: 'points', before: 10, after: 11 },
    { tick: 2, key: 'points', before: 11, after: 12 },
  ])
  expect(takeEffects(simulation, noise)).toEqual([0, 1, 2])
  tool.pause()
  step(simulation, [])
  expect(gameTick(simulation)).toBe(3)
  tool.seek(2)
  expect(gameTick(simulation)).toBe(2)
  expect(takeEffects(simulation, noise)).toEqual([])
  expect(takeSounds(simulation)).toEqual([])
  expect(takeBuzzes(simulation)).toEqual([])
  tool.step()
  expect(tool.inspect.changes(2)).toHaveLength(1)
  expect(takeEffects(simulation, noise)).toEqual([2])
  expect(takeSounds(simulation)).toMatchObject([{ id: 'bell' }])
  expect(takeBuzzes(simulation)).toEqual([10])
  tool.resume()
  step(simulation, [])
  expect(tool.tick).toBe(4)
})
test('a renderer can rewind a new game before its first draw', async () => {
  const { game } = counter()
  const source = { ...game, modules: [...game.modules, developModule()] }
  using host = createSimulationHost()
  newState(source, start, host)
  const first = simulationOf(host)!
  using renderer = await openRenderer(first.plan, { parent: {} as HTMLElement })
  step(first, frame(0))
  drawFrame(first, renderer)
  const tool = renderer.shared(timeTravel)
  tool.pause()
  expect(tool.last).toBe(1)

  newState(source, { ...start, seed: 42 }, host)
  const next = simulationOf(host)!
  expect(tool.tick).toBe(0)
  expect(tool.last).toBe(0)
  expect(tool.paused).toBe(false)
  step(next, frame(1))
  step(next, frame(2))
  expect(tool.last).toBe(2)
  tool.seek(1)
  expect(gameTick(next)).toBe(1)
  expect(next.state.seed).toBe(42)
  drawFrame(next, renderer)
  expect(tool.tick).toBe(1)
})

test('only a listening tool evaluates later conditions and sees failed rules without changing hashes', async () => {
  const rules = createRuleManager()
  let tested = 0
  rules.registerTrigger('turn')
  rules.registerCondition('later', () => {
    tested++
    return true
  })
  rules.addRule({
    id: 'gate',
    trigger: 'turn',
    when: [
      { type: 'flag', name: 'locked', value: true },
      { type: 'custom', name: 'later' },
    ],
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [{ type: 'setFlag', name: 'won', value: true }],
  })
  const { plan, content } = await engineFor({
    systems: {
      onTick: [
        (simulation) => {
          rules.fire(simulation, createRuleMemory(), 'turn', { tick: gameTick(simulation) })
        },
      ],
    },
  }).build()
  using plain = createSimulation(plan, content, start)
  step(plain, [])
  expect(tested).toBe(0)
  expect(ruleTraces(hostOf(plain.state))).toEqual([])
  using tool = createTimeTravel(plan, content, emptyPlay)
  tool.step()
  expect(tested).toBe(1)
  expect(tool.inspect.rules()).toMatchObject([
    { rule: 'gate', passed: false, ran: 'nothing', conditions: [{ passed: false }, { passed: true }] },
  ])
  expect(tool.snapshot().hash).toBe(hashState(plain))
})

test('rule history uses input frames across hitstop and drops the old branch', async () => {
  const rules = createRuleManager()
  rules.registerTrigger('turn')
  rules.addRule({
    id: 'gate',
    trigger: 'turn',
    when: [],
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [{ type: 'setFlag', name: 'won', value: true }],
  })
  const { plan, content } = await engineFor({
    systems: {
      onTick: [
        (simulation) => {
          if (simulation.state.tick === 0) simulation.state.pace = { frozenTicks: 0, frozenUntil: 4 }
          else rules.fire(simulation, createRuleMemory(), 'turn', { tick: gameTick(simulation) })
        },
      ],
    },
  }).build()
  using tool = createTimeTravel(plan, content, emptyPlay)
  tool.step(5)
  expect(tool.inspect.rules(4)).toMatchObject([{ tick: 1, rule: 'gate', ran: 'then' }])
  expect(tool.inspect.rules(5)).toEqual([])
  tool.seek(4)
  expect(tool.inspect.rules()).toEqual([])
  tool.resume()
  tool.step()
  expect(tool.inspect.rules()).toHaveLength(1)
})

test('a snapshot beyond the branch cannot change the next recorded frame', async () => {
  const { game } = counter()
  const { plan, content } = await engineFor(game).build()
  using tool = createTimeTravel(plan, content, emptyPlay)
  tool.step(50)
  const future = tool.snapshot()
  tool.seek(10)
  tool.resume()
  tool.step(5)
  expect(() => tool.restore(future)).toThrow(RangeError)
  expect(tool.tick).toBe(15)
  expect(tool.paused).toBe(false)
  tool.step()
  expect(tool.last).toBe(16)
  expect(tool.tick).toBe(16)
  using host = createSimulationHost()
  expect(replayPlay(game, tool.play() as Play, host).same).toBe(true)
})

test('malformed snapshots fail before changing the simulation', async () => {
  const { plan, content } = await engineFor(counter().game).build()
  using tool = createTimeTravel(plan, content, emptyPlay)
  const snapshot = tool.snapshot()
  for (const saved of [null, [], { tick: 0 }, { tick: 0, state: null }, { tick: 0, state: [] }])
    expect(() => tool.restore({ ...snapshot, saved })).toThrow(/snapshot.*plain object/i)
  expect(tool.snapshot()).toEqual(snapshot)
})
