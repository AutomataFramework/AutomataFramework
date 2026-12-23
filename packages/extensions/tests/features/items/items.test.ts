import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test, spyOn } from 'bun:test'
import {
  takeFeedback,
  createRuleManager,
  createRuleMemory,
  itemCountOf,
  qualityOf,
  setQuality,
} from '@automataframework/core'
import {
  equip,
  equipChange,
  equippedIn,
  giveItem,
  heldItems,
  itemsProblems,
  registerItemActions,
  unequip,
  useItem,
} from '../../../src/entries/items.ts'
import { pack } from '../../lib/inventory.ts'

const options = { player: 1, tick: 4 }
test('B11: using a held apple fires once and spends one, a tool equips and a coin does nothing', () => {
  const simulation = testSimulation()
  const memory = createRuleMemory()
  const manager = createRuleManager()
  registerItemActions(manager, pack)
  manager.addRule({
    id: 'eat',
    trigger: 'item.apple',
    when: [],
    repeat: 'always',
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [{ type: 'addQuality', name: 'health', by: 3 }],
  })
  const use = (id: string) => manager.command(simulation, memory, { name: 'items.use', params: { id } }, options)
  for (const id of ['axe', 'coin', 'apple']) giveItem(pack, memory, id)
  expect(heldItems(pack, memory).map((one) => one.item.id)).toEqual(['apple', 'coin', 'axe'])
  expect(heldItems(pack, memory, 'tool').map((one) => one.item.id)).toEqual(['axe'])
  use('apple')
  use('apple')
  expect(qualityOf(memory, 'health')).toBe(3)
  expect(itemCountOf(memory, 'apple')).toBe(0)
  use('axe')
  expect(equippedIn(pack, memory, 'hand')?.id).toBe('axe')
  const before = structuredClone(memory)
  use('coin')
  expect(useItem(simulation, pack, memory, 'missing')).toBe('nothing')
  expect(memory).toEqual(before)
})

test('B12: the stat preview matches the swap and removing the last copy restores base stats', () => {
  const simulation = testSimulation()
  const memory = createRuleMemory()
  setQuality(memory, 'stat.attack', 5)
  expect(equip(pack, memory, 'axe')).toBe(false)
  giveItem(pack, memory, 'axe')
  giveItem(pack, memory, 'pick')
  expect(equip(pack, memory, 'axe')).toBe(true)
  equip(pack, memory, 'axe')
  expect(qualityOf(memory, 'stat.attack')).toBe(7)
  const before = structuredClone(memory)
  expect(equipChange(pack, memory, 'pick')).toEqual({ attack: 1, warmth: 1 })
  expect(memory).toEqual(before)
  equip(pack, memory, 'pick')
  expect(equippedIn(pack, memory, 'hand')?.id).toBe('pick')
  expect(qualityOf(memory, 'stat.attack')).toBe(8)
  expect(qualityOf(memory, 'stat.warmth')).toBe(0)
  expect(unequip(pack, memory, 'hand')).toBe(true)
  expect(qualityOf(memory, 'stat.attack')).toBe(5)
  expect(unequip(pack, memory, 'hand')).toBe(false)
  const manager = createRuleManager()
  registerItemActions(manager, pack)
  manager.command(simulation, memory, { name: 'equipment.equip', params: { id: 'axe' } }, options)
  expect(qualityOf(memory, 'stat.attack')).toBe(7)
  manager.command(simulation, memory, { name: 'items.drop', params: { id: 'axe' } }, options)
  expect(equippedIn(pack, memory, 'hand')).toBeUndefined()
  expect(qualityOf(memory, 'stat.attack')).toBe(5)
})

test('the give and take rules respect stacks and cannot be sent by a player', () => {
  const simulation = testSimulation()
  const manager = createRuleManager()
  registerItemActions(manager, pack)
  const memory = createRuleMemory()
  manager.registerTrigger('start')
  manager.addRule({
    id: 'grant',
    trigger: 'start',
    when: [],
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [
      { type: 'custom', name: 'items.give', params: { id: 'apple', count: 20 } },
      { type: 'custom', name: 'items.take', params: { id: 'apple', count: 3 } },
    ],
  })
  manager.fire(simulation, memory, 'start', options)
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    for (const name of ['items.take', 'items.give'])
      expect(manager.command(simulation, memory, { name, params: { id: 'apple' } }, options)).toBe(false)
    expect(
      manager.command(simulation, memory, { name: 'items.drop', params: { id: 'apple', count: -1 } }, options),
    ).toBe(false)
  } finally {
    warn.mockRestore()
  }
  expect(itemCountOf(memory, 'apple')).toBe(6)
})

test('item registration rejects unknown kinds and stats, duplicate labels and fractional bonuses', () => {
  const item = pack.items[0]!
  for (const change of [{ kind: 'missing' }, { stats: { other: 1 } }, { stats: { attack: 1.5 } }]) {
    const file = { ...pack, items: [{ ...item, ...change }] }
    expect(itemsProblems(file)).toHaveLength(1)
    expect(() => registerItemActions(createRuleManager(), file)).toThrow()
  }
  expect(itemsProblems({ ...pack, kinds: [...pack.kinds, ...pack.kinds] })).toHaveLength(2)
})

test('a malformed item list reports its path even when checking icons', () => {
  const file = { ...pack, items: [null] } as unknown as typeof pack
  expect(itemsProblems(file, new Set()).map((issue) => issue.path)).toEqual([['items', 0]])
})

test('HUD: items sends one event for a real change', () => {
  const simulation = testSimulation()
  takeFeedback(simulation)
  const memory = createRuleMemory()
  giveItem(pack, memory, 'apple')
  useItem(simulation, pack, memory, 'apple')
  useItem(simulation, pack, memory, 'apple')
  expect(takeFeedback(simulation)).toEqual([{ type: 'hud', name: 'use' }])
})
