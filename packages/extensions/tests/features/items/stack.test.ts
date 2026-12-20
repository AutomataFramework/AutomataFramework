import { expect, test } from 'bun:test'
import { addItem, itemCountOf, createRuleMemory } from '@automataframework/core'
import { itemsSchema, giveItem, takeItem } from '../../../src/entries/items.ts'
test('B10: a stack accepts only the remaining space and taking too many changes nothing', () => {
  const file = itemsSchema.parse({
    format: 1,
    id: 'pack',
    kind: 'items',
    kinds: [{ id: 'food', label: 'food' }],
    items: [{ id: 'apple', name: 'apple', icon: 'apple', kind: 'food', stack: 9 }],
  })
  const memory = createRuleMemory()
  addItem(memory, 'apple', 8)
  expect(giveItem(file, memory, 'apple', 3)).toBe(1)
  expect(itemCountOf(memory, 'apple')).toBe(9)
  expect(takeItem(file, memory, 'apple', 8)).toBe(true)
  expect(takeItem(file, memory, 'apple', 2)).toBe(false)
  expect(itemCountOf(memory, 'apple')).toBe(1)
})
