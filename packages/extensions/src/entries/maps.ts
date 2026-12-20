import type { Extension } from '@automataframework/core'
import { mapSchema } from '../features/maps/schema.ts'
import { actions } from '../features/maps/actions.ts'
import { z } from 'zod'
import { tab, id } from '../lib/tab.ts'
import { check } from '../features/maps-check/check.ts'
export * from '../features/maps/schema.ts'
export * from '../features/maps/maps.ts'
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
