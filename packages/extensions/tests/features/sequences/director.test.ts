import survival, { runScore } from '../../../../../tests/fixtures/external-extension/index.ts'
import { registerGoalActions } from '../../../src/entries/goals.ts'
import { pathsKind } from '../../../src/entries/paths.ts'
import { test, expect } from 'bun:test'
import {
  action,
  sceneActions,
  sceneEffects,
  takeEffects,
  takeFeedback,
  takeSounds,
  createRuleManager,
  createSimulation,
  createEngine,
  step,
  serialize,
  restoreState,
  hashState,
  flagOf,
  setFlag,
  qualityOf,
  sharedDeepMap,
} from '@automataframework/core'
import { z } from 'zod'
import {
  createSequenceRunner,
  sequenceKind,
  sequenceProblems,
  type SequenceData,
  type SequenceStep,
  type SequenceFile,
} from '../../../src/entries/sequences.ts'
import { createSkipHold, stepSkipHold, skippableRun } from '../../../src/ui-tips/hold.ts'

const readFiles = (files: readonly { kind: string; id: string }[]) => async (path: string) =>
  new TextEncoder().encode(
    JSON.stringify(
      path === 'automata.json'
        ? {
            format: 1,
            id: 'game',
            name: 'Game',
            size: [320, 180],
            languages: ['en'],
            start: 'play',
            assets: [],
            content: files.map(({ id, kind }) => ({ id, kind, path: id + '.json' })),
          }
        : files.find((row) => row.id + '.json' === path),
    ),
  )

const wait = (id: string, ticks = 2): SequenceStep => ({ id, type: 'wait', ticks })
const mark = (name: string): SequenceStep => ({
  id: name,
  type: 'run',
  // oxlint-disable-next-line no-thenable -- rule actions
  then: [{ type: 'addQuality', id: 'mark', name, by: 1 }],
})
const file = (steps: SequenceStep[], settings: Partial<SequenceFile> = {}): SequenceFile => ({
  format: 3,
  kind: 'sequence',
  id: 'bridge',
  steps,
  ...settings,
})
const ready = { id: 'ready', type: 'flag', name: 'ready', value: true } as const
const protectedStep: SequenceStep = {
  id: 'answer',
  type: 'block',
  skippable: false,
  steps: [mark('began'), wait('playing'), mark('ended')],
}
const wrap = (steps: SequenceStep[]): SequenceStep => ({
  id: 'test',
  type: 'if',
  when: [ready],
  // oxlint-disable-next-line no-thenable -- step list
  then: steps,
  else: [mark('wrong')],
})
const lane = (steps: SequenceStep[]): SequenceStep => ({
  id: 'pair',
  type: 'parallel',
  lanes: [
    { id: 'one', steps },
    { id: 'two', steps: [wait('short', 1), mark('other')] },
  ],
})
async function open(files: SequenceFile[]) {
  const director = createSequenceRunner(createRuleManager(), files)
  const { plan, content } = await createEngine().add(director).build()
  const simulation = createSimulation(plan, content, { players: 1, seed: 9 })
  const data = () => simulation.shared(director.state)
  director.start(simulation, 'bridge')
  setFlag(data().memory, 'ready', true)
  return {
    simulation,
    director,
    data,
    next: () => step(simulation, []),
    skip: () => director.skip(simulation, 'bridge'),
    offered: () => !!skippableRun(data().sequences, 0, () => !!files[0]!.skippable),
  }
}
for (const ending of ['until', 'maxTicks', 'last'] as const)
  test('a saved branch resumes by id and ends by ' + ending, async () => {
    const group = lane([wrap([wait('stay', 5), mark('done')])])
    if (group.type !== 'parallel') throw Error()
    if (ending === 'maxTicks') group.maxTicks = 3
    if (ending === 'until') group.until = [{ ...ready, value: false }]
    const source = file([group], { holdControls: false })
    const first = await open([source])
    first.next()
    const state = first.director.running(first.simulation)[0]!
    expect(state.lanes[0]).toMatchObject({ path: ['pair', 'one', 'test', 'then', 'stay'], holdControls: false })
    if (ending === 'until')
      expect(state.early[0]?.until).toEqual([{ id: 'ready', passed: false, found: true, needed: false }])
    const save = structuredClone(serialize(first.simulation))
    const second = await open([file([mark('before'), group], { holdControls: false })])
    expect(restoreState(save, second.simulation).ok).toBe(true)
    expect(second.director.running(second.simulation)).toEqual([state])
    for (let turn = 1; turn <= 5; turn++) {
      for (const game of [first, second]) {
        setFlag(game.data().memory, 'ready', false)
        game.next()
        expect(game.data().sequences.runs.length).toBe(
          turn < (ending === 'until' ? 1 : ending === 'maxTicks' ? 3 : 5) ? 1 : 0,
        )
      }
      expect(hashState(first.simulation)).toBe(hashState(second.simulation))
    }
    expect(second.data().memory.qualities).toMatchObject({ done: 1, other: 1 })
    expect(qualityOf(second.data().memory, 'wrong')).toBe(0)
    expect(qualityOf(second.data().memory, 'before')).toBe(0)
  })
