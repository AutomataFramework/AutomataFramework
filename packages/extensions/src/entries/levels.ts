import type { Extension } from '@automataframework/core'
import { placeProblems, placesSchema } from '../features/levels/schema.ts'
import { actions } from '../features/levels/actions.ts'
import { check } from '../features/levels/check.ts'
export { placesSchema } from '../features/levels/schema.ts'
export type { PlacesFile, SignThing } from '../features/levels/schema.ts'
export * from '../features/levels/levels.ts'
export const levels: Extension = {
  check,
  name: 'levels',
  prefixes: ['levels.', 'signs.'],
  needs: ['life'],
  links: [placeProblems],
  kinds: { places: placesSchema },
  actions,
}
