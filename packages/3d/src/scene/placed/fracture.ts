import { field } from '@automataframework/core'
import { z } from 'zod'
import { id } from '../../materials/colour.ts'

/** Settings for cutting a convex scene object during the environment build. */
export const fracture = z.strictObject({
  cells: field(z.int().min(4).max(64), { label: 'Pieces', unit: 'count' }),
  seed: field(z.int().min(0).max(2147483647), { label: 'Seed', unitless: 'Any whole number' }),
  inside: field(id, { label: 'Material inside', reference: 'material3D', control: 'reference' }),
})
