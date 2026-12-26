import { test, expect } from 'bun:test'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import {
  hostOf,
  position2D,
  subjectName,
  createEngine,
  createSimulation,
  shared,
  Events,
  ruleTraces,
  listenToRules,
  createRuleMemory,
  createRuleManager,
  setFlag,
  qualityOf,
  setQuality,
  worldStateSchema,
  contentHash,
  worldStateKind,
  rulesSchema,
} from '../../../src/index.ts'
import { snapshotOf } from '../../../src/content-set/snapshot.ts'

const world = worldStateSchema.parse({
  format: 1,
  id: 'world',
  kind: 'worldState',
  qualities: [
    {
      id: 'trust',
      label: 'Trust',
      type: 'number',
      start: 40,
      least: 0,
      most: 100,
      names: [
        { id: 'friend', label: 'Friend', from: 40 },
        { id: 'family', label: 'Family', from: 80 },
      ],
    },
  ],
})
const friend = { id: 'friend', type: 'named', name: 'trust', is: 'friend' } as const
const ready = { id: 'ready', type: 'flag', name: 'ready', value: true } as const
const reward = { type: 'addQuality', name: 'trust', by: 90 } as const
test('named thresholds include the lower edge, exclude the next and never save the label', () => {
  const manager = createRuleManager(world)
  const memory = manager.createMemory()
  expect(memory.qualities).toEqual({ trust: 40 })
  for (const value of [39, 40, 79, 80]) {
    setQuality(memory, 'trust', value)
    expect(manager.test(memory, [friend], { tick: 1 })).toBe(value >= 40 && value < 80)
  }
  const renamed = structuredClone(world)
  renamed.qualities[0]!.label = 'Confidence'
  const snapshot = (file: typeof world) => snapshotOf([file], { world: file }, 1).hash
  expect(snapshot(renamed)).toBe(snapshot(world))
  expect(contentHash(worldStateKind, renamed)).toBe(contentHash(worldStateKind, world))
  manager.run(testSimulation(), memory, [reward], { tick: 1 })
  expect(memory.qualities.trust).toBe(100)
})
test('a failed rule traces later conditions and every member of nested groups', () => {
  const simulation = testSimulation()
  const manager = createRuleManager(world)
  const memory = manager.createMemory()
  manager.registerTrigger('use')
  manager.addRule({
    id: 'gate',
    trigger: 'use',
    when: [
      ready,
      {
        type: 'any',
        id: 'pass',
        of: [friend, { type: 'all', id: 'keys', of: [ready, { id: 'key', type: 'item', name: 'key', atLeast: 1 }] }],
      },
    ],
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [reward],
  })
  listenToRules(hostOf(simulation.state))
  manager.fire(simulation, memory, 'use', { tick: 3 })
  expect(ruleTraces(hostOf(simulation.state))).toEqual([
    {
      tick: 3,
      trigger: 'use',
      rule: 'gate',
      passed: false,
      ran: 'nothing',
      conditions: [
        { id: 'ready', passed: false, found: false, needed: true },
        {
          id: 'pass',
          passed: true,
          of: [
            { id: 'friend', passed: true, found: 40, needed: 'friend' },
            {
              id: 'keys',
              passed: false,
              of: [
                { id: 'ready', passed: false, found: false, needed: true },
                { id: 'key', passed: false, found: 0, needed: { atLeast: 1 } },
              ],
            },
          ],
        },
      ],
    },
  ])
})
for (const repeat of ['once', 'cooldown'] as const)
  test(repeat + ' only counts then and prevents both branches while unavailable', () => {
    const simulation = testSimulation()
    const manager = createRuleManager()
    const memory = createRuleMemory()
    listenToRules(hostOf(simulation.state))
    let observed = 0
    manager.registerTrigger('effectorEntered')
    manager.registerCondition('ready', () => {
      observed++
      return !!memory.qualities.ready
    })
    manager.addRule({
      id: 'gate',
      trigger: 'effectorEntered',
      filter: { effector: 'gate' },
      repeat,
      ...(repeat === 'cooldown' && { cooldownTicks: 3 }),
      when: [{ type: 'custom', name: 'ready' }],
      // oxlint-disable-next-line no-thenable -- rule actions
      then: [reward],
      else: [{ type: 'addQuality', name: 'tries', by: 1 }],
    })
    const fire = (tick: number, effector = 'gate') =>
      manager.fire(simulation, memory, 'effectorEntered', { tick, params: { effector } })
    fire(0, 'other')
    expect(observed).toBe(0)
    fire(1)
    fire(2)
    expect(ruleTraces(hostOf(simulation.state))[0]?.ran).toBe('else')
    setFlag(memory, 'ready', true)
    fire(3)
    setFlag(memory, 'ready', false)
    fire(4)
    fire(5)
    expect(observed).toBe(3)
    expect(qualityOf(memory, 'tries')).toBe(2)
    fire(6)
    expect(qualityOf(memory, 'tries')).toBe(repeat === 'once' ? 2 : 3)
    expect(memory.fired.gate).toBe(3)
  })
