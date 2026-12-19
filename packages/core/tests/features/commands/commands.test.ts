import { expect, test, spyOn } from 'bun:test'
import { z } from 'zod'
import {
  type Game,
  type PlayerInput,
  type RuleMemory,
  addItem,
  commandRunner,
  createRuleManager,
  createRuleMemory,
  newState,
  step,
  runCommandsNow,
  withRunCommands,
  recordPlay,
  replayPlay,
  hashState,
  serialize,
  restoreState,
  createRollbackSession,
  release,
  takePopupDetails,
  notice,
  rulesSchema,
  giveItem,
  takeItem,
  itemsSchema,
  itemCountOf,
} from '../../../src/index.ts'

const start = { players: 2, seed: 42 }
const idle: PlayerInput = { down: [], sticks: {} }
const buy = { name: 'buy', params: { amount: 2 } }
const press = { ...idle, commands: [buy] }
const manager = createRuleManager()
manager.registerAction(
  'buy',
  ({ trigger, memory, player }, params) => {
    expect(trigger).toBe('command')
    addItem(memory, String(player), Number(params['amount']))
  },
  { amount: z.int().positive() },
  { player: true },
)
const game: Game<RuleMemory> = {
  init: createRuleMemory,
  command: commandRunner(manager, (state) => ({ memory: state.game })),
  update: (state) => state,
}

test('B1: a recording replays the same purchases and detects a missing command', () => {
  const recording = recordPlay(game, start)
  recording.push([press, idle])
  recording.push([idle, press])
  const play = recording.finish()
  expect(replayPlay(game, play).same).toBe(true)
  play.runs[0]![1][0] = idle
  expect(replayPlay(game, play).same).toBe(false)
})

test('B2: held commands precede new presses and run once with no online cap', () => {
  const state = newState(game, start)
  for (let index = 0; index < 5; index++) runCommandsNow(game, state, 1, [buy])
  expect(state.game.items).toEqual({ '1': 10 })
  const inputs = withRunCommands([idle, press])
  expect(inputs[1]?.commands).toHaveLength(6)
  const after = step(game, state, inputs)
  expect(after.game.items).toEqual({ '1': 12 })
  const hash = hashState(after)
  expect(hashState(step(game, newState(game, start), structuredClone(inputs)))).toBe(hash)
  expect(withRunCommands([])).toEqual([])
})

test('B3: loading and starting over discard commands and any mark on a previous input', () => {
  const state = newState(game, start)
  const saved = structuredClone(serialize(state))
  runCommandsNow(game, state, 0, [buy])
  const marked = withRunCommands([idle])
  runCommandsNow(game, state, 0, [buy])
  const restored = restoreState(saved)
  if (!restored.ok) throw new Error(restored.missing)
  expect(withRunCommands([])).toEqual([])
  expect(step(game, restored.state, marked).game.items).toEqual({ '0': 2 })
  runCommandsNow(game, restored.state, 1, [buy])
  newState(game, start)
  expect(withRunCommands([])).toEqual([])
})

test('B4: only registered player actions with matching values can change memory', () => {
  const memory = createRuleMemory()
  manager.registerAction('items.give', (event) => addItem(event.memory, 'coin'))
  const warning = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    for (const name of ['unknown', 'items.give', 'buy', 'buy'])
      expect(manager.command(memory, { name, params: { amount: 'wrong' } }, { tick: 0, player: 0 })).toBe(false)
    expect(warning).toHaveBeenCalledTimes(3)
    expect(memory).toEqual(createRuleMemory())
  } finally {
    warning.mockRestore()
  }
})

test('commands run in player order before presence changes, never after an outcome', () => {
  const calls: string[] = []
  const ordered: Game<RuleMemory> = { ...game, command: (_, command, player) => calls.push(player + command.name) }
  const state = newState(ordered, { ...start, players: 3, here: [0, 2] })
  step(ordered, state, [{ ...press, away: true }, press, { ...idle, commands: [buy, { name: 'sell' }] }])
  state.outcome = 'win'
  step(ordered, state, [press, press, press])
  runCommandsNow(ordered, state, 1, [buy])
  expect(calls).toEqual(['0buy', '2buy', '2sell'])
})

test('B5: a late purchase corrects both peers without repeating in predictions', () => {
  const late = createRollbackSession(game, start, { place: 0 })
  const buyer = createRollbackSession(game, start, { place: 1 })
  for (let tick = 0; tick < 6; tick++) {
    buyer.receive({ type: 'inputs', place: 0, from: tick + 2, list: [idle], at: tick })
    buyer.advance(() => (tick === 0 ? press : idle))
    late.advance(() => idle)
  }
  late.receive({ type: 'inputs', place: 1, from: 2, list: [press], at: 0 })
  late.advance()
  expect(late.state.game.items).toEqual({ '1': 2 })
  expect(late.context.now[1]?.commands).toBeUndefined()
  late.receive({ type: 'inputs', place: 1, from: 3, list: [idle, idle, idle], at: 3 })
  late.advance()
  expect(late.confirmed).toBe(6)
  expect(late.capture().state.game.items).toEqual({ '1': 2 })
  expect(late.rollbacks).toBe(1)
  expect(buyer.rollbacks).toBe(0)
  expect(late.play().end).toEqual(buyer.play().end)
  expect(replayPlay(game, late.play()).same).toBe(true)
  release(late.context)
  release(buyer.context)
})

test('B7: code and JSON notices combine counts outside the game hash', () => {
  const state = newState(game, start)
  const before = hashState(state)
  const rules = createRuleManager()
  rules.registerTrigger('found')
  const details = { icon: 'coin', fills: { name: 'gold' } }
  const file = rulesSchema.parse({
    format: 1,
    kind: 'rules',
    id: 'find',
    rules: [
      {
        id: 'coin',
        trigger: 'found',
        repeat: 'always',
        when: [],
        // oxlint-disable-next-line no-thenable -- a rule's action list
        then: [{ type: 'notice', words: 'got', ...details }],
      },
    ],
  })
  rules.addRules(file)
  rules.fire(state.game, 'found', { tick: 0, player: 1 })
  notice('got', { player: 1, ...details })
  expect(takePopupDetails()).toEqual([{ word: 'got', player: 1, ...details, count: 2 }])
  expect(hashState(state)).toBe(before)
})

test('B10: a stack accepts only the remaining space and taking too many changes nothing', () => {
  const file = itemsSchema.parse({
    format: 1,
    id: 'pack',
    kind: 'items',
    kinds: [{ id: 'food', label: 'food' }],
    items: [{ id: 'apple', name: 'apple', icon: 'apple', kind: 'food', stack: 9 }],
  })
  const memory = createRuleMemory()
  addItem(memory, 'apple', 8)
  expect(giveItem(file, memory, 'apple', 3)).toBe(1)
  expect(itemCountOf(memory, 'apple')).toBe(9)
  expect(takeItem(file, memory, 'apple', 8)).toBe(true)
  expect(takeItem(file, memory, 'apple', 2)).toBe(false)
  expect(itemCountOf(memory, 'apple')).toBe(1)
})

test('an empty held batch leaves the commands field absent', () => {
  const state = newState(game, start)
  runCommandsNow(game, state, 0, [])
  expect(withRunCommands([idle])[0]).not.toHaveProperty('commands')
})

test('a queued notice keeps the fills it was given', () => {
  const fills = { name: 'apple' }
  notice('got', { fills })
  fills.name = 'pear'
  expect(takePopupDetails()).toEqual([{ word: 'got', count: 1, fills: { name: 'apple' } }])
})
