import type { Extension } from '@automataframework/core'
import { itemsSchema } from '../features/items/items.ts'
import { actions } from '../features/items/actions.ts'
import { tab } from '../lib/tab.ts'
import { check } from '../features/items/check.ts'
export * from '../features/items/items.ts'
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
