import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { addItem, createRuleManager, createRuleMemory, itemCountOf, qualityOf } from '@automataframework/core'
import { registerSkillActions, skillStatus, skillsProblems, unlockSkill } from '../../../src/entries/skills.ts'
import { skills } from '../../lib/inventory.ts'

test('B14: only an open skill can spend points and fire its trigger once', () => {
  const memory = createRuleMemory()
  const manager = createRuleManager()
  registerSkillActions(manager, skills)
  manager.addRule({
    id: 'learn',
    trigger: 'skill.reach',
    when: [],
    repeat: 'always',
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [{ type: 'addQuality', name: 'distance', by: 3 }],
  })
  const unlock = () =>
    manager.command(
      testSimulation(),
      memory,
      { name: 'skills.unlock', params: { id: 'reach' } },
      { player: 0, tick: 1 },
    )
  addItem(memory, 'point', 2)
  expect(skillStatus(skills, memory, 'reach')).toBe('locked')
  unlock()
  expect(itemCountOf(memory, 'point')).toBe(2)
  expect(unlockSkill(skills, memory, 'arm')).toBe(true)
  expect(skillStatus(skills, memory, 'reach')).toBe('open')
  const before = structuredClone(memory)
  unlock()
  expect(memory).toEqual(before)
  addItem(memory, 'point', 3)
  unlock()
  unlock()
  expect(itemCountOf(memory, 'point')).toBe(2)
  expect(qualityOf(memory, 'distance')).toBe(3)
  expect(skillStatus(skills, memory, 'reach')).toBe('unlocked')
})

test('the skill registry rejects missing points, unknown links and long cycles without recursion', () => {
  const manager = createRuleManager()
  expect(() => registerSkillActions(manager, skills, new Set(['coin']))).toThrow('point')
  expect(() => registerSkillActions(manager, { ...skills, nodes: [skills.nodes[1]!] })).toThrow('arm')
  const nodes = Array.from({ length: 6000 }, (_, column) => ({
    ...skills.nodes[0]!,
    id: String(column),
    at: { column, row: 0 },
    needs: [String((column + 1) % 6000)],
  }))
  expect(skillsProblems({ ...skills, nodes })[0]?.path).toEqual(['nodes', 5999, 'needs', 0])
})

test('a malformed skill tree reports its path even when checking icons', () => {
  const file = { ...skills, nodes: null } as unknown as typeof skills
  expect(skillsProblems(file, new Set(), new Set()).map((issue) => issue.path)).toEqual([['nodes']])
})