test('a built-in event rejects every field it cannot carry', () => {
  expect(
    rulesSchema
      .safeParse({
        kind: 'rules',
        id: 'file',
        format: 2,
        rules: [
          {
            id: 'bad',
            trigger: 'sceneStarted',
            filter: { target: 'lever', who: 'player' },
            when: [],
            // oxlint-disable-next-line no-thenable -- rule actions
            then: [{ ...reward, id: 'reward' }],
          },
        ],
      })
      .error?.issues.map((issue) => issue.path.at(-1)),
  ).toEqual(['who', 'target'])
})

test.each([Events.clipMarker2D, Events.clipMarker3D])(
  'clip marker rules select only the named target for %o',
  async (event) => {
    const manager = createRuleManager()
    const memory = createRuleMemory()
    manager.addRule({
      id: 'gesture',
      trigger: event.name,
      filter: { target: 'actor' },
      when: [],
      // oxlint-disable-next-line no-thenable -- rule actions
      then: [reward],
    })
    const { plan, content } = await createEngine()
      .observers(...manager.observers(() => memory))
      .build()
    using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
    const mark = (name: string) => {
      const entity = simulation.spawn(subjectName({ name }), position2D)
      simulation.trigger(event, { entity, clip: 'wave', marker: 'first', name: 'step' }, entity)
    }
    mark('extra')
    expect(memory.fired).toEqual({})
    mark('actor')
    expect(memory.qualities.trust).toBe(90)
  },
)

test('event player and target match the same subjects as their shared names', async () => {
  const manager = createRuleManager()
  const memory = createRuleMemory()
  const yard = shared('yard', { player: { x: 0, y: 0 }, lever: { x: 1, y: 0 } })
  manager.addRule({
    id: 'gate',
    trigger: 'hit',
    filter: { who: 'player', target: 'yard.lever' },
    when: [],
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [reward],
  })
  const { plan, content } = await createEngine()
    .shared(yard)
    .observers(...manager.observers(() => memory))
    .build()
  using game = createSimulation(plan, content, { players: 1, seed: 9 })
  game.trigger(Events.hit, { player: 0, target: 'yard.player' })
  game.trigger(Events.hit, { target: 'yard.lever' })
  expect(memory.fired).toEqual({})
  game.trigger(Events.hit, { player: 0, target: 'yard.lever' })
  expect(memory.qualities.trust).toBe(90)
})

function useRules(secondPasses: boolean, mode?: 'all') {
  const manager = createRuleManager()
  const simulation = testSimulation()
  listenToRules(hostOf(simulation.state))
  const memory = manager.createMemory()
  manager.registerTrigger('use')
  for (const [id, priority] of [
    ['first', 2],
    ['second', 1],
  ] as const)
    manager.addRule({
      id,
      priority,
      trigger: 'use',
      when: [{ ...ready, name: id }],
      // oxlint-disable-next-line no-thenable -- rule actions
      then: [reward],
      else: [{ type: 'addQuality', name: 'misses', by: priority }],
    })
  setFlag(memory, 'second', secondPasses)
  const fired = manager.fire(simulation, memory, 'use', { tick: 1, ...(mode && { mode }) })
  const branches = ruleTraces(hostOf(simulation.state)).map(({ rule, ran }) => [rule, ran])
  return { fired, branches, misses: memory.qualities.misses, trust: memory.qualities.trust }
}

test('best runs only the passing rule even after a higher priority else', () => {
  expect(useRules(true)).toEqual({
    fired: ['second'],
    branches: [
      ['second', 'then'],
      ['first', 'nothing'],
    ],
    misses: undefined,
    trust: 90,
  })
})

test('best falls back to only the first eligible else when no rule passes', () => {
  expect(useRules(false)).toEqual({
    fired: [],
    branches: [
      ['second', 'nothing'],
      ['first', 'else'],
    ],
    misses: 2,
    trust: undefined,
  })
})

test('all runs every eligible branch in priority order', () => {
  expect(useRules(true, 'all')).toEqual({
    fired: ['second'],
    branches: [
      ['second', 'then'],
      ['first', 'else'],
    ],
    misses: 2,
    trust: 90,
  })
  expect(useRules(false, 'all').misses).toBe(3)
})

test('who uses the parameter subject before the event subject and player', async () => {
  const manager = createRuleManager<string>()
  const memory = manager.createMemory()
  const yard = shared('yard', { player: { x: 0, y: 0 }, guard: { x: 1, y: 0 } })
  const { plan, content } = await createEngine().shared(yard).build()
  using game = createSimulation(plan, content, { players: 1, seed: 9 })
  manager.registerTrigger('use')
  for (const who of ['player', 'yard.guard'])
    // oxlint-disable-next-line no-thenable -- rule actions
    manager.addRule({ id: who, trigger: 'use', filter: { who }, when: [], then: [reward] })
  const event = { tick: 1, player: 0, subject: 'yard.guard', mode: 'all' } as const
  expect(manager.fire(game, memory, 'use', event)).toEqual(['yard.guard'])
  expect(manager.fire(game, memory, 'use', { ...event, params: { subject: 'yard.player' } })).toEqual(['player'])
})
