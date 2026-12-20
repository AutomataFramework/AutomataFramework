import type { Extension } from '@automataframework/core'
import { compassItem, mapLinks } from './schema.ts'
export * from './compass.ts'
export { compassItem }
export const compass: Extension = {
  name: 'compass',
  needs: ['goals'],
  shows: { on: ['compass.turned'] },
  hudItems: { compass: compassItem },
  links: [mapLinks],
}