const nested: SequenceStep = { id: 'child', type: 'sequence', sequence: 'child' }
const child = file([protectedStep], { id: 'child' })
for (const part of [protectedStep, wrap([protectedStep]), nested, lane([protectedStep])])
  test('skip stops before protection in ' + part.type, async () => {
    const game = await open([
      file([wait('opening'), mark('before'), part, wait('after', 10), mark('final')], { skippable: true }),
      child,
    ])
    game.next()
    expect(game.offered()).toBe(true)
    expect(game.skip()).toBe(true)
    expect(game.data().memory.qualities).toMatchObject({ before: 1 })
    if (part.type === 'parallel') expect(qualityOf(game.data().memory, 'other')).toBe(1)
    expect(qualityOf(game.data().memory, 'began')).toBe(0)
    expect(game.offered()).toBe(false)
    expect(game.skip()).toBe(false)
    game.next()
    game.next()
    expect(qualityOf(game.data().memory, 'began')).toBe(1)
    expect(qualityOf(game.data().memory, 'ended')).toBe(0)
    game.next()
    expect(game.offered()).toBe(true)
    expect(game.skip()).toBe(true)
    expect(game.data().memory.qualities).toMatchObject({ ended: 1, final: 1 })
  })
for (const type of ['parallel', 'block'] as const)
  test('only the running ' + type + ' may be skipped', async () => {
    const steps = [wait('wait'), mark('inside')]
    const group: SequenceStep =
      type === 'block'
        ? { id: 'part', type, steps, skippable: true }
        : { id: 'part', type, lanes: [{ id: 'voice', steps }], skippable: true }
    const game = await open([file([group, wait('outside'), mark('end')])])
    game.next()
    expect(game.offered()).toBe(true)
    expect(game.skip()).toBe(true)
    expect(game.offered()).toBe(false)
    expect(game.skip()).toBe(false)
    expect(qualityOf(game.data().memory, 'inside')).toBe(1)
    expect(qualityOf(game.data().memory, 'end')).toBe(0)
  })
test('a held skip expires as the protected step begins', async () => {
  const game = await open([file([wait('opening', 1), protectedStep, wait('after')], { skippable: true })])
  game.next()
  let hold = createSkipHold()
  function press(now: number, down: boolean) {
    const input = { now, down, other: !down, running: game.offered(), tap: false }
    const next = stepSkipHold(hold, input)
    hold = next.hold
    expect(next.send).toBe(false)
  }
  press(0, false)
  press(1, true)
  expect(hold.phase).toBe('holding')
  game.next()
  press(1002, true)
  expect(hold.phase).toBe('hidden')
  game.next()
  game.next()
  press(2100, true)
  expect(hold.phase).toBe('hint')
})
for (const ending of [{ maxTicks: 1 }, { until: [ready] }])
  for (const part of [protectedStep, wrap([protectedStep]), nested]) {
    test('build rejects protection within ' + Object.keys(ending)[0] + ' through ' + part.type, async () => {
      const group = { id: 'race', type: 'parallel' as const, ...ending, lanes: [{ id: 'one', steps: [part] }] }
      const files = [file([group]), child]
      expect(sequenceProblems(files, {})).toContain('A protected step is inside a parallel that can end early.')
      const read = readFiles(files)
      await expect(createEngine().kinds(sequenceKind).build({ read })).rejects.toThrow('protected step')
      const game = await open([file([{ ...group, lanes: [{ id: 'one', steps: [wait('long', 9)] }] }, part]), child])
      game.next()
      if ('maxTicks' in ending) game.next()
      expect(qualityOf(game.data().memory, 'began')).toBe(1)
      expect(qualityOf(game.data().memory, 'ended')).toBe(0)
      game.next()
      game.next()
      expect(qualityOf(game.data().memory, 'ended')).toBe(1)
    })
  }
