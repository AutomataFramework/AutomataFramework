import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { z } from 'zod'
import {
  type Game,
  type WrittenRule,
  type RuleMemory,
  type RulesFile,
  type State,
  addItem,
  addQuality,
  clearFiredRules,
  contentValue,
  coreKinds,
  createSimulationHost,
  createRuleManager,
  createRuleMemory,
  createSaves,
  firedRules,
  takeFeedback,
  flagOf,
  hashState,
  itemCountOf,
  loadGame,
  newState,
  qualityOf,
  recordPlay,
  removeItem,
  replayPlay,
  setFlag,
  setQuality,
  step,
} from '../../../src/index.ts'

const gate: WrittenRule = {
  id: 'open-gate',
  trigger: 'use',
  when: [{ type: 'item', name: 'key', atLeast: 1, atMost: 1 }],
  // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
  then: [
    { type: 'setFlag', name: 'open', value: true },
    { type: 'addQuality', name: 'opens', by: 1 },
  ],
}

function gameWith(source: WrittenRule[] | RulesFile): Game<{ memory: RuleMemory }> {
  const manager = createRuleManager()
  manager.registerTrigger('use')
  manager.addRules(source)
  return {
    init: () => ({ memory: createRuleMemory() }),
    update(state, _inputs, simulation) {
      if (state.tick === 1) addItem(state.game.memory, 'key')
      manager.fire(simulation, state.game.memory, 'use', { tick: state.tick })
      return state
    },
  }
}

const start = { players: 1, seed: 7 }
const inputs = [{ down: [], sticks: {} }]

test('a key opens a gate exactly once across save, load and replay with the same hash for code and JSON', async () => {
  const game = gameWith([gate])
  const recording = recordPlay(game, start)
  expect(flagOf(recording.push(inputs).game.memory, 'open')).toBe(false)
  const opened = recording.push(inputs)
  expect(flagOf(opened.game.memory, 'open')).toBe(true)
  const data = new Map<string, string>()
  const saves = createSaves(
    {
      get: (key) => data.get(key) ?? null,
      set: (key, value) => void data.set(key, value),
      remove: (key) => void data.delete(key),
    },
    'gates',
    () => 100,
  )
  expect(saves.write('auto', opened).ok).toBe(true)
  const continued = recording.push(inputs)
  expect(qualityOf(continued.game.memory, 'opens')).toBe(1)
  const play = recording.finish()
  const saved = saves.read('auto')
  if (!saved.ok) throw new Error('The save did not read.')
  const loaded = step(game, saved.value as State<{ memory: RuleMemory }>, inputs)
  expect(loaded.game.memory.fired).toEqual({ 'open-gate': 1 })
  expect(qualityOf(loaded.game.memory, 'opens')).toBe(1)
  expect(hashState(loaded)).toBe(play.end.hash)
  expect(replayPlay(game, play).same).toBe(true)

  const entry = { id: 'gates', kind: 'rules', path: 'content/gates.json' }
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    content: [entry],
    assets: [],
  }
  const file = { format: 1, id: 'gates', kind: 'rules', rules: [gate] }
  const content = await loadGame(async (path) => JSON.stringify(path === 'automata.json' ? manifest : file))
  if (!content.ok) throw new Error(JSON.stringify(content.problems))
  const replay = replayPlay(gameWith(content.value.files['gates'] as RulesFile), play)
  expect(replay.same).toBe(true)
  expect(hashState(replay.state)).toBe(play.end.hash)
})

test('facts ignore inherited names and survive JSON, including special own keys', () => {
  const memory = createRuleMemory()
  expect(qualityOf(memory, 'constructor')).toBe(0)
  expect(itemCountOf(memory, 'toString')).toBe(0)
  expect(flagOf(memory, 'valueOf')).toBe(false)
  setQuality(memory, '__proto__', 3)
  addQuality(memory, '__proto__', -5)
  setFlag(memory, 'constructor', true)
  addItem(memory, '__proto__', 2)
  const restored = JSON.parse(JSON.stringify(memory)) as RuleMemory
  expect(qualityOf(restored, '__proto__')).toBe(-2)
  expect(flagOf(restored, 'constructor')).toBe(true)
  removeItem(restored, '__proto__')
  expect(itemCountOf(restored, '__proto__')).toBe(1)
  removeItem(restored, '__proto__', 5)
  expect(itemCountOf(restored, '__proto__')).toBe(0)
  for (const count of [-1, 0.5, Infinity, NaN]) {
    expect(() => removeItem(memory, '__proto__', count)).toThrow(RangeError)
    expect(() => addItem(memory, '__proto__', count)).toThrow(RangeError)
  }
  expect(itemCountOf(memory, '__proto__')).toBe(2)
})

