import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { test, expect } from 'bun:test'
import {
  type Game,
  type PlayerInput,
  type State,
  commandRunner,
  createRuleManager,
  createRuleMemory,
  createRollbackSession,
  recordPlay,
  replayPlay,
  createSaves,
  hashState,
  step,
  setFlag,
  flagOf,
  takeFeedback,
  newState,
  isDown,
} from '@automataframework/core'
import { type DialogueFile, type Talks, createTalker, createTalks, talkHolds } from '../../../src/entries/talk.ts'

const flag = { type: 'flag', name: 'paid', value: true } as const
const line = { words: 'hello' }
const card = { id: 'hello', about: 'boat', lines: [line] }
const file: DialogueFile = { format: 1, kind: 'dialogue', id: 'dock', cards: [card] }
const clock = { tick: 9 }
test('Code cards rank by specificity, priority, file and card order, and auto cards stay seen after loading', () => {
  const simulation = testSimulation()
  const specific = { ...card, when: [flag] }
  const best = { ...specific, id: 'best', priority: 2 }
  const talker = createTalker(createRuleManager(), [
    {
      ...file,
      cards: [
        { ...card, priority: 50 },
        { ...specific, id: 'other' },
        best,
        { ...best, id: 'tie' },
        { id: 'fog', opens: 'auto', when: [flag], lines: [line] },
      ],
    },
    { ...file, id: 'later', cards: [best] },
  ])
  const memory = createRuleMemory()
  const talks = createTalks()
  talker.update(simulation, clock, talks, memory)
  expect(talkHolds(talks, 0)).toBe(false)
  setFlag(memory, 'paid', true)
  talker.update(simulation, clock, talks, memory)
  expect(talks.open[0]?.card).toBe('fog')
  expect(flagOf(memory, 'talk.dock.fog.seen')).toBe(true)
  talker.next(simulation, clock, talks, memory)
  const restored = JSON.parse(JSON.stringify(memory))
  talker.update(simulation, clock, talks, restored)
  expect(talker.start(simulation, clock, talks, restored, 'boat')).toBe(true)
  expect(talks.open[0]).toMatchObject({ file: 'dock', card: 'best' })
})
const effect = (name: string) => ({ type: 'setFlag' as const, name, value: true })
const dialogue: DialogueFile = {
  ...file,
  cards: [
    {
      ...card,
      lines: [
        {
          ...line,
          speaker: 'guide',
          // oxlint-disable-next-line no-thenable -- rule actions
          then: [effect('met')],
          choices: [
            { words: 'no' },
            {
              words: 'yes',
              when: [flag],
              goto: 'end',
              // oxlint-disable-next-line no-thenable -- rule actions
              then: [effect('accepted')],
            },
          ],
        },
      ],
    },
    { id: 'end', lines: [{ words: 'bye' }] },
  ],
}
const manager = createRuleManager<Talks>()
const talker = createTalker(manager, [dialogue])
talker.registerActions((event) => event.subject!)
manager.registerTrigger('use')
manager.addRule({
  id: 'meet',
  trigger: 'use',
  when: [],
  // oxlint-disable-next-line no-thenable -- rule actions
  then: [{ type: 'custom', name: 'talk.start', params: { about: 'boat' } }],
})
test('Only the sender can advance their talk and choices recheck current facts', () => {
  const simulation = testSimulation()
  const talks = createTalks(),
    memory = createRuleMemory()
  const who = { player: 1, subject: talks, tick: 1 }
  expect(manager.command(simulation, memory, { name: 'talk.start', params: { about: 'boat' } }, who)).toBe(false)
  expect(manager.command(simulation, memory, { name: 'talk.open', params: { file: 'dock', card: 'hello' } }, who)).toBe(
    false,
  )
  expect(manager.command(simulation, memory, { name: 'talk.say', params: { words: 'hello' } }, who)).toBe(false)
  expect(talks).toEqual(createTalks())
  for (const player of [0, 1]) talker.start(simulation, clock, talks, memory, 'boat', { player })
  expect(flagOf(memory, 'met')).toBe(true)
  expect(talks.open[1]?.choices?.[1]?.open).toBe(false)
  expect(talker.choose(simulation, clock, talks, memory, 1, who)).toBe(false)
  expect(talker.next(simulation, clock, talks, memory, who)).toBe(false)
  setFlag(memory, 'paid', true)
  talker.update(simulation, clock, talks, memory, who)
  expect(talks.open[1]?.choices?.[1]?.open).toBe(true)
  expect(manager.command(simulation, memory, { name: 'talk.choose', params: { index: 1 } }, who)).toBe(true)
  expect(talks.open[1]?.words).toBe('bye')
  expect(flagOf(memory, 'accepted')).toBe(true)
  expect(talks.log.slice(-3)).toEqual([
    ['guide', 'hello'],
    ['', 'yes', true],
    ['', 'bye'],
  ])
  expect(manager.command(simulation, memory, { name: 'talk.next' }, who)).toBe(true)
  expect(manager.test(memory, [{ type: 'custom', name: 'talk.open' }], who)).toBe(false)
  expect(talks.open[0]?.words).toBe('hello')
  expect(memory.fired).toEqual({})
})
const init = () => ({ talks: createTalks(), memory: createRuleMemory(), moves: 0 })
const game: Game<ReturnType<typeof init>> = {
  init,
  holds: (state, player) => talkHolds(state.game.talks, player),
  command: commandRunner(manager, ({ game: data }) => ({ memory: data.memory, subject: data.talks })),
  update(state, _inputs, simulation) {
    const { memory, talks } = state.game
    if (!state.tick) {
      setFlag(memory, 'paid', true)
      manager.fire(simulation, memory, 'use', { tick: 0, player: 1, subject: talks })
    }
    if (isDown(simulation, 'use', 1)) state.game.moves++
    return state
  },
}
const start = { players: 2, seed: 2 }
const idle: PlayerInput = { down: [], sticks: {} }
const use: PlayerInput = { down: ['use'], sticks: { move: [1, 0] } }
const choose = { ...use, commands: [{ name: 'talk.choose', params: { index: 1 } }] }
const next = { ...use, commands: [{ name: 'talk.next' }] }
test('A choice and its closing command survive save, load and replay with raw controls', () => {
  const recording = recordPlay(game, start)
  const opened = recording.push([idle, use])
  expect(opened.game.moves).toBe(1)
  const middle = recording.push([idle, choose])
  const storage = new Map<string, string>()
  const saves = createSaves(
    {
      get: (key) => storage.get(key) ?? null,
      set: (key, value) => storage.set(key, value),
      remove: (key) => storage.delete(key),
    },
    'boat',
    () => 1,
  )
  expect(saves.write('1', middle).ok).toBe(true)
  recording.push([idle, next])
  expect(recording.push([idle, use]).game.moves).toBe(1)
  const play = recording.finish()
  expect(play.runs[1]?.[1][1]).toEqual(choose)
  expect(replayPlay(game, play).same).toBe(true)
  const loaded = saves.read('1')
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems))
  const restored = loaded.value as State<ReturnType<typeof init>>
  expect(restored.game.talks.open[1]).toMatchObject({ card: 'end', line: 0 })
  expect(restored.game.talks.log).toEqual([
    ['guide', 'hello'],
    ['', 'yes', true],
    ['', 'bye'],
  ])
  step(game, restored, [idle, next])
  expect(hashState(step(game, restored, [idle, use]))).toBe(play.end.hash)
})
test('Late talk commands converge to the on-time confirmed hash', () => {
  const late = createRollbackSession(game, start, { place: 0 }),
    onTime = createRollbackSession(game, start, { place: 1 })
  const list = [choose, next, use, idle]
  try {
    for (let tick = 0; tick < 6; tick++) {
      onTime.receive({ type: 'inputs', place: 0, from: tick + 2, list: [idle], at: tick })
      onTime.advance(() => list[tick] ?? idle)
      late.advance(() => idle)
    }
    late.receive({ type: 'inputs', place: 1, from: 2, list, at: 3 })
    late.advance()
    expect(late.rollbacks).toBe(1)
    expect(late.confirmed).toBe(6)
    expect(late.play().end).toEqual(onTime.play().end)
    expect(late.state.game.talks.open).toEqual({})
    expect(late.state.game.moves).toBe(0)
  } finally {
    late.context.destroy()
    onTime.context.destroy()
  }
})
test('Spoken feedback is transient and the shared log retains the last 300 lines', () => {
  const queueSimulation = testSimulation()

  takeFeedback(queueSimulation)
  const current = newState(game, start)
  const { talks } = current.game
  talker.say(queueSimulation, current, talks, line)
  const hash = hashState(current)
  expect(takeFeedback(queueSimulation)).toEqual([{ type: 'line', speaker: '', words: 'hello', ticks: 180, at: 0 }])
  expect(hashState(current)).toBe(hash)
  expect(talkHolds(talks, 0)).toBe(false)
  for (let number = 1; number <= 300; number++) talker.say(queueSimulation, current, talks, { words: String(number) })
  expect(talks.log.length).toBe(300)
  expect(talks.log[0]).toEqual(['', '1'])
  expect(talks.log.at(-1)).toEqual(['', '300'])
  takeFeedback(queueSimulation)
})