for (const point of [
  { x: 3, y: 4 },
  { x: 3, y: 0, z: 4 },
])
  test('near and filter resolve a stored player in ' + Object.keys(point).length + 'D', async () => {
    const yard = sharedDeepMap('yard', { player: point, gate: 'z' in point ? { x: 0, y: 0, z: 0 } : { x: 0, y: 0 } })
    const near = { id: 'close', type: 'near' as const, who: 'player', target: 'yard.gate', within: 5 }
    const director = createSequenceRunner(createRuleManager(), [
      file([{ id: 'wait', type: 'waitFor', when: [near] }, wait('later')], {
        triggers: [
          {
            id: 'open',
            event: 'hit',
            filter: { who: 'player', target: 'yard.gate' },
            when: [near],
            // oxlint-disable-next-line no-thenable -- rule actions
            then: [{ type: 'setFlag', id: 'open', name: 'opened', value: true }],
          },
        ],
      }),
    ])
    const { plan, content } = await createEngine().shared(yard).add(director).build()
    using simulation = createSimulation(plan, content, { players: 1, seed: 3 })
    director.start(simulation, 'bridge', { player: 0 })
    simulation.trigger(plan.events.get('hit')!, { player: 0, target: 'yard.gate' })
    step(simulation, [])
    expect(flagOf(simulation.shared(director.state).memory, 'opened')).toBe(true)
    expect(director.running(simulation)[0]?.lanes[0]?.path).toEqual(['later'])
  })
test('registered actions share params, saved progress and finish with rules', async () => {
  const manager = createRuleManager()
  const seen: number[] = []
  const windy = action({
    name: 'wind',
    label: 'Wind',
    params: z.strictObject({ strength: z.number() }),
    run(_simulation, { strength }, { own }) {
      own.count = Number(own.count ?? 0) + 1
      seen.push(strength)
      return 'running'
    },
    finish(_simulation, { strength }, { own }) {
      seen.push(strength * Number(own.count))
    },
  })
  manager.registerGameAction(windy)
  const { plan, content } = await createEngine().actions(windy).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 3 })
  expect(() =>
    manager.run(
      simulation,
      { qualities: {}, items: {}, fired: {} },
      [{ type: 'custom', name: 'wind', params: { strength: 5 } }],
      { tick: 0 },
    ),
  ).toThrow('wind')
  const director = createSequenceRunner(createRuleManager(), [
    file([{ type: 'call', id: 'wind', name: 'wind', params: { strength: 3 } }], { skippable: true }),
  ])
  const built = await createEngine().actions(windy).add(director).build()
  using live = createSimulation(built.plan, built.content, { players: 1, seed: 3 })
  director.start(live, 'bridge')
  step(live, [])
  step(live, [])
  expect(director.skip(live, 'bridge')).toBe(true)
  expect(seen).toEqual([5, 3, 3, 6])
})

const add = (name: string) => ({ type: 'addQuality' as const, name, by: 1 })
const line = (words: string) => ({
  words,
  // oxlint-disable-next-line no-thenable -- line actions
  then: [add(words)],
})
for (const ending of ['skip', 'early'] as const)
  for (const cyclic of [true, false])
    test(ending + ' closes a ' + (cyclic ? 'cyclic' : 'choice') + ' talk and finishes its lines once', async () => {
      const choices = ['yes', 'no'].map((words) => line(words))
      const cards = [
        { id: 'start', lines: [line('first'), line('second')], goto: 'last' },
        cyclic
          ? { id: 'last', lines: [line('last')], goto: 'start' }
          : { id: 'last', lines: [{ ...line('last'), choices }, line('ignored')] },
      ]
      const say: SequenceStep = { type: 'say', id: 'say', talk: 'dock', card: 'start' }
      const group: SequenceStep = { id: 'pair', type: 'parallel', maxTicks: 1, lanes: [{ id: 'voice', steps: [say] }] }
      const source = file([ending === 'skip' ? say : group, mark('after')], { skippable: true })
      const director = createSequenceRunner(
        createRuleManager(),
        [source],
        [{ format: 1, kind: 'dialogue', id: 'dock', cards }],
      )
      const { plan, content } = await createEngine().add(director).build()
      using simulation = createSimulation(plan, content, { players: 1, seed: 3 })
      director.start(simulation, 'bridge')
      step(simulation, [])
      const { talks, memory } = simulation.shared(director.state)
      expect(talks.open[0]?.words).toBe('first')
      if (ending === 'skip') expect(director.skip(simulation, 'bridge')).toBe(true)
      else step(simulation, [])
      expect(talks.open).toEqual({})
      expect(talks.log).toEqual([
        ['', 'first'],
        ['', 'second'],
        ['', 'last'],
      ])
      expect(memory.qualities).toMatchObject({ first: 1, second: 1, last: 1, after: 1, 'talk.dock.last.seen': true })
      for (const name of ['yes', 'no', 'ignored']) expect(qualityOf(memory, name)).toBe(0)
      expect(director.running(simulation)).toEqual([])
    })
