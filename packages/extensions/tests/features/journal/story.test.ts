import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type RuleMemory,
  type State,
  commandRunner,
  createSimulationHost,
  createRollbackSession,
  createRuleMemory,
  createRuleManager,
  createSaves,
  flagOf,
  hashState,
  loadGame,
  qualityOf,
  recordPlay,
  replaceContent,
  replayPlay,
  step,
  takeFeedback,
  takePopupDetails,
  takeReloaded,
} from '@automataframework/core'
import {
  type FoundFile,
  journal,
  findThing,
  foundCount,
  foundThings,
  registerJournalActions,
} from '../../../src/entries/journal.ts'
import { type TipsFile, tips, showTip, seenTips, registerTipActions, tipProblems } from '../../../src/entries/tips.ts'
import {
  type DifficultyFile,
  difficulty,
  difficultyOf,
  setDifficulty,
  registerDifficultyActions,
} from '../../../src/entries/difficulty.ts'
const found: FoundFile = {
  format: 1,
  kind: 'found',
  id: 'beach',
  groups: [{ id: 'shells', label: 'shells' }],
  things: ['red', 'blue', 'green'].map((id) => ({ id, name: id, group: 'shells', icon: 'shell' })),
}
test('a journal glyph loads without an image asset', async () => {
  const file = { ...found, things: [{ id: 'gem', name: 'gem', group: 'shells', icon: '◇' }] }
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Beach',
    size: [1, 1],
    languages: ['en'],
    start: 'play',
    assets: [],
    extensions: [journal.name],
    content: [{ id: file.id, kind: file.kind, path: 'content/beach.json' }],
  }
  const loaded = await loadGame(async (path) => JSON.stringify(path === 'automata.json' ? manifest : file), undefined, {
    extensions: [journal],
  })
  expect(loaded).toMatchObject({ ok: true, value: { files: { beach: file } } })
})

