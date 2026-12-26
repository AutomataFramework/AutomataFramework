import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { z } from 'zod'
import {
  type Game,
  commandRunner,
  createRollbackSession,
  isDown,
  type State,
  createRuleManager,
  createRuleMemory,
  createSaves,
  flagOf,
  hashState,
  itemCountOf,
  recordPlay,
  contentValue,
  readContent,
  replayPlay,
  ruleAction,
  ruleCondition,
  setFlag,
  step,
  takeFeedback,
} from '@automataframework/core'
import {
  createSequences,
  createSequencer,
  sequenceHolds,
  sequenceProblems,
  sequenceKind,
  type SequenceFile,
} from '../../../src/entries/sequences.ts'
import { createTalker, createTalks, dialogueKind, spokenTicks } from '../../../src/entries/talk.ts'
import { requestRoute, createWalk, createPathMap, createBlockers, type PathsFile } from '../../../src/entries/paths.ts'
import { registerItemActions } from '../../../src/entries/items.ts'

const paths: PathsFile = {
  format: 1,
  kind: 'paths',
  id: 'dock',
  graph: {
    places: [
      { id: 'pier', position2D: { x: 0, y: 0 } },
      { id: 'boat', position2D: { x: 3, y: 0 } },
    ],
    edges: [{ from: 'pier', to: 'boat', cost: 1 }],
  },
}
const map = createPathMap(paths)
const move = { type: 'move', who: 'guide', to: 'boat' } as const
const wait = { type: 'wait', ticks: 2 } as const
const flag = { type: 'flag', name: 'ready', value: true } as const
const call = { type: 'call', name: 'bell', params: { times: 3 } } as const
const give = { type: 'give', item: 'ticket', count: 4 } as const
const scene: SequenceFile = {
  format: 1,
  kind: 'sequence',
  id: 'board',
  paths: 'dock',
  skippable: true,
  steps: [
    move,
    wait,
    { type: 'say', words: 'aboard', ticks: 2 },
    { type: 'waitFor', when: [flag], ticks: 2 },
    { type: 'together', steps: [call, { type: 'move', who: 'guide', to: 'pier' }] },
    give,
    // oxlint-disable-next-line no-thenable -- rule actions
    { type: 'run', then: [{ type: 'setFlag', name: 'paid', value: true }] },
  ],
}
function init() {
  return {
    memory: createRuleMemory(),
    talks: createTalks(),
    sequences: createSequences(),
    walk: createWalk(),
    position2D: { x: 0, y: 0 },
    blockers: createBlockers(paths),
  }
}
type Data = ReturnType<typeof init>
const dialogue = {
  format: 1,
  kind: 'dialogue',
  id: 'dock',
  cards: [{ id: 'hello', lines: [{ words: 'hi' }] }],
} as const
function setup(file: SequenceFile = scene) {
  const simulation = testSimulation()
  const manager = createRuleManager<Data>()
  registerItemActions(manager, {
    format: 1,
    kind: 'items',
    id: 'pack',
    kinds: [{ id: 'paper', label: 'paper' }],
    items: [{ id: 'ticket', kind: 'paper', name: 'ticket', icon: 'ticket', stack: 2 }],
  })
  const talker = createTalker(manager, [contentValue(dialogueKind, dialogue)])
  const runner = createSequencer(manager, [file], {
    talker,
    talks: (event) => event.subject!.talks,
    walker: (who, event) => (who === 'guide' ? { ...event.subject!, map, speed: 1 } : undefined),
  })
  runner.registerActions((event) => event.subject!.sequences)
  const data = init()
  const read = (subject: Data) => ({ subject, memory: subject.memory })
  const update = (tick: number, subject = data) =>
    runner.update(simulation, { tick }, subject.sequences, () => read(subject))
  return { runner, manager, talker, data, read, update, simulation }
}
function ferry() {
  const { runner, read } = setup()
  runner.registerStep(
    'bell',
    ({ memory }, params, own) => {
      own.times = Number(own.times ?? 0) + 1
      if (own.times !== params.times) return 'running'
      setFlag(memory, 'rang', true)
      return 'done'
    },
    { times: z.int() },
    { finish: ({ memory }) => setFlag(memory, 'rang', true) },
  )
  const game: Game<Data> = {
    init,
    update(state, _inputs, simulation) {
      if (!state.tick) runner.start(state, state.game.sequences, 'board')
      runner.update(simulation, state, state.game.sequences, () => read(state.game))
      return state
    },
  }
  return { game, runner }
}
const input = [{ down: [], sticks: {} }]
const start = { players: 1, seed: 7 }
test('C20 move, wait, words, waitFor timeout, together, give and run advance on their due ticks', () => {
  const recording = recordPlay(ferry().game, start)
  const progress = []
  for (let tick = 0; tick <= 11; tick++) {
    const { game } = recording.push(input)
    progress.push(game.sequences.runs[0]?.places[0]?.path[0])
    expect(game.position2D.x).toBe(Math.min(tick + 1, 3, 11 - tick))
    expect(itemCountOf(game.memory, 'ticket')).toBe(tick === 11 ? 2 : 0)
    for (const name of ['paid', 'rang', 'sequence.board.done']) expect(flagOf(game.memory, name)).toBe(tick === 11)
  }
  expect(progress).toEqual([
    'step-1',
    'step-1',
    'step-2',
    'step-2',
    'step-2',
    'step-3',
    'step-3',
    'step-4',
    'step-4',
    'step-5',
    'step-5',
    undefined,
  ])
})
test('C21 save every tick and replay the ferry to the same hash', () => {
  const { game } = ferry()
  const recording = recordPlay(game, start)
  const storage = new Map<string, string>()
  const saves = createSaves(
    {
      get: (key) => storage.get(key) ?? null,
      set: (key, value) => storage.set(key, value),
      remove: (key) => storage.delete(key),
    },
    'board',
    () => 1,
  )
  const restored: State<Data>[] = []
  for (let tick = 0; tick < 12; tick++) {
    const state = recording.push(input)
    expect(saves.write('1', state).ok).toBe(true)
    const result = saves.read('1')
    if (!result.ok) throw new Error(JSON.stringify(result.problems))
    const saved = result.value as State<Data>
    expect(saved.game.sequences).toEqual(state.game.sequences)
    restored.push(saved)
  }
  const play = recording.finish()
  expect(replayPlay(game, play).same).toBe(true)
  for (const state of restored) {
    while (state.tick < 12) step(game, state, input)
    expect(hashState(state)).toBe(play.end.hash)
  }
})
const clock = { tick: 0 }
test('C22 personal and global holds reject overlaps and report running', () => {
  const { runner, data, manager } = setup({ ...scene, steps: [wait] })
  const { sequences, memory } = data
  const event = { ...clock, player: 2, subject: data }
  manager.run(testSimulation(), memory, [{ type: 'custom', name: 'sequences.start', params: { id: 'board' } }], event)
  expect(manager.test(memory, [{ type: 'custom', name: 'sequences.running' }], event)).toBe(true)
  expect(sequenceHolds(sequences, 1)).toBe(false)
  expect(sequenceHolds(sequences, 2)).toBe(true)
  expect(runner.start(clock, sequences, 'board', event)).toBe(false)
  expect(runner.start(clock, sequences, 'board')).toBe(false)
  const global = createSequences()
  expect(runner.start(clock, global, 'board')).toBe(true)
  for (const player of [1, 2]) {
    expect(sequenceHolds(global, player)).toBe(true)
    expect(runner.start(clock, global, 'board', { player })).toBe(false)
  }
})
test('C23 together waits for the slower branch and rejects nesting and invalid sizes', () => {
  for (const ticks of [1, 4]) {
    const { data, runner, update } = setup({
      ...scene,
      steps: [{ type: 'together', steps: [move, { ...wait, ticks }] }],
    })
    runner.start(clock, data.sequences, 'board')
    for (let tick = 0; tick <= 4; tick++) {
      update(tick)
      expect(sequenceHolds(data.sequences, 0)).toBe(tick < Math.max(2, ticks))
    }
  }
  for (const steps of [
    [wait],
    Array.from({ length: 5 }, () => wait),
    [wait, { type: 'together', steps: [wait, wait] }],
  ])
    expect(readContent(sequenceKind, { ...scene, steps: [{ type: 'together', steps }] }).ok).toBe(false)
})
test('C24 named steps keep their own data and require registration', () => {
  const { runner, data, update } = setup({ ...scene, steps: [call] })
  const begin = () => runner.start(clock, data.sequences, 'board')
  expect(begin).toThrow('Register the step "bell" first.')
  runner.registerStep('bell', ({ tick }, params, own) => {
    expect(own.count ?? 0).toBe(tick)
    own.count = tick + 1
    return own.count === params.times ? 'done' : 'running'
  })
  begin()
  for (let tick = 0; tick < 3; tick++) {
    update(tick)
    expect(data.sequences.runs.length).toBe(tick === 2 ? 0 : 1)
  }
})
test('C25 skip at every ferry tick leaves the same facts, items, log and places', () => {
  const { game, runner } = ferry()
  const recording = recordPlay(game, start)
  const snapshots = [init()]
  runner.start(clock, snapshots[0]!.sequences, 'board')
  for (let tick = 0; tick < 11; tick++) snapshots.push(structuredClone(recording.push(input).game))
  const end = recording.push(input).game
  for (const subject of snapshots) {
    expect(runner.skip(testSimulation(), clock, subject.sequences, () => ({ subject, memory: subject.memory }))).toBe(
      true,
    )
    expect(subject).toMatchObject({
      memory: end.memory,
      talks: end.talks,
      position2D: end.position2D,
      sequences: end.sequences,
    })
  }
})
test('C25 only a held player can send sequences.skip', () => {
  const simulation = testSimulation()
  const { runner, data, manager } = setup({ ...scene, steps: [wait] })
  runner.start(clock, data.sequences, 'board', { player: 1 })
  takeFeedback(simulation)
  for (const player of [0, 1]) {
    expect(
      manager.command(simulation, data.memory, { name: 'sequences.skip' }, { ...clock, subject: data, player }),
    ).toBe(true)
    expect(sequenceHolds(data.sequences, 1)).toBe(player === 0)
    expect(takeFeedback(simulation)).toEqual(player === 0 ? [] : [{ type: 'hud', name: 'sequences.skipped', player }])
  }
})
test('C26 framework steps reserve camera names, resume and finish', () => {
  const name = 'dock.move'
  const shot = { object: 'dock', seconds: 3 }
  const { runner, data, update, read } = setup({ ...scene, steps: [{ ...call, name, params: shot }] })
  expect(() => runner.registerStep('camera.pan', () => 'done')).toThrow(
    'The step name "camera.pan" is reserved for the framework.',
  )
  runner.registerStep(
    name,
    (_, params, own) => {
      own.left = Number(own.left ?? params.seconds) - 1
      return own.left ? 'running' : 'done'
    },
    undefined,
    { finish: ({ memory }, _, own) => setFlag(memory, 'finished', own.left === 2) },
  )
  runner.start(clock, data.sequences, 'board')
  update(0)
  const copy = JSON.parse(JSON.stringify(data))
  update(1, copy)
  expect(copy.sequences.runs[0].places).toEqual([{ path: ['step-1'], own: { left: 1 } }])
  update(2, copy)
  expect(copy.sequences.runs).toEqual([])
  runner.skip(testSimulation(), clock, data.sequences, () => read(data))
  expect(flagOf(data.memory, 'finished')).toBe(true)
})
test('CUT-3 the camera duration has the same fix at load and start', () => {
  const params = { object: 'dock', seconds: 1 }
  const file = { ...scene, steps: [{ ...call, name: 'camera.move', params }] }
  const { runner, data } = setup(file)
  runner.registerStep('camera.move', () => 'done')
  params.seconds = 0
  const message = new Error('"seconds" is invalid. Use more than 0 seconds.')
  expect(() => setup(file)).toThrow(message)
  expect(() => runner.start(clock, data.sequences, 'board')).toThrow(message)
})
test('CUT-4 reading the skip event leaves the state hash unchanged', () => {
  const queueSimulation = testSimulation()

  const { game, runner } = ferry()
  const state = recordPlay(game, start).push(input)
  const subject = state.game
  const skip = () => runner.skip(queueSimulation, state, subject.sequences, () => ({ subject, memory: subject.memory }))
  takeFeedback(queueSimulation)
  expect(skip()).toBe(true)
  const hash = hashState(state)
  expect(
    takeFeedback(queueSimulation).filter((event) => event.type === 'hud' && event.name === 'sequences.skipped'),
  ).toEqual([{ type: 'hud', name: 'sequences.skipped', player: 0 }])
  expect(hashState(state)).toBe(hash)
  expect(skip()).toBe(false)
  expect(takeFeedback(queueSimulation)).toEqual([])
})
test('C27 cards wait for the player and words emit one line until spokenTicks', () => {
  const { simulation, runner, data, update, read, talker } = setup({
    format: 1,
    kind: 'sequence',
    id: 'board',
    steps: [
      { type: 'say', talk: 'dock', card: 'hello' },
      { type: 'say', words: 'bye' },
    ],
  })
  const who = { player: 2, subject: data }
  takeFeedback(simulation)
  runner.start(clock, data.sequences, 'board', who)
  update(0)
  expect(data.talks.open[2]?.card).toBe('hello')
  expect(runner.skip(simulation, clock, data.sequences, () => read(data), 2)).toBe(false)
  talker.next(simulation, { tick: 1 }, data.talks, data.memory, who)
  update(1)
  update(spokenTicks)
  expect(data.talks.log).toEqual([
    ['', 'hi'],
    ['', 'bye'],
  ])
  expect(takeFeedback(simulation)).toEqual([{ type: 'line', speaker: '', words: 'bye', ticks: spokenTicks, at: 1 }])
  expect(data.sequences.runs[0]?.places[0]?.path).toEqual(['step-2'])
  update(spokenTicks + 1)
  expect(data.sequences.runs).toEqual([])
})
test('C28 both file kinds use core conditions and actions', () => {
  for (const type of ['flag', 'unknown']) {
    const condition = { ...flag, type }
    const action = { ...flag, type: type === 'flag' ? 'setFlag' : type }
    const when = [condition]
    const effects = [action]
    const valid =
      ruleCondition.safeParse({ id: 'one', ...condition }).success &&
      ruleAction.safeParse({ id: 'one', ...action }).success
    expect(
      readContent(sequenceKind, {
        ...scene,
        steps: [
          { type: 'waitFor', when },
          // oxlint-disable-next-line no-thenable -- rule actions
          { type: 'run', then: effects },
        ],
      }).ok,
    ).toBe(valid)
    expect(
      readContent(dialogueKind, {
        ...dialogue,
        // oxlint-disable-next-line no-thenable -- rule actions
        cards: [{ id: 'hello', when, lines: [{ words: 'hi', then: effects }] }],
      }).ok,
    ).toBe(valid)
  }
})

