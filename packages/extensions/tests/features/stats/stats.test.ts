import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  addItem,
  createRuleManager,
  createRuleMemory,
  flagOf,
  setQuality,
  takePopupDetails,
} from '@automataframework/core'
import { earn, earned, registerStatActions, statCount, statsProblems, statsSchema } from '../../../src/entries/stats.ts'
import { checkReplay } from '../../../../core/tests/lib/replay.ts'

const file = statsSchema.parse({
  format: 1,
  kind: 'stats',
  id: 'book',
  counts: [
    { id: 'steps', label: 'walked', quality: 'distance' },
    { id: 'coins', label: 'money', item: 'coin' },
    { id: 'losses', label: 'lost', shows: 'game.life.deaths' },
  ],
  achievements: [{ id: 'first', name: 'firstLoaf', icon: 'bread', hidden: true }],
})
const notice = { word: 'achievementEarned', count: 1, icon: 'bread', fills: { name: 'firstLoaf' } }

test('B19: earning an achievement sets its flag and sends one notice per save', () => {
  const queueSimulation = testSimulation()

  const memory = createRuleMemory()
  expect(earn(queueSimulation, file, memory, 'missing')).toBe(false)
  expect(earned(file, memory, 'first')).toBe(false)
  expect(earn(queueSimulation, file, memory, 'first')).toBe(true)
  expect(flagOf(memory, 'achievement.first')).toBe(true)
  expect(takePopupDetails(queueSimulation)).toEqual([notice])
  expect(earn(queueSimulation, file, memory, 'first')).toBe(false)
  expect(takePopupDetails(queueSimulation)).toEqual([])
  const manager = createRuleManager()
  registerStatActions(manager, file)
  manager.registerTrigger('bake')
  manager.addRule({
    id: 'loaf',
    trigger: 'bake',
    repeat: 'always',
    when: [],
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [{ type: 'custom', name: 'stats.earn', params: { id: 'first' } }],
  })
  checkReplay(
    {
      init: createRuleMemory,
      update(state, _inputs, simulation) {
        manager.fire(simulation, state.game, 'bake', { tick: state.tick, player: 0 })
        return state
      },
    },
    2,
    5,
    (loaded) => expect(earned(file, loaded, 'first')).toBe(true),
    (from, _until, simulation) =>
      expect(takePopupDetails(simulation)).toEqual(from === 0 ? [{ ...notice, player: 0 }] : []),
  )
})

test('B20: counts read one fact and leave state paths for the shell', () => {
  const memory = createRuleMemory()
  addItem(memory, 'coin', 3)
  setQuality(memory, 'distance', 5)
  expect(statCount(file, memory, 'coins')).toBe(3)
  expect(statCount(file, memory, 'steps')).toBe(5)
  expect(statCount(file, memory, 'losses')).toBeNull()
  expect(statCount(file, memory, 'missing')).toBeNull()
  const bad = { ...file, counts: [{ id: 'bad', label: 'bad', quality: 'distance', item: 'coin' }] }
  expect(statsProblems(bad)[0]?.path).toEqual(['counts', 0])
  expect(() => registerStatActions(createRuleManager(), bad)).toThrow('exactly one')
  expect(() => registerStatActions(createRuleManager(), file, new Set())).toThrow('coin')
})