test('register a trigger first, duplicate registrations preserve rules, bad batches add nothing', () => {
  const simulation = testSimulation()
  const manager = createRuleManager()
  const memory = createRuleMemory()
  expect(() => manager.addRule(gate)).toThrow('trigger "use"')
  expect(() => manager.fire(simulation, memory, 'use', { tick: 0 })).toThrow('trigger "use"')
  manager.registerTrigger('use')
  expect(() => manager.addRules([gate, gate])).toThrow('open-gate')
  addItem(memory, 'key')
  expect(manager.fire(simulation, memory, 'use', { tick: 0 })).toEqual([])
  manager.addRule(gate)
  manager.registerTrigger('use')
  expect(() => manager.addRule(gate)).toThrow('open-gate')
  expect(manager.fire(simulation, memory, 'use', { tick: 0 })).toEqual(['open-gate'])
  expect(manager.fire(simulation, memory, 'use', { tick: 1 })).toEqual([])
})

test('most conditions win, then higher priority, then first registered, with all matches chosen before actions', () => {
  const simulation = testSimulation()
  const manager = createRuleManager()
  manager.registerTrigger('use')
  const closed: WrittenRule = { ...gate, when: [{ type: 'flag', name: 'open', value: false }] }
  const specific: WrittenRule = { ...closed, when: [...gate.when, ...closed.when] }
  manager.addRules([
    { ...closed, id: 'short', priority: 100 },
    { ...specific, id: 'low' },
    { ...specific, id: 'first', priority: 1 },
  ])
  manager.addRule({ ...specific, id: 'second', priority: 1 })
  const memory = createRuleMemory()
  addItem(memory, 'key')
  expect(manager.fire(simulation, memory, 'use', { tick: 0 })).toEqual(['first'])
  const fresh = createRuleMemory()
  addItem(fresh, 'key')
  expect(manager.fire(simulation, fresh, 'use', { tick: 0, mode: 'all' })).toEqual(['first', 'second', 'low', 'short'])
  expect(qualityOf(fresh, 'opens')).toBe(4)
})

test('once, always and cooldown all start at zero and only cooldown waits exactly three ticks', () => {
  const manager = createRuleManager()
  manager.registerTrigger('use')
  manager.addRules([
    { ...gate, id: '__proto__', repeat: 'once' },
    { ...gate, id: 'every', repeat: 'always' },
    { ...gate, id: 'wait', repeat: 'cooldown', cooldownTicks: 3 },
  ])
  const memory = createRuleMemory()
  addItem(memory, 'key')
  const fire = (tick: number) => manager.fire(testSimulation(), memory, 'use', { tick, mode: 'all' })
  expect(fire(0)).toEqual(['__proto__', 'every', 'wait'])
  expect(fire(0)).toEqual(['every'])
  expect(fire(2)).toEqual(['every'])
  expect(fire(3)).toEqual(['every', 'wait'])
  expect(fire(5)).toEqual(['every'])
  expect(fire(6)).toEqual(['every', 'wait'])
})

test('nested actions see the saved tick before they run and cannot repeat a pending once rule', () => {
  const simulation = testSimulation()
  const manager = createRuleManager<string>()
  manager.registerTrigger('use')
  manager.registerCondition(
    'near',
    ({ subject, params }, settings) => subject === 'gate' && params?.['distance'] === settings['limit'],
  )
  manager.registerAction('again', (event, params) => {
    expect(params).toEqual({ try: 2 })
    expect(event.memory.fired).toEqual({ first: 0 })
    expect(manager.fire(simulation, event.memory, event.trigger, event)).toEqual(['open-gate'])
  })
  manager.addRule({
    ...gate,
    id: 'first',
    priority: 1,
    when: [{ type: 'custom', name: 'near', params: { limit: 5 } }],
    // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
    then: [{ type: 'custom', name: 'again', params: { try: 2 } }],
  })
  manager.addRule(gate)
  const memory = createRuleMemory()
  addItem(memory, 'key')
  expect(
    manager.fire(simulation, memory, 'use', { tick: 0, subject: 'gate', params: { distance: 5 }, mode: 'all' }),
  ).toEqual(['first'])
  expect(qualityOf(memory, 'opens')).toBe(1)
})

test('actions run by ascending order with ties in array order and default order zero', () => {
  const manager = createRuleManager()
  manager.registerTrigger('use')
  const memory = createRuleMemory()
  manager.addRule({
    ...gate,
    when: [],
    // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
    then: [
      { type: 'addQuality', name: 'score', by: 2, order: 1 },
      { type: 'setQuality', name: 'score', value: 5 },
      { type: 'addQuality', name: 'score', by: 3, order: 0 },
      { type: 'setQuality', name: 'score', value: 100, order: -1 },
      { type: 'removeItem', name: 'key', order: 1 },
      { type: 'addItem', name: 'key', count: 2 },
    ],
  })
  manager.fire(testSimulation(), memory, 'use', { tick: 0 })
  expect(qualityOf(memory, 'score')).toBe(10)
  expect(itemCountOf(memory, 'key')).toBe(1)
})

