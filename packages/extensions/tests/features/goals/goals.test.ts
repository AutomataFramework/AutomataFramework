import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { type WrittenRule, takeFeedback, createRuleManager, createRuleMemory, flagOf } from '@automataframework/core'
import { completeGoal, finalDone, goalStatus, openGoals, registerGoalActions } from '../../../src/entries/goals.ts'
import { kinds as coreKinds } from '../../lib/kinds.ts'
import { checkReplay } from '../../../../core/tests/lib/replay.ts'

const file = coreKinds.goals.parse({
  format: 1,
  id: 'town',
  kind: 'goals',
  goals: [
    { id: 'bread', words: 'buyBread' },
    { id: 'cat', words: 'feedCat', optional: true },
    { id: 'baker', words: 'helpBaker', needs: ['bread'], closes: ['miller'] },
    { id: 'miller', words: 'helpMiller', needs: ['bread'], closes: ['baker'] },
    { id: 'festival', words: 'festival', needs: ['cat'], needsAny: ['baker', 'miller'], final: true },
  ],
})

test('A17: completing a branch closes its rival and the optional goal cannot block the final goal', () => {
  const simulation = testSimulation()
  const memory = createRuleMemory()
  const open = () => openGoals(file, memory).map((goal) => goal.id)
  expect(open()).toEqual(['bread', 'cat'])
  expect(goalStatus(file, memory, 'baker')).toBe('locked')
  expect(completeGoal(simulation, file, memory, 'baker')).toBe(false)
  expect(completeGoal(simulation, file, memory, 'bread')).toBe(true)
  expect(open()).toEqual(['cat', 'baker', 'miller'])
  expect(completeGoal(simulation, file, memory, 'baker')).toBe(true)
  expect(completeGoal(simulation, file, memory, 'baker')).toBe(false)
  expect(completeGoal(simulation, file, memory, 'miller')).toBe(false)
  expect(flagOf(memory, 'goal.baker.done')).toBe(true)
  expect(flagOf(memory, 'goal.miller.closed')).toBe(true)
  expect(open()).toEqual(['cat', 'festival'])
  expect(finalDone(file, memory)).toBe(false)
  expect(completeGoal(simulation, file, memory, 'festival')).toBe(true)
  expect(finalDone(file, memory)).toBe(true)
  expect(open()).toEqual(['cat'])
})

const rule = (id: string, goal = id): WrittenRule => ({
  id,
  trigger: id,
  when: [],
  // oxlint-disable-next-line no-thenable -- rule actions
  then: [{ type: 'custom', name: 'goals.complete', params: { id: goal } }],
})

test('A18: goals completed by rules retain their statuses and hash through a mid-chain save and replay', () => {
  const rules = createRuleManager()
  registerGoalActions(rules, file)
  rules.registerTrigger('bad')
  expect(() => rules.addRule(rule('bad', ''))).toThrow()
  const chain = ['bread', 'miller', 'festival']
  for (const id of chain) {
    rules.registerTrigger(id)
    rules.addRule(rule(id))
  }
  const memory = checkReplay(
    {
      init: createRuleMemory,
      update(state, _inputs, simulation) {
        const id = chain[state.tick]
        if (id) rules.fire(simulation, state.game, id, { tick: state.tick })
        return state
      },
    },
    2,
    3,
    (loaded) => {
      expect(file.goals.map(({ id }) => goalStatus(file, loaded, id))).toEqual([
        'done',
        'open',
        'closed',
        'done',
        'open',
      ])
      expect(finalDone(file, loaded)).toBe(false)
    },
  )
  expect(finalDone(file, memory)).toBe(true)
})

test('goal files reject duplicate ids, two final goals, dangling links and cycles but allow mutual closure', () => {
  const one = { id: 'one', words: 'name', final: true }
  const accepts = (...goals: unknown[]) => coreKinds.goals.safeParse({ ...file, goals }).success
  expect(accepts(one, { ...one, final: false })).toBe(false)
  expect(accepts(one, { ...one, id: 'two' })).toBe(false)
  for (const field of ['needs', 'needsAny', 'closes']) expect(accepts({ ...one, [field]: ['missing'] })).toBe(false)
  expect(accepts({ ...one, needs: ['one'] })).toBe(false)
  expect(accepts({ ...one, extra: true })).toBe(false)
  expect(accepts(...file.goals)).toBe(true)
})

test('a long dependency chain reports the closing reference without overflowing the call stack', () => {
  const goals = Array.from({ length: 6000 }, (_, index) => ({
    id: String(index),
    words: 'bread',
    needs: [String(index === 5999 ? 0 : index + 1)],
  }))
  const checked = coreKinds.goals.safeParse({ ...file, goals })
  expect(checked.error?.issues[0]?.path).toEqual(['goals', 5999, 'needs', 0])
})

test('HUD: goals sends one event for a real change', () => {
  const simulation = testSimulation()
  takeFeedback(simulation)
  const memory = createRuleMemory()
  completeGoal(simulation, file, memory, 'cat')
  expect(takeFeedback(simulation)).toEqual([])
  completeGoal(simulation, file, memory, 'bread')
  expect(takeFeedback(simulation)).toEqual([{ type: 'hud', name: 'goal.changed' }])
})

test('an objective can open a locked goal, close it, and mark it done', () => {
  const rules = createRuleManager()
  registerGoalActions(rules, file)
  const simulation = testSimulation()
  const memory = createRuleMemory()
  for (const status of ['open', 'closed', 'done'] as const) {
    rules.run(simulation, memory, [{ type: 'custom', name: 'objective', params: { goal: 'baker', status } }], {
      tick: 0,
    })
    expect(goalStatus(file, memory, 'baker')).toBe(status)
  }
})
