import { test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  createEngine,
  createSimulation,
  step,
  gameTick,
  serialize,
  restoreState,
  hashState,
  setFlag,
  qualityOf,
  defineGame,
  simulationOf,
  createRollbackSession,
  isDown,
  type RuleAction,
} from '@automataframework/core'
import { directorModule, type DirectorFile, type DirectorFiles } from '../../../src/entries/director.ts'

const flag = (name: string) => ({ id: name, type: 'flag', name, value: true }) as const
const mark = (label: string): RuleAction => ({ type: 'custom', id: 'mark', name: 'mark', params: { label } })
const rows = [['storm', 'act-2'], ['calm', 'act-2'], ['bell', 'act-3'], ['act-2'], ['act-3']] as const
function story(first = 'storm'): DirectorFile {
  const phases = rows.map(([id, parent]) => ({
    id,
    parent,
    enter: [mark('enter ' + id)],
    leave: [mark('leave ' + id)],
    when: [flag(id)],
  }))
  return {
    id: 'story',
    kind: 'director',
    format: 1,
    phases: phases.filter((row) => row.id === first).concat(phases.filter((row) => row.id !== first)),
  }
}
async function open(files: DirectorFiles) {
  const director = directorModule(files)
  const log: string[] = []
  director.rules.registerAction('mark', (_, params) => log.push(String(params.label)))
  const { plan, content } = await createEngine().add(director).build()
  const game = createSimulation(plan, content, { players: 1, seed: 42 })
  const memory = () => game.shared(director.sequences.state).memory
  const ask = (phase: string) =>
    director.rules.run(game, memory(), [{ type: 'custom', name: 'phase', params: { phase } }], { tick: gameTick(game) })
  return { director, game, log, memory, ask, next: () => step(game, []), phase: () => director.phase(game) }
}

const transitions: [string, string, string[]][] = [
  ['new', 'storm', ['enter act-2', 'enter storm']],
  ['storm', 'calm', ['leave storm', 'enter calm']],
  ['storm', 'bell', ['leave storm', 'leave act-2', 'enter act-3', 'enter bell']],
  ['act-2', 'storm', ['enter storm']],
  ['storm', 'act-2', ['leave storm']],
  ['storm', 'storm', []],
]
for (const [from, to, order] of transitions)
  test(from + ' to ' + to + ' runs only the unshared phases', async () => {
    const { phase, next, ask, log, game } = await open({ director: story(from === 'new' ? 'storm' : from) })
    if (from !== 'new') {
      next()
      log.length = 0
      ask(to)
      expect(phase()).toBe(from)
    }
    next()
    expect(phase()).toBe(to)
    expect(log).toEqual(order)
    game.destroy()
  })

test('the first turn notes other lists, then the last rising edge or the last saved request wins', async () => {
  const { phase, game, next, ask, memory } = await open({ director: story() })
  setFlag(memory(), 'calm', true)
  expect(phase()).toBe('storm')
  next()
  next()
  expect(phase()).toBe('storm')
  setFlag(memory(), 'calm', false)
  next()
  setFlag(memory(), 'calm', true)
  setFlag(memory(), 'bell', true)
  const rising = structuredClone(serialize(game))
  next()
  expect(phase()).toBe('bell')
  const expected = hashState(game)
  expect(restoreState(structuredClone(rising), game).ok).toBe(true)
  next()
  expect(hashState(game)).toBe(expected)
  expect(restoreState(rising, game).ok).toBe(true)
  ask('act-2')
  ask('act-3')
  const saved = structuredClone(serialize(game))
  next()
  next()
  expect(phase()).toBe('act-3')
  const requested = hashState(game)
  expect(restoreState(saved, game).ok).toBe(true)
  next()
  next()
  expect(hashState(game)).toBe(requested)
  setFlag(memory(), 'calm', false)
  next()
  setFlag(memory(), 'calm', true)
  next()
  expect(phase()).toBe('calm')
  game.destroy()
})

