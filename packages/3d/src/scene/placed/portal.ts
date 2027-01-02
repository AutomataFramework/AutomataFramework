import { field } from '@automataframework/core'
import { z } from 'zod'

/** A sky sampling portal centred on the object's local XY plane. */
export const lightPortal = z.strictObject({
  size2D: field(z.tuple([z.number().positive(), z.number().positive()]), {
    label: 'Window size',
    unit: 'metre',
    control: 'vector2D',
  }),
})