test('A rule can skip its own run without repeating the action or removing another player', () => {
  const { runner, data, update } = setup({
    ...scene,
    steps: [
      {
        type: 'run',
        // oxlint-disable-next-line no-thenable -- rule actions
        then: [{ type: 'custom', name: 'sequences.skip' }],
      },
      wait,
      { ...give, count: 1 },
    ],
  })
  runner.start(clock, data.sequences, 'board', { player: 1 })
  runner.start(clock, data.sequences, 'board', { player: 2 })
  update(0)
  expect(data.sequences.runs).toEqual([])
  expect(itemCountOf(data.memory, 'ticket')).toBe(2)
})
test('A finished parallel branch stays finished after save, condition release and skip', () => {
  const { runner, data, update, read } = setup({
    ...scene,
    steps: [
      {
        type: 'together',
        steps: [
          { ...give, count: 1 },
          { type: 'waitFor', when: [flag] },
        ],
      },
    ],
  })
  runner.start(clock, data.sequences, 'board')
  update(0)
  const saved = structuredClone(data)
  update(1)
  setFlag(data.memory, 'ready', true)
  update(2)
  runner.skip(testSimulation(), clock, saved.sequences, () => read(saved))
  for (const subject of [data, saved]) {
    expect(itemCountOf(subject.memory, 'ticket')).toBe(1)
    expect(subject.sequences.runs).toEqual([])
  }
})