test('late input rolls back the phase and the seen list to the same result as straight play', () => {
  const director = directorModule({
    director: {
      format: 1,
      id: 'story',
      kind: 'director',
      phases: [{ id: 'start' }, { id: 'bell', when: [flag('ring')] }],
    },
  })
  const game = defineGame({
    modules: [director],
    update(_, simulation) {
      setFlag(simulation.shared(director.sequences.state).memory, 'ring', isDown(simulation, 'ring', 1))
    },
  })
  const idle = { down: [], sticks: {} }
  const remote = {
    type: 'inputs' as const,
    place: 1,
    from: 2,
    at: 0,
    list: [{ down: ['ring'], sticks: {} }, idle, idle, idle],
  }
  function play(late: boolean) {
    const session = createRollbackSession(game, { players: 2, seed: 12 }, { place: 0 })
    if (!late) session.receive(remote)
    for (let tick = 0; tick < 6; tick++) session.advance(() => idle)
    if (late) {
      session.receive(remote)
      session.advance()
      expect(session.rollbacks).toBe(1)
    }
    expect(director.phase(simulationOf(session.context)!)).toBe('bell')
    const result = session.play()
    session.context.destroy()
    return result
  }
  expect(play(true)).toEqual(play(false))
})

const example = (name: string) =>
  JSON.parse(readFileSync(new URL('../../../../../docs/examples/' + name + '.json', import.meta.url), 'utf8'))
test('the public mission plays a sequence to the end, loads mid-beat and returns home from files alone', async () => {
  const files = {
    director: example('director'),
    worldState: example('worldState'),
    missions: [example('mission')],
    sequences: [example('sequence')],
  }
  const { game, next, phase, memory, director } = await open(files)
  next()
  next()
  expect(director.sequences.running(game)[0]?.id).toBe('bridge')
  const saved = structuredClone(serialize(game))
  function finish() {
    for (let turn = 0; turn < 500; turn++) next()
    expect(phase()).toBe('home')
    expect(memory().qualities).toEqual({ trust: 40, home: true, 'sequence.bridge.done': true })
    return hashState(game)
  }
  const hash = finish()
  expect(restoreState(saved, game).ok).toBe(true)
  expect(finish()).toBe(hash)
  game.destroy()
})

test('a sequence requests the phase, and mission goals and shared schedules use the same facts', async () => {
  const { game, next, director, memory, phase } = await open({
    director: { ...story(), dayTicks: 24 },
    sequences: [
      {
        id: 'ask',
        kind: 'sequence',
        format: 3,
        steps: [{ id: 'leave', type: 'call', name: 'phase', params: { phase: 'bell' } }],
      },
    ],
    goals: { kind: 'goals', format: 1, id: 'tasks', goals: [{ id: 'visit', words: 'visit' }] },
    missions: [
      {
        id: 'walk',
        format: 1,
        kind: 'mission',
        label: 'Walk',
        beats: [{ id: 'gate', label: 'Gate', goal: 'visit', sequence: 'ask' }],
      },
    ],
    schedules: [
      {
        id: 'town',
        kind: 'schedule',
        format: 1,
        rows: [
          { id: 'market', fromHour: 1, when: [flag('goal.visit.done')], want: 'work' },
          { id: 'rest', fromHour: 0, want: 'sleep' },
        ],
      },
    ],
    brains: ['guard', 'vendor'].map((id) => ({
      format: 2,
      kind: 'brain',
      id,
      dayTicks: 2400,
      schedule: 'town',
      near: { steps: 2, stepSize: 1 },
      wants: ['work', 'sleep'].map((want) => ({ id: want, score: 0, tree: { type: 'wait', ticks: 30 } })),
    })),
  })
  next()
  expect(director.goals(game)[0]?.status).toBe('open')
  next()
  expect(phase()).toBe('bell')
  expect(director.goals(game)).toEqual([{ id: 'visit', status: 'done' }])
  for (const id of ['guard', 'vendor']) {
    expect(qualityOf(memory(), 'brain.' + id + '.hour')).toBe(1)
    expect(game.shared(director.state).brains[id]?.stack).toEqual(['work'])
  }
  game.destroy()
})

