import { field, sceneFields } from '@automataframework/core'
import { z } from 'zod'
import { vector as position } from '../../prefabs/shapes.ts'

const linearColour = sceneFields.linear
/** Defines local fog. Boxes use half extents, spheres use radius x and cones widen down local -Y to radius x at height y. */
export const fogVolume = z.strictObject({
  shape: field(z.enum(['box', 'sphere', 'cone']), { label: 'Shape' }),
  size3D: field(position, { label: 'Size', unit: 'metre', control: 'vector3D' }),
  density: field(z.number().min(0).max(8), { label: 'Density', unitless: 'Per metre' }),
  colour: field(linearColour.optional(), { label: 'Colour', control: 'vector3D', unitless: 'Linear RGB' }),
  edge: field(z.number().min(0).max(1).default(0.25), { label: 'Soft edge', unit: 'share' }),
  blend: field(z.enum(['add', 'replace']).default('add'), { label: 'Blend' }),
  priority: field(z.int().min(0).max(255).default(0), { label: 'Priority', unitless: 'Higher blends last' }),
})
/** Local extinction and colour in a scene object's coordinate system. */
export type FogVolume = z.infer<typeof fogVolume>
