import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  type BrainFile,
  type BrainNode,
  type BrainState,
  createBrainRunner,
  hourOf,
  mind,
  withinSteps,
} from '../../../src/entries/brains.ts'
import {
  type Game,
  type RuleMemory,
  createRuleManager,
  createRuleMemory,
  flagOf,
  qualityOf,
  setFlag,
} from '@automataframework/core'
import { kinds as coreKinds } from '../../lib/kinds.ts'
import { checkReplay } from '../../../../core/tests/lib/replay.ts'

const fresh = (): BrainState => ({ stack: [], path: [], waitUntil: 0 })
const action = (name: string): BrainNode => ({ type: 'action', name })
const resident = (residentId: string) =>
  coreKinds.brain.parse({
    format: 1,
    kind: 'brain',
    id: residentId,
    near: { steps: 3, stepSize: 5 },
    dayTicks: 240,
    schedule: [
      { from: 18, want: 'chat' },
      { from: 0, want: 'sleep' },
      { from: 6, want: 'work' },
    ],
    wants: [
      {
        id: 'scold',
        score: 0,
        adds: [
          {
            when: [
              { type: 'flag', name: `brain.${residentId}.robbed`, value: true },
              { type: 'flag', name: `brain.${residentId}.near`, value: true },
            ],
            add: 100,
          },
        ],
        tree: {
          type: 'sequence',
          children: [
            action('face'),
            { type: 'action', name: 'say', params: { words: 'stop' } },
            { type: 'wait', ticks: 12 },
          ],
        },
      },
      ...['work', 'chat', 'sleep'].map((id) => ({ id, score: 10, tree: action('stay') })),
    ],
  })

const baker = resident('baker')

function fixture(file: BrainFile = baker) {
  const rules = createRuleManager<string[]>()
  const runner = createBrainRunner(rules)
  const memory = createRuleMemory()
  const own = fresh()
  const log: string[] = []
  runner.registerAction('stay', () => 'running')
  runner.registerAction('face', (subject) => {
    subject.push('face')
    return 'done'
  })
  runner.registerAction('say', (subject, params) => {
    subject.push(String(params['words']))
    return 'done'
  })
  const update = (tick: number, near = false) => runner.update({ tick }, own, file, memory, log, near)
  return { memory, own, log, rules, runner, update }
}

test('A19: the baker follows the schedule every hour across midnight', () => {
  const { memory, own, update } = fixture()
  for (let tick = 0; tick < 480; tick++) {
    update(tick)
    const hour = Math.floor((tick % 240) / 10)
    expect(hourOf({ tick }, 240)).toBe(hour)
    expect(qualityOf(memory, 'brain.baker.hour')).toBe(hour)
    expect(own.stack).toEqual([hour < 6 ? 'sleep' : hour < 18 ? 'work' : 'chat'])
  }
})

test('A19: a lead of 10 keeps the running want and 11 switches, with file order breaking ties', () => {
  const wants: BrainFile['wants'] = ['first', 'second'].map((id) => ({
    id,
    score: 0,
    tree: action('stay'),
    adds: [
      { when: [{ type: 'custom', name: 'ready' }], add: 70 },
      { when: [{ type: 'flag', name: 'extra', value: true }], add: 1 },
    ],
  }))
  const { rules, own, update, memory } = fixture({ ...baker, wants: [...wants, ...baker.wants] })
  rules.registerCondition('ready', ({ tick, subject }) => tick >= 1 && subject?.length === 0)
  update(0)
  update(1)
  expect(own.stack).toEqual(['sleep'])
  setFlag(memory, 'extra', true)
  update(2)
  expect(own.stack).toEqual(['sleep', 'first'])
  setFlag(memory, 'extra', false)
  update(3)
  expect(own.stack).toEqual(['sleep', 'first'])
})

test('A20: the remembered theft and squared three-step reach trigger scolding on the next tick', () => {
  const { own, update, memory, log } = fixture()
  const { steps, stepSize } = baker.near
  const near = (x: number) => withinSteps({ x: 0, y: 0 }, { x, y: 12 }, steps, stepSize)
  expect(near(10)).toBe(false)
  expect(near(9)).toBe(true)
  update(0, true)
  setFlag(memory, 'brain.baker.robbed', true)
  update(1, near(10))
  expect(own.stack).toEqual(['sleep'])
  update(2, near(9))
  expect(flagOf(memory, 'brain.baker.near')).toBe(true)
  expect(own.stack).toEqual(['sleep', 'scold'])
  expect(log).toEqual(['face', 'stop'])
  update(3, false)
  expect(own).toEqual({ stack: ['sleep'], path: [], waitUntil: 0 })
})

