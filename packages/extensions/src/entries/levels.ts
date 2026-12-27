import type { Extension } from '@automataframework/core'
import { placesKind } from '../levels/schema.ts'
import { actions } from '../levels/actions.ts'
import { check } from '../levels/check.ts'
export { placesSchema } from '../levels/schema.ts'
export type { PlacesFile, SignThing } from '../levels/schema.ts'
export * from '../levels/levels.ts'
/** Adds level transitions, signs and place definitions. */
export const levels: Extension = {
  check,
  name: 'levels',
  prefixes: ['levels.', 'signs.'],
  needs: ['life'],
  kinds: { places: placesKind },
  actions,
}