test('numeric comparisons keep booleans distinct', () => {
  const manager = createRuleManager()
  manager.registerTrigger('use')
  for (const operator of ['==', '!=', '>', '>=', '<', '<='] as const)
    manager.addRule({ ...gate, id: operator, when: [{ type: 'quality', name: 'score', is: operator, value: 1 }] })
  const matching = (value: number | boolean) => {
    const memory = createRuleMemory()
    setQuality(memory, 'score', value)
    return manager.fire(testSimulation(), memory, 'use', { tick: 0, mode: 'all' })
  }
  expect(matching(1)).toEqual(['==', '>=', '<='])
  expect(matching(2)).toEqual(['!=', '>', '>='])
  expect(matching(0)).toEqual(['!=', '<', '<='])
  expect(matching(true)).toEqual(['!='])
})

test('only the latest 20 firings stay in each context, newest first, outside the hash', () => {
  const manager = createRuleManager()
  manager.registerTrigger('use')
  manager.addRule({ ...gate, when: [], repeat: 'always' })
  const first = createSimulationHost()
  const second = createSimulationHost()
  const state = newState(gameWith([gate]), start, first)
  const memory = state.game.memory
  for (let tick = 0; tick < 23; tick++) manager.fire(testSimulation(first), memory, 'use', { tick })
  expect(firedRules(first)).toEqual(
    Array.from({ length: 20 }, (_, index) => ({ tick: 22 - index, ruleId: 'open-gate', trigger: 'use' })),
  )
  expect(firedRules(second)).toEqual([])
  manager.fire(testSimulation(second), memory, 'use', { tick: 99 })
  const before = hashState(state)
  clearFiredRules(first)
  expect(firedRules(first)).toEqual([])
  expect(firedRules(second)).toHaveLength(1)
  expect(hashState(state)).toBe(before)
})

test('A4: a rumble rule fires once from code and JSON with the same hash', () => {
  using recordingHost = createSimulationHost()

  const rule: WrittenRule = {
    ...gate,
    when: [],
    // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
    then: [{ type: 'rumble', strength: 0.7, milliseconds: 400 }],
  }
  const file = contentValue(
    coreKinds.rules,
    JSON.parse(JSON.stringify({ format: 1, kind: 'rules', id: 'hits', rules: [rule] })),
  )
  const recording = recordPlay(gameWith([rule]), start, undefined, recordingHost)
  recording.push(inputs)
  recording.push(inputs)
  const play = recording.finish()
  const expected = [{ type: 'rumble' as const, strength: 0.7, milliseconds: 400 }]
  expect(takeFeedback(testSimulation(recordingHost))).toEqual(expected)
  expect(replayPlay(gameWith(file), play, recordingHost).same).toBe(true)
  expect(takeFeedback(testSimulation(recordingHost))).toEqual(expected)
  for (const milliseconds of [0, 1001])
    expect(() =>
      gameWith([
        {
          ...rule,
          // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
          then: [{ type: 'rumble', strength: 1, milliseconds }],
        },
      ]),
    ).toThrow()
})

test('A5: registered params reject the whole batch before firing and test only reads conditions', () => {
  const manager = createRuleManager<string>()
  const memory = createRuleMemory()
  manager.registerTrigger('use')
  manager.registerCondition('near', ({ subject, tick }) => subject === 'lamp' && tick === 5)
  const calls: unknown[] = []
  manager.registerAction('life.hurt', (_, params) => calls.push(params), z.strictObject({ amount: z.int().positive() }))
  const hurt = (amount: number): WrittenRule => ({
    ...gate,
    id: 'hurt',
    when: [{ type: 'custom', name: 'near' }],
    // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
    then: [{ type: 'custom', name: 'life.hurt', params: { amount } }],
  })
  expect(() => manager.addRules([gate, hurt(0)])).toThrow()
  manager.addRules([gate, hurt(1)])
  const options = { tick: 5, subject: 'lamp' }
  expect(manager.test(memory, hurt(1).when, options)).toBe(true)
  expect(manager.test(memory, gate.when, options)).toBe(false)
  expect(memory).toEqual(createRuleMemory())
  expect(calls).toEqual([])
  expect(manager.fire(testSimulation(), memory, 'use', options)).toEqual(['hurt'])
  expect(calls).toEqual([{ amount: 1 }])
})

test('a game can register a parameter shape and unregistered actions still fail when fired', () => {
  const manager = createRuleManager()
  manager.registerTrigger('use')
  const rule: WrittenRule = {
    ...gate,
    when: [],
    // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
    then: [{ type: 'custom', name: 'garden.grow', params: { count: 0 } }],
  }
  manager.registerAction('garden.grow', () => {}, { count: z.int().positive() })
  expect(() => manager.addRule(rule)).toThrow(z.ZodError)
  manager.addRule({
    ...rule,
    // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
    then: [{ type: 'custom', name: 'garden.shrink' }],
  })
  expect(() => manager.fire(testSimulation(), createRuleMemory(), 'use', { tick: 1 })).toThrow(
    'Register the action "garden.shrink" first.',
  )
})
