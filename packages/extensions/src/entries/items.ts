import type { Extension } from '@automataframework/core'
import { itemsSchema } from '../items/items.ts'
import { actions } from '../items/actions.ts'
import { tab } from '../lib/tab.ts'
import { check } from '../items/check.ts'
export * from '../items/items.ts'
/** Registers inventory content and item actions. */
export const items: Extension = {
  check,
  name: 'items',
  shows: { on: ['use'] },
  prefixes: ['items.', 'equipment.'],
  facts: ['equip.'],
  kinds: { items: itemsSchema },
  actions,
  tabs: {
    inventory: tab('inventory', 'items'),
    equipment: tab('equipment', 'items'),
  },
}
