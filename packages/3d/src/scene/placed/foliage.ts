import { field } from '@automataframework/core'
import { z } from 'zod'
import { id } from '../../materials/colour.ts'

/** Places decorative plants on a sector floor. */
export const foliage = z.strictObject({
  model: field(id, { label: 'Model' }),
  density: field(z.number().min(0).max(64), { label: 'Density', unitless: 'Per square metre' }),
  seed: field(z.int().min(0).max(2147483647), { label: 'Seed', unitless: 'Any whole number' }),
  sway: field(z.number().min(0).max(1).default(0.5), { label: 'Sway', unit: 'share' }),
})