for (const onFail of ['checkpoint', 'restart', 'end'] as const)
  test('mission failure chooses ' + onFail + ' and stops its running sequence', async () => {
    const { game, director, next, memory, log } = await open({
      director: story(),
      missions: [
        {
          kind: 'mission',
          format: 1,
          id: 'run',
          label: 'Run',
          startWhen: [flag('ready')],
          failWhen: [flag('lost')],
          onFail,
          beats: [
            // oxlint-disable-next-line no-thenable -- rule actions
            { id: 'first', label: 'Start', then: [mark('first')] },
            // oxlint-disable-next-line no-thenable -- rule actions
            { id: 'middle', label: 'Save', checkpoint: true, then: [mark('middle')] },
            { id: 'last', label: 'Wait', sequence: 'wait' },
          ],
        },
      ],
      sequences: [{ format: 3, kind: 'sequence', id: 'wait', steps: [{ id: 'hold', type: 'wait', ticks: 100 }] }],
    })
    next()
    log.length = 0
    setFlag(memory(), 'ready', true)
    next()
    next()
    next()
    expect(log).toEqual(['first', 'middle'])
    expect(director.sequences.running(game)).toHaveLength(1)
    setFlag(memory(), 'lost', true)
    next()
    expect(director.sequences.running(game)).toHaveLength(0)
    setFlag(memory(), 'lost', false)
    log.length = 0
    next()
    next()
    expect(log).toEqual(onFail === 'end' ? [] : onFail === 'restart' ? ['first', 'middle'] : ['middle'])
    game.destroy()
  })
test('tick rules request a phase before the turn and phase actions can only request the next turn', async () => {
  const { game, phase, next, memory } = await open({
    director: {
      kind: 'director',
      format: 1,
      id: 'story',
      phases: [
        { id: 'start' },
        { id: 'asked', enter: [{ id: 'later', type: 'custom', name: 'phase', params: { phase: 'last' } }] },
        { id: 'rising', when: [flag('go')] },
        { id: 'last' },
      ],
    },
    rules: [
      {
        kind: 'rules',
        format: 2,
        id: 'events',
        rules: [
          {
            id: 'open',
            trigger: 'tick',
            repeat: 'once',
            when: [flag('go')],
            // oxlint-disable-next-line no-thenable -- rule actions
            then: [{ id: 'ask', type: 'custom', name: 'phase', params: { phase: 'asked' } }],
          },
        ],
      },
    ],
  })
  next()
  setFlag(memory(), 'go', true)
  next()
  expect(phase()).toBe('asked')
  next()
  expect(phase()).toBe('last')
  game.destroy()
})

test('a goal-only beat waits across saves until the player completes its goal', async () => {
  const { game, next, director, memory } = await open({
    director: story(),
    goals: {
      kind: 'goals',
      format: 1,
      id: 'tasks',
      goals: [
        { id: 'visit', words: 'visit' },
        { id: 'enter', words: 'enter', needs: ['visit'] },
      ],
    },
    missions: [example('mission-goal')],
  })
  const statuses = () => director.goals(game).map((goal) => goal.status)
  next()
  const saved = structuredClone(serialize(game))
  function finish() {
    next()
    next()
    expect(statuses()).toEqual(['open', 'locked'])
    director.rules.run(game, memory(), [{ type: 'custom', name: 'goals.complete', params: { id: 'visit' } }], {
      tick: gameTick(game),
    })
    next()
    expect(statuses()).toEqual(['done', 'open'])
    setFlag(memory(), 'inside', true)
    next()
    expect(statuses()).toEqual(['done', 'done'])
    return hashState(game)
  }
  const hash = finish()
  expect(restoreState(saved, game).ok).toBe(true)
  expect(finish()).toBe(hash)
  game.destroy()
})