test('Default skip selects player zero and logs skipped words without a line event', () => {
  const simulation = testSimulation()
  const { runner, data, read, manager } = setup({
    ...scene,
    steps: [{ type: 'say', speaker: 'guide', words: 'hello' }],
  })
  for (const player of [1, 0]) runner.start(clock, data.sequences, 'board', { player })
  takeFeedback(simulation)
  expect(runner.skip(simulation, clock, data.sequences, () => read(data))).toBe(true)
  expect(sequenceHolds(data.sequences, 0)).toBe(false)
  expect(sequenceHolds(data.sequences, 1)).toBe(true)
  expect(data.talks.log).toEqual([['guide', 'hello']])
  expect(takeFeedback(simulation)).toEqual([{ type: 'hud', name: 'sequences.skipped', player: 0 }])
  runner.start(clock, data.sequences, 'board', { player: 0 })
  manager.run(simulation, data.memory, [{ type: 'custom', name: 'sequences.skip' }], { ...clock, subject: data })
  expect(data.sequences.runs.map((run) => run.player)).toEqual([1])
  expect(
    manager.command(
      simulation,
      data.memory,
      { name: 'sequences.start', params: { id: 'board' } },
      { ...clock, player: 0, subject: data },
    ),
  ).toBe(false)
})

test('Consecutive moves spend one speed allowance per tick', () => {
  const { runner, data, update } = setup({ ...scene, steps: [move, { ...move, to: 'pier' }] })
  runner.start(clock, data.sequences, 'board')
  for (const [tick, x] of [1, 2, 3, 2, 1, 0].entries()) {
    update(tick)
    expect(data.position2D.x).toBe(x)
  }
})
test('Consecutive calls run on separate ticks even across instant branches', () => {
  const { runner, data, update } = setup({ ...scene, steps: [call, { type: 'together', steps: [give, give] }, call] })
  const ticks: number[] = []
  runner.registerStep('bell', (event) => {
    ticks.push(event.tick)
    return 'done'
  })
  runner.start(clock, data.sequences, 'board')
  update(0)
  expect(itemCountOf(data.memory, 'ticket')).toBe(2)
  expect(ticks).toEqual([0])
  update(1)
  expect(ticks).toEqual([0, 1])
})
test('An active walker finishes the segment before reversing direction', () => {
  const { runner, data, update } = setup({ ...scene, steps: [{ ...move, to: 'pier' }] })
  requestRoute(map, data.blockers, data.walk, 0, 1)
  data.position2D.x = 1
  runner.start(clock, data.sequences, 'board')
  for (const [tick, x] of [2, 3, 2, 1, 0].entries()) {
    update(tick)
    expect(data.position2D.x).toBe(x)
  }
})
test('Code files and resumed calls report plain errors', () => {
  const invalid = { ...scene, steps: [{ type: 'say' as const, talk: 'dock', card: 'hello' }] }
  const problems = sequenceProblems([invalid], { paths: [paths] })
  expect(problems).toEqual(['No dialogue file is named "dock".'])
  expect(() => setup(invalid)).not.toThrow()
  expect(sequenceProblems([scene], { paths: [paths], items: ['ticket'] })).toEqual([])
  const { data, update } = setup({ ...scene, steps: [call] })
  Object.assign(data.sequences, { runs: [{ file: 'board', at: 0, own: [{ times: 1 }] }] })
  expect(() => update(1)).toThrow('Register the step "bell" first.')
})
test('Late sequences.skip converges and held input stays suppressed until release', () => {
  const { manager, runner, update, read } = setup({ ...scene, steps: [{ type: 'wait', ticks: 100 }] })
  const game: Game<Data> = {
    init() {
      const data = init()
      runner.start(clock, data.sequences, 'board', { player: 1 })
      return data
    },
    holds: (state, player) => sequenceHolds(state.game.sequences, player),
    command: commandRunner(manager, (state) => read(state.game)),
    update(state, _inputs, simulation) {
      if (isDown(simulation, 'use', 1)) state.game.position2D.x++
      update(state.tick, state.game)
      return state
    },
  }
  const options = { ...start, players: 2 }
  const late = createRollbackSession(game, options, { place: 0 })
  const onTime = createRollbackSession(game, options, { place: 1 })
  const idle = { down: [], sticks: {} }
  const use = { down: ['use'], sticks: {} }
  const list = [use, { ...use, commands: [{ name: 'sequences.skip' }] }, use, idle, use, idle]
  try {
    for (let tick = 0; tick < 8; tick++) {
      onTime.receive({ type: 'inputs', place: 0, from: tick + 2, list: [idle], at: tick })
      onTime.advance(() => list[tick] ?? idle)
      late.advance(() => idle)
    }
    expect(late.state.game.sequences.runs).toHaveLength(1)
    late.receive({ type: 'inputs', place: 1, from: 2, list, at: 3 })
    late.advance()
    expect(late.rollbacks).toBe(1)
    expect(late.confirmed).toBe(8)
    expect(late.play().end).toEqual(onTime.play().end)
    expect(late.state.game.sequences.runs).toEqual([])
    expect(late.state.game.position2D.x).toBe(1)
  } finally {
    late.context.destroy()
    onTime.context.destroy()
  }
})