test('a missing saved step resumes at its checkpoint or at the beginning', async () => {
  const checkpoint: SequenceStep = { type: 'checkpoint', id: 'safe' }
  const first = await open([file([mark('before'), checkpoint, wait('old')])])
  first.next()
  const saved = structuredClone(serialize(first.simulation))
  await Promise.all(
    [true, false].map(async (keep) => {
      const second = await open([file([mark('before'), ...(keep ? [checkpoint] : []), wait('new')])])
      expect(restoreState(structuredClone(saved), second.simulation).ok).toBe(true)
      second.next()
      expect(qualityOf(second.data().memory, 'before')).toBe(keep ? 1 : 2)
      expect(second.director.running(second.simulation)[0]?.lanes[0]?.path).toEqual(['new'])
    }),
  )
})

test('a playable sequence waits for controls without taking them from the current holder', async () => {
  const game = await open([
    file([wait('walk', 1), { ...wait('listen'), holdControls: true }], { holdControls: false }),
    file([wait('other', 3)], { id: 'guide' }),
  ])
  const states = () => game.director.running(game.simulation)
  expect(game.director.start(game.simulation, 'guide')).toBe(true)
  game.next()
  game.next()
  expect(states()[0]?.lanes[0]?.waitsFor).toEqual({ reason: 'controls' })
  game.next()
  game.next()
  expect(states()[0]?.lanes[0]?.waitsFor).toEqual({ reason: 'controls' })
  game.next()
  expect(states()[0]?.lanes[0]).toMatchObject({ path: ['listen'], waitsFor: { reason: 'ticks', left: 1 } })
  game.next()
  expect(states()).toHaveLength(1)
  game.next()
  expect(states()).toHaveLength(0)
})
test('legacy index two resumes at step-3 after an insertion', async () => {
  const game = await open([file([mark('new'), wait('step-1'), wait('step-2'), wait('step-3')])])
  Object.assign(game.data().sequences.runs[0]!, { places: undefined, at: 2, own: [{ until: 4 }] })
  game.next()
  expect(game.director.running(game.simulation)[0]?.lanes[0]).toMatchObject({
    path: ['step-3'],
    waitsFor: { reason: 'ticks', left: 3 },
  })
})

test('skipping a move places the named player at its path destination', async () => {
  const player = sharedDeepMap('yard', { player: { x: 0, y: 0 } })
  const director = createSequenceRunner(createRuleManager(), [
    file([{ id: 'there', type: 'move', who: 'player', to: 'pier' }], { paths: 'harbour', skippable: true }),
  ])
  const paths = {
    format: 1,
    id: 'harbour',
    kind: 'paths',
    graph: { places: [{ id: 'pier', position2D: { x: 8, y: 13 } }], edges: [] },
  }
  const { plan, content } = await createEngine()
    .shared(player)
    .kinds(pathsKind)
    .add(director)
    .build({ read: readFiles([paths]) })
  using game = createSimulation(plan, content, { players: 1, seed: 7 })
  director.start(game, 'bridge')
  expect(director.skip(game, 'bridge')).toBe(true)
  expect(game.shared(player).get().player).toEqual({ x: 8, y: 13 })
})

function journal() {
  const manager = createRuleManager<SequenceData>()
  registerGoalActions(manager, {
    format: 1,
    kind: 'goals',
    id: 'trip',
    goals: [
      { id: 'cross', words: 'Cross' },
      { id: 'return', words: 'Return' },
    ],
  })
  return manager
}
test('sound loads in a sequence without installing a runner', async () => {
  const source = file([{ id: 'ring', type: 'call', name: 'sound', params: { sound: 'bell' } }])
  const { plan } = await createEngine()
    .kinds(sequenceKind)
    .build({ read: readFiles([source]) })
  plan.destroy()
})

