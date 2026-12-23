import type { Extension } from '@automataframework/core'
import { mapSchema } from '../maps/schema.ts'
import { actions } from '../maps/actions.ts'
import { z } from 'zod'
import { tab, id } from '../lib/tab.ts'
import { check } from '../maps/check.ts'
export * from '../maps/schema.ts'
export * from '../maps/maps.ts'
export const maps: Extension = {
  check,
  name: 'maps',
  shows: { on: ['discover'] },
  prefixes: ['map.'],
  needs: ['levels', 'life'],
  facts: ['map.'],
  kinds: { map: mapSchema },
  actions,
  tabs: { map: tab('map') },
  hudItems: { minimap: z.looseObject({ type: z.literal('minimap'), map: id }) },
}
