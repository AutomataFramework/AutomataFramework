import type { ScreenFilter } from '@automataframework/core'
import { lensFilter } from './aberration.ts'

/** Adds ghosts from bright scene highlights. Set strength from zero (the default) to one. */
export function lensFlareFilter(): ScreenFilter {
  return lensFilter('lensFlare')
}
