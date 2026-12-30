import { field } from '@automataframework/core'
import { z } from 'zod'

export const pixelSchema = z.strictObject({
  fit: field(z.enum(['nearest', 'whole', 'sharp']), { label: 'Scale' }),
  snap: field(z.boolean().default(false), { label: 'Snap vertices to the grid' }),
  warp: field(z.number().min(0).max(1).default(0), { label: 'Texture warp', unit: 'share' }),
})
