import { field, sceneFields } from '@automataframework/core'
import { z } from 'zod'
import { id } from '../../materials/colour.ts'

/** A visible shaft along local -Y or a camera-facing glow. Add a light3D to illuminate surfaces. */
export const lightVolume = z.strictObject({
  shape: field(z.enum(['beam', 'cone', 'halo']), { label: 'Shape' }),
  length: field(z.number().positive().max(64), { label: 'Length', unit: 'metre' }),
  radius: field(z.number().positive().max(16), { label: 'Radius', unit: 'metre' }),
  colour: field(sceneFields.linear, { label: 'Colour', control: 'vector3D', unitless: 'Linear RGB' }),
  strength: field(z.number().min(0).max(16), { label: 'Strength', unitless: 'Brightness' }),
  soft: field(z.number().min(0).max(4).default(0.5), { label: 'Soft where it meets a surface', unit: 'metre' }),
  door: field(id.optional(), { label: 'Switched with door' }),
})
/** Presentation settings for a light volume on a scene object. */
export type LightVolume = z.infer<typeof lightVolume>
