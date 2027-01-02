import { field } from '@automataframework/core'
import { z } from 'zod'

const extent = z.number().positive()
const share = z.number().min(0).max(1)

/** A flat reflector centred on the object's local XY plane, in metres. */
export const mirror = z.strictObject({
  size2D: field(z.tuple([extent, extent]), { label: 'Size', unit: 'metre', control: 'vector2D' }),
  strength: field(share.default(1), { label: 'Strength', unit: 'share' }),
  roughness: field(share.default(0), { label: 'Roughness', unit: 'share' }),
})
/** Dimensions, reflection strength and blur of a mirror or still water surface. */
export type Mirror = z.infer<typeof mirror>