test('A choice can continue through another line and a card link, with talk as the action trigger', () => {
  const simulation = testSimulation()
  const rules = createRuleManager<Talks>()
  const triggers: string[] = []
  rules.registerAction('mark', (event) => {
    triggers.push(event.trigger)
  })
  const reader = createTalker(rules, [
    {
      ...file,
      cards: [
        {
          id: 'first',
          goto: 'last',
          lines: [
            {
              words: 'ask',
              choices: [{ words: 'stay' }, { words: 'leave', goto: 'last' }],
            },
            {
              words: 'again',
              // oxlint-disable-next-line no-thenable -- rule actions
              then: [{ type: 'custom', name: 'mark' }],
            },
          ],
        },
        { id: 'last', lines: [line] },
      ],
    },
  ])
  const talks = createTalks()
  const memory = createRuleMemory()
  reader.registerActions((event) => event.subject!)
  rules.run(simulation, memory, [{ type: 'custom', name: 'talk.open', params: { file: 'dock', card: 'first' } }], {
    tick: 1,
    subject: talks,
  })
  expect(reader.choose(simulation, clock, talks, memory, 0)).toBe(true)
  expect(talks.open[0]?.line).toBe(1)
  expect(triggers).toEqual(['talk'])
  expect(reader.next(simulation, clock, talks, memory)).toBe(true)
  expect(talks.open[0]?.card).toBe('last')
  expect(reader.next(simulation, clock, talks, memory)).toBe(true)
  expect(talkHolds(talks, 0)).toBe(false)
})