const hints: TipsFile = {
  format: 1,
  kind: 'tips',
  id: 'help',
  tips: [
    { id: 'rest', words: 'sit' },
    { id: 'talk', words: 'tipTalk', action: 'use' },
  ],
}
const levels: DifficultyFile = {
  format: 1,
  kind: 'difficulty',
  id: 'pace',
  default: 'steady',
  levels: ['gentle', 'steady', 'hard'].map((id) => ({ id, name: id })),
}
const about = { tick: 5, player: 0 }
test('C30 C37 code-only finds issue one notice and stay in file order', () => {
  const simulation = testSimulation()
  const memory = createRuleMemory()
  expect(findThing(simulation, found, memory, 'blue', 0)).toBe(true)
  expect(flagOf(memory, 'found.beach.blue')).toBe(true)
  expect(findThing(simulation, found, memory, 'blue', 1)).toBe(false)
  expect(takePopupDetails(simulation)).toEqual([
    { word: 'foundNotice', icon: 'shell', fills: { name: 'blue' }, count: 1, player: 0 },
  ])
  expect(foundCount(found, memory)).toEqual({ found: 1, total: 3 })
  const manager = createRuleManager()
  registerJournalActions(manager, [found])
  manager.run(
    simulation,
    memory,
    [{ type: 'custom', name: 'journal.find', params: { found: 'beach', id: 'red' } }],
    about,
  )
  expect(foundThings(found, memory)).toEqual(found.things.slice(0, 2))
  expect(takePopupDetails(simulation)).toHaveLength(1)
})
const idle = { down: [], sticks: {} }
const hard = { ...idle, commands: [{ name: 'difficulty.set', params: { level: 'hard' } }] }
const start = { players: 1, seed: 7 }
const manager = createRuleManager()
registerDifficultyActions(manager, levels)
type Data = { memory: RuleMemory; history: string[] }
const game: Game<Data> = {
  init: () => ({ memory: createRuleMemory(), history: [] }),
  command: commandRunner(manager, (state) => ({ memory: state.game.memory })),
  update(state) {
    state.game.history.push(difficultyOf(levels, state.game.memory))
    return state
  },
}
function restore(state: State<Data>) {
  const store = new Map<string, string>()
  const saves = createSaves(
    {
      get: (key) => store.get(key) ?? null,
      set: (key, value) => store.set(key, value),
      remove: (key) => store.delete(key),
    },
    'beach',
    () => 0,
  )
  expect(saves.write('1', state).ok).toBe(true)
  const result = saves.read('1')
  if (!result.ok) throw new Error(JSON.stringify(result.problems))
  return result.value as State<Data>
}
test('C31 C37 one tip per save across rules and players', () => {
  const queueSimulation = testSimulation()

  const state = recordPlay(game, start).push([idle])
  const { memory } = state.game
  expect(showTip(queueSimulation, hints, memory, 'talk', about)).toBe(true)
  expect(flagOf(memory, 'tip.help.talk')).toBe(true)
  expect(showTip(queueSimulation, hints, memory, 'talk', about)).toBe(false)
  expect(takeFeedback(queueSimulation)).toEqual([
    { type: 'tip', id: 'talk', words: 'tipTalk', action: 'use', at: 5, player: 0 },
  ])
  const saved = restore(state).game.memory
  expect(showTip(queueSimulation, hints, saved, 'talk', { tick: 6, player: 1 })).toBe(false)
  expect(takeFeedback(queueSimulation)).toEqual([])
  const rules = createRuleManager()
  registerTipActions(rules, [hints])
  rules.run(
    queueSimulation,
    saved,
    [{ type: 'custom', name: 'tips.show', params: { tips: 'help', id: 'rest' } }],
    about,
  )
  expect(seenTips(hints, saved)).toEqual(hints.tips)
  expect(takeFeedback(queueSimulation)).toEqual([{ type: 'tip', id: 'rest', words: 'sit', at: 5, player: 0 }])
})
test('Tip registration throws the first problem before registering', () => {
  const checks = { actions: [], messages: new Map([['tipTalk', 'Talk']]) }
  const problems = tipProblems([hints], checks)
  expect(problems).toHaveLength(2)
  expect(() => registerTipActions(createRuleManager(), [hints], checks)).toThrow(new Error(problems[0]))
})
test('C32 C37 old saves start at the default with signed offsets', () => {
  const state = recordPlay(game, start).push([idle])
  expect(difficultyOf(levels, state.game.memory)).toBe('steady')
  const { memory } = restore(state).game
  expect(difficultyOf(levels, memory)).toBe('steady')
  for (const [level, value] of [
    ['hard', 1],
    ['gentle', -1],
    ['steady', 0],
  ] as const) {
    expect(setDifficulty(levels, memory, level)).toBe(true)
    expect(qualityOf(memory, 'difficulty')).toBe(value)
    expect(setDifficulty(levels, memory, 'unknown')).toBe(false)
    expect(difficultyOf(levels, memory)).toBe(level)
  }
})
test('C33 replay and mid-play load keep the difficulty change on the same tick', () => {
  const record = recordPlay(game, start)
  record.push([idle])
  const middle = record.push([hard])
  const own = createSimulationHost()
  try {
    const saved = restore(middle)
    const end = record.push([idle])
    expect(end.game.history).toEqual(['steady', 'hard', 'hard'])
    const play = record.finish()
    expect(replayPlay(game, play).same).toBe(true)
    step(game, saved, [idle])
    expect(hashState(saved)).toBe(play.end.hash)
  } finally {
    own.destroy()
  }
})
test('C33 late difficulty.set converges to the on-time confirmed hash', () => {
  const options = { ...start, players: 2 }
  const late = createRollbackSession(game, options, { place: 0 })
  const onTime = createRollbackSession(game, options, { place: 1 })
  const list = [idle, hard, idle, idle, idle, idle]
  try {
    for (let tick = 0; tick < 8; tick++) {
      onTime.receive({ type: 'inputs', place: 0, from: tick + 2, list: [idle], at: tick })
      onTime.advance(() => list[tick] ?? idle)
      late.advance(() => idle)
    }
    expect(difficultyOf(levels, late.state.game.memory)).toBe('steady')
    late.receive({ type: 'inputs', place: 1, from: 2, list, at: 3 })
    late.advance()
    expect(late.rollbacks).toBe(1)
    expect(late.confirmed).toBe(8)
    expect(late.play().end).toEqual(onTime.play().end)
    expect(difficultyOf(levels, late.state.game.memory)).toBe('hard')
  } finally {
    late.context.destroy()
    onTime.context.destroy()
  }
})
for (const [extension, file, change] of [
  [journal, found, { counts: true }],
  [tips, hints, { tips: [hints.tips[0]] }],
  [difficulty, levels, { default: 'hard' }],
] as const) {
  test('C35 live edits for ' + file.kind, async () => {
    const own = createSimulationHost()
    const manifest = {
      format: 1,
      id: 'game',
      name: 'Beach',
      size: [1, 1],
      languages: ['en'],
      start: 'play',
      assets: [{ id: 'shell', kind: 'image', path: 'shell.png' }],
      extensions: [extension.name],
      content: [{ id: file.id, kind: file.kind, path: 'one.json' }],
    }
    const loaded = await loadGame(async (path) => JSON.stringify(path === 'automata.json' ? manifest : file), own, {
      extensions: [extension],
    })
    if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems))
    const next = { ...file, ...change }
    expect(replaceContent(file.id, JSON.stringify(next), own).ok).toBe(true)
    expect(loaded.value.files[file.id]).toEqual(next)
    expect(takeReloaded(own)).toEqual([file.id])
    own.destroy()
  })
}

test('Tip registration rejects ambiguous IDs without a controls file', () => {
  expect(() => registerTipActions(createRuleManager(), [{ ...hints, tips: [...hints.tips, ...hints.tips] }])).toThrow(
    new Error('The id "rest" is in this list twice.'),
  )
})