for (const skip of [false, true])
  test('loaded calls start a second scene and skip once during ' + (skip ? 'skip' : 'play'), async () => {
    const files = [
      file(
        [
          { type: 'call', id: 'bell', name: 'sound', params: { sound: 'bell' } },
          { type: 'call', id: 'cross', name: 'objective', params: { goal: 'cross', status: 'done' } },
          { type: 'call', id: 'start', name: 'sequences.start', params: { id: 'other' } },
          { type: 'call', id: 'skip', name: 'sequences.skip' },
          wait('pause'),
          mark('end'),
        ],
        { skippable: true, holdControls: false },
      ),
      file([wait('stay')], { id: 'other', skippable: true, holdControls: false }),
    ]
    const manager = journal()
    const director = createSequenceRunner(manager, files)
    const { plan, content } = await createEngine()
      .add(director)
      .build({ read: readFiles(files) })
    using game = createSimulation(plan, content, { players: 2, seed: 3 })
    director.start(game, 'bridge', { player: 1 })
    if (skip) expect(director.skip(game, 'bridge')).toBe(true)
    else for (let tick = 0; tick < 4; tick++) step(game, [])
    const { memory, sequences } = game.shared(director.state)
    expect(flagOf(memory, 'goal.cross.done')).toBe(true)
    expect(qualityOf(memory, 'end')).toBe(1)
    expect(sequences.runs).toMatchObject([{ file: 'other', player: 1 }])
    expect(takeSounds(game)).toHaveLength(skip ? 0 : 1)
    expect(
      takeFeedback(game).filter((event) => event.type === 'hud' && event.name === 'sequences.skipped'),
    ).toHaveLength(1)
  })

const goalActions = (goal: string) => [
  { type: 'custom' as const, id: 'bell', name: 'sound', params: { sound: 'bell' } },
  { type: 'custom' as const, id: 'burst', name: 'effect', params: { at: 'yard.lamp', emitter: 'sparks' } },
  { type: 'custom' as const, id: 'goal', name: 'objective', params: { goal, status: 'done' } },
]

test('skipped rule and dialogue actions update goals without playing sound or effects', async () => {
  const manager = journal()
  manager.registerGameAction(
    action({
      name: 'wind',
      label: 'Wind',
      params: z.strictObject({}),
      run() {
        return 'running'
      },
    }),
  )
  const source = file(
    [
      // oxlint-disable-next-line no-thenable -- rule actions
      { type: 'run', id: 'begin', then: [...goalActions('cross'), { id: 'wind', type: 'custom', name: 'wind' }] },
      { type: 'say', id: 'say', talk: 'dock', card: 'start' },
    ],
    { skippable: true },
  )
  // oxlint-disable-next-line no-thenable -- line actions
  const lines = [{ words: 'Return', then: goalActions('return') }]
  const director = createSequenceRunner(
    manager,
    [source],
    [{ format: 1, kind: 'dialogue', id: 'dock', cards: [{ id: 'start', lines }] }],
  )
  const { plan, content } = await createEngine()
    .add(director)
    .shared(sharedDeepMap('yard', { lamp: { x: 1, y: 2 } }))
    .actions(...sceneActions)
    .build()
  using game = createSimulation(plan, content, { players: 1, seed: 3 })
  director.start(game, 'bridge')
  expect(director.skip(game, 'bridge')).toBe(true)
  const { memory } = game.shared(director.state)
  expect(flagOf(memory, 'goal.cross.done')).toBe(true)
  expect(flagOf(memory, 'goal.return.done')).toBe(true)
  expect(takeSounds(game)).toEqual([])
  expect(takeEffects(game, sceneEffects)).toEqual([])
})

test('a game action can accept a single JSON value', async () => {
  const numbers: number[] = []
  const count = action({
    name: 'score',
    label: 'Score',
    params: z.int(),
    run(_game, value) {
      numbers.push(value)
      return 'done'
    },
  })
  const manager = createRuleManager<SequenceData>()
  manager.registerGameAction(count)
  const files = [file([{ type: 'call', id: 'points', name: 'score', params: 42 }])]
  const director = createSequenceRunner(manager, files)
  const { plan, content } = await createEngine()
    .add(director)
    .build({ read: readFiles(files) })
  using game = createSimulation(plan, content, { players: 1, seed: 3 })
  director.start(game, 'bridge')
  step(game, [])
  expect(numbers).toEqual([42])
})

test('the outside module registers a schema and runs its action from both a rule and a sequence', async () => {
  const manager = createRuleManager<SequenceData>()
  const director = createSequenceRunner(manager, [
    file([{ type: 'call', id: 'bonus', name: 'score.bonus', params: {} }]),
  ])
  const { plan, content } = await createEngine().add(survival, director).build()
  const bonus = plan.actions.get('score.bonus')!
  expect(bonus.params.safeParse({}).success).toBe(true)
  using simulation = createSimulation(plan, content, { players: 1, seed: 3 })
  manager.registerGameAction(bonus)
  manager.run(simulation, { qualities: {}, items: {}, fired: {} }, [{ type: 'custom', name: bonus.name, params: {} }], {
    tick: 0,
  })
  expect(simulation.shared(runScore).get().points).toBe(1)
  director.start(simulation, 'bridge')
  step(simulation, [])
  expect(simulation.shared(runScore).get().points).toBe(3)
})
