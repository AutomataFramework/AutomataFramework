import type { Extension } from '@automataframework/core'
import { placeProblems, placesSchema } from '../levels/schema.ts'
import { actions } from '../levels/actions.ts'
import { check } from '../levels/check.ts'
export { placesSchema } from '../levels/schema.ts'
export type { PlacesFile, SignThing } from '../levels/schema.ts'
export * from '../levels/levels.ts'
export const levels: Extension = {
  check,
  name: 'levels',
  prefixes: ['levels.', 'signs.'],
  needs: ['life'],
  links: [placeProblems],
  kinds: { places: placesSchema },
  actions,
}