test('A21: a sequence resumes its running child and restarts from the root after a switch', () => {
  const tree: BrainNode = {
    type: 'sequence',
    children: [
      action('face'),
      {
        type: 'selector',
        children: [{ type: 'condition', when: [{ type: 'flag', name: 'skip', value: true }] }, action('stay')],
      },
      action('face'),
    ],
  }
  const { log, own, memory, update, runner } = fixture({
    ...baker,
    wants: baker.wants.map((want) => (want.id === 'sleep' ? { ...want, tree } : want)),
  })
  runner.registerAction('stay', (subject) => {
    subject.push('stay')
    return 'running'
  })
  update(0)
  update(1)
  expect(log).toEqual(['face', 'stay', 'stay'])
  expect(own.path).toEqual([1, 1])
  setFlag(memory, 'brain.baker.robbed', true)
  update(2, true)
  expect(own.path).toEqual([2])
  expect(own.waitUntil).toBe(14)
  for (let tick = 3; tick < 14; tick++) update(tick, true)
  expect(log).toEqual(['face', 'stay', 'stay', 'face', 'stop'])
  expect(own.stack.at(-1)).toBe('scold')
  update(14, true)
  expect(own).toEqual({ stack: ['sleep'], path: [], waitUntil: 0 })
  setFlag(memory, 'skip', true)
  update(15)
  expect(log.slice(-2)).toEqual(['face', 'face'])
  expect(own.path).toEqual([])
})

test('changing the schedule under a running interruption keeps the wait and updates the return want', () => {
  const { own, memory, update, log } = fixture()
  setFlag(memory, 'brain.baker.robbed', true)
  update(59, true)
  update(60, true)
  expect(own.stack).toEqual(['work', 'scold'])
  expect(log).toEqual(['face', 'stop'])
  expect(own.waitUntil).toBe(71)
})

test('A21: two townsfolk replay 600 ticks and resume a saved wait with the same hash', () => {
  const miller = resident('miller')
  type Town = { baker: BrainState; miller: BrainState; memory: RuleMemory; calls: number }
  const runner = createBrainRunner(createRuleManager<Town>())
  runner.registerAction('stay', () => 'running')
  runner.registerAction('face', (town) => {
    town.calls++
    return 'done'
  })
  runner.registerAction('say', () => 'done')
  const game: Game<Town> = {
    traits: [mind],
    init(_, world) {
      for (const file of [baker, miller]) world.spawn(mind({ brain: file.id }))
      return { baker: fresh(), miller: fresh(), memory: createRuleMemory(), calls: 0 }
    },
    update(state) {
      const { game: town, tick } = state
      if (tick === 24) setFlag(town.memory, 'brain.baker.robbed', true)
      runner.update(state, town.baker, baker, town.memory, town, tick >= 25 && tick < 100)
      runner.update(state, town.miller, miller, town.memory, town, false)
      return state
    },
  }
  const result = checkReplay(game, 30, 600, (town) => {
    expect(flagOf(town.memory, 'brain.baker.robbed')).toBe(true)
    expect(town.baker).toEqual({ stack: ['sleep', 'scold'], path: [2], waitUntil: 37 })
    expect(town.miller.stack).toEqual(['sleep'])
  })
  expect(result.calls).toBe(6)
  expect(flagOf(result.memory, 'brain.baker.robbed')).toBe(true)
})

test('brain files check hours, references, ids, whole scores, rule conditions and the eight-node limit', () => {
  const accepts = (fields: Record<string, unknown>) =>
    coreKinds.brain.safeParse({ ...baker, format: 1, ...fields }).success
  for (const from of [-1, 1.5, 24]) expect(accepts({ schedule: [{ from, want: 'sleep' }] })).toBe(false)
  expect(accepts({ schedule: [...baker.schedule, { from: 0, want: 'chat' }] })).toBe(false)
  expect(accepts({ schedule: [{ from: 0, want: 'absent' }] })).toBe(false)
  expect(accepts({ wants: [...baker.wants, ...baker.wants] })).toBe(false)
  const extra = (tree: BrainNode, score = 0) => accepts({ wants: [...baker.wants, { id: 'extra', score, tree }] })
  expect(extra(action('stay'), 0.1)).toBe(false)
  expect(extra({ type: 'condition', when: [{ type: 'item', name: 'bread' }] })).toBe(false)
  let tree = action('stay')
  for (let depth = 2; depth <= 9; depth++) {
    tree = { type: 'sequence', children: [tree] }
    expect(extra(tree)).toBe(depth <= 8)
  }
})

test('life, levels, goals and brains use deterministic arithmetic', () => {
  for (const domain of ['levels', 'journal', 'brains']) {
    const folder = join(import.meta.dir, '../../../src', domain)
    for (const file of readdirSync(folder))
      expect(readFileSync(join(folder, file), 'utf8')).not.toMatch(
        /Math\.(hypot|a?sin|a?cos|a?tan|pow|random)|Date\.now/,
      )
  }
})

test('a pair of negative distances cannot make a positive reach and a day needs whole ticks', () => {
  const here = { x: 0, y: 0 }
  expect(withinSteps(here, here, -1, -2)).toBe(false)
  expect(withinSteps(here, here, -1, 0)).toBe(false)
  expect(withinSteps(here, here, 0, -1)).toBe(false)
  expect(withinSteps(here, here, 0, 0)).toBe(true)
  for (const ticks of [0, -1, 0.5, NaN]) expect(() => hourOf({ tick: 0 }, ticks)).toThrow(RangeError)
})
