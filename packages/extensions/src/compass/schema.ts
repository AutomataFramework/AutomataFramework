import { field } from '@automataframework/core'
import { z } from 'zod'
import { id } from '../lib/tab.ts'

/** Validates a compass HUD item and links its optional map to a listed map file. */
export const compassItem = z.looseObject({
  type: field(z.literal('compass'), { label: 'Type' }),
  where: field(z.literal('top'), { label: 'Position' }),
  map: field(id.optional(), { label: 'Map', reference: 'map' }),
  plane: z
    .object({
      origin3D: field(z.object({ x: z.number(), y: z.number(), z: z.number() }), {
        label: 'Map origin',
        control: 'vector3D',
        unit: 'metre',
      }),
      scale: field(z.number().positive(), { label: 'Scale', unitless: 'Pixels per world unit' }),
    })
    .optional(),
})
