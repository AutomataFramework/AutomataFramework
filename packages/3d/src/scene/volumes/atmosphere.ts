import { field } from '@automataframework/core'
import { z } from 'zod'
import { id } from '../../materials/colour.ts'
import { vector as position } from '../../prefabs/shapes.ts'

/** Local atmosphere with box half extents or sphere radius x. Fade runs inward from the boundary. */
export const atmosphereVolume = z.strictObject({
  shape: field(z.enum(['box', 'sphere']), { label: 'Shape' }),
  size3D: field(position, { label: 'Size', unit: 'metre', control: 'vector3D' }),
  atmosphere: field(id, { label: 'Atmosphere', reference: 'atmosphere3D', control: 'reference' }),
  groups: field(z.array(z.enum(['sky', 'fog', 'clouds', 'gains', 'grade', 'environment'])).min(1), { label: 'Groups' }),
  weight: field(z.number().min(0).max(1).default(1), { label: 'Weight', unit: 'share' }),
  fade: field(z.number().min(0).max(64).default(2), { label: 'Fade', unit: 'metre' }),
  priority: field(z.int().min(0).max(255).default(0), { label: 'Priority', unitless: 'Higher blends last' }),
})
/** Selected atmosphere groups and their influence in a scene volume. */
export type AtmosphereVolume = z.infer<typeof atmosphereVolume>
