import { expect, test } from 'bun:test'
import { z } from 'zod'
import {
  type Game,
  type State,
  createRuleManager,
  createRuleMemory,
  createSaves,
  flagOf,
  hashState,
  itemCountOf,
  recordPlay,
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
  sequenceSchema,
  frameworkStepParams,
  type SequenceFile,
} from '../../../src/entries/sequences.ts'
import { createTalker, createTalks, dialogueSchema, spokenTicks } from '../../../src/entries/talk.ts'
import { createWalk, createPathMap, createBlockers, type PathsFile } from '../../../src/entries/paths.ts'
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
  const manager = createRuleManager<Data>()
  registerItemActions(manager, {
    format: 1,
    kind: 'items',
    id: 'pack',
    kinds: [{ id: 'paper', label: 'paper' }],
    items: [{ id: 'ticket', kind: 'paper', name: 'ticket', icon: 'ticket', stack: 2 }],
  })
  const talker = createTalker(manager, [dialogueSchema.parse(dialogue)])
  const runner = createSequencer(manager, [file], {
    talker,
    talks: (event) => event.subject!.talks,
    walker: (who, event) => (who === 'guide' ? { ...event.subject!, map, speed: 1 } : undefined),
  })
  runner.registerActions((event) => event.subject!.sequences)
  const data = init()
  const read = (subject: Data) => ({ subject, memory: subject.memory })
  const update = (tick: number, subject = data) => runner.update({ tick }, subject.sequences, () => read(subject))
  return { runner, manager, talker, data, read, update }
}
function ferry() {
  const { runner, update } = setup()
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
    update(state) {
      if (!state.tick) runner.start(state, state.game.sequences, 'board')
      update(state.tick, state.game)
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
  for (let tick = 0; tick <= 10; tick++) {
    const { game } = recording.push(input)
    progress.push(game.sequences.runs[0]?.at)
    expect(game.position2D.x).toBe(Math.min(tick + 1, 3, 10 - tick))
    expect(itemCountOf(game.memory, 'ticket')).toBe(tick === 10 ? 2 : 0)
    for (const name of ['paid', 'rang', 'sequence.board.done']) expect(flagOf(game.memory, name)).toBe(tick === 10)
  }
  expect(progress).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, undefined])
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
  for (let tick = 0; tick < 11; tick++) {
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
    while (state.tick < 11) step(game, state, input)
    expect(hashState(state)).toBe(play.end.hash)
  }
})
const clock = { tick: 0 }
test('C22 personal and global holds reject overlaps and report running', () => {
  const { runner, data, manager } = setup({ ...scene, steps: [wait] })
  const { sequences, memory } = data
  const event = { ...clock, player: 2, subject: data }
  manager.run(memory, [{ type: 'custom', name: 'sequences.start', params: { id: 'board' } }], event)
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
    expect(sequenceSchema.safeParse({ ...scene, steps: [{ type: 'together', steps }] }).success).toBe(false)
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
  for (let tick = 0; tick < 10; tick++) snapshots.push(structuredClone(recording.push(input).game))
  const end = recording.push(input).game
  for (const subject of snapshots) {
    expect(runner.skip(clock, subject.sequences, () => ({ subject, memory: subject.memory }))).toBe(true)
    expect(subject).toMatchObject({
      memory: end.memory,
      talks: end.talks,
      position2D: end.position2D,
      sequences: end.sequences,
    })
  }
})
test('C25 only a held player can send sequences.skip', () => {
  const { runner, data, manager } = setup({ ...scene, steps: [wait] })
  runner.start(clock, data.sequences, 'board', { player: 1 })
  for (const player of [0, 1]) {
    expect(manager.command(data.memory, { name: 'sequences.skip' }, { ...clock, subject: data, player })).toBe(true)
    expect(sequenceHolds(data.sequences, 1)).toBe(player === 0)
  }
})
test('C26 framework steps reserve camera names, resume and finish', () => {
  const name = 'camera.pan'
  expect(() => setup().runner.registerStep(name, () => 'done')).toThrow('reserved')
  frameworkStepParams[name] = z.strictObject({ times: z.int() })
  try {
    const { runner, data, update, read } = setup({ ...scene, steps: [{ ...call, name }] })
    runner.registerStep(
      name,
      (_, params, own) => {
        own.left = Number(own.left ?? params.times) - 1
        return own.left ? 'running' : 'done'
      },
      undefined,
      { finish: ({ memory }, _, own) => setFlag(memory, 'finished', own.left === 2) },
    )
    runner.start(clock, data.sequences, 'board')
    update(0)
    const copy = JSON.parse(JSON.stringify(data))
    update(1, copy)
    expect(copy.sequences.runs[0].own).toEqual([{ left: 1 }])
    update(2, copy)
    expect(copy.sequences.runs).toEqual([])
    runner.skip(clock, data.sequences, () => read(data))
    expect(flagOf(data.memory, 'finished')).toBe(true)
  } finally {
    delete frameworkStepParams[name]
  }
})
test('C27 cards wait for the player and words emit one line until spokenTicks', () => {
  const { runner, data, update, read, talker } = setup({
    format: 1,
    kind: 'sequence',
    id: 'board',
    steps: [
      { type: 'say', talk: 'dock', card: 'hello' },
      { type: 'say', words: 'bye' },
    ],
  })
  const who = { player: 2, subject: data }
  takeFeedback()
  runner.start(clock, data.sequences, 'board', who)
  update(0)
  expect(data.talks.open[2]?.card).toBe('hello')
  expect(runner.skip(clock, data.sequences, () => read(data), 2)).toBe(false)
  talker.next({ tick: 1 }, data.talks, data.memory, who)
  update(1)
  update(spokenTicks)
  expect(data.talks.log).toEqual([
    ['', 'hi'],
    ['', 'bye'],
  ])
  expect(takeFeedback()).toEqual([{ type: 'line', speaker: '', words: 'bye', ticks: spokenTicks, at: 1 }])
  expect(data.sequences.runs[0]?.at).toBe(1)
  update(spokenTicks + 1)
  expect(data.sequences.runs).toEqual([])
})
test('C28 both file kinds use core conditions and actions', () => {
  for (const type of ['flag', 'unknown']) {
    const condition = { ...flag, type }
    const action = { ...flag, type: type === 'flag' ? 'setFlag' : type }
    const when = [condition]
    const effects = [action]
    const valid = ruleCondition.safeParse(condition).success && ruleAction.safeParse(action).success
    expect(
      sequenceSchema.safeParse({
        ...scene,
        steps: [
          { type: 'waitFor', when },
          // oxlint-disable-next-line no-thenable -- rule actions
          { type: 'run', then: effects },
        ],
      }).success,
    ).toBe(valid)
    expect(
      // oxlint-disable-next-line no-thenable -- rule actions
      dialogueSchema.safeParse({ ...dialogue, cards: [{ id: 'hello', when, lines: [{ words: 'hi', then: effects }] }] })
        .success,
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
  runner.skip(clock, saved.sequences, () => read(saved))
  for (const subject of [data, saved]) {
    expect(itemCountOf(subject.memory, 'ticket')).toBe(1)
    expect(subject.sequences.runs).toEqual([])
  }
})
