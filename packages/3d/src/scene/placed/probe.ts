import { field } from '@automataframework/core'
import { z } from 'zod'
import { vector as position } from '../../prefabs/shapes.ts'

/** A baked reflection cube centred on the scene object. */
export const reflectionProbe = z.strictObject({
  size3D: field(position, { label: 'Box', unit: 'metre', control: 'vector3D' }),
  faces: field(z.literal([32, 64, 128]).default(64), { label: 'Face size', unit: 'pixel' }),
  parallax: field(z.enum(['box', 'none']).default('box'), { label: 'Parallax' }),
  priority: field(z.int().min(0).max(255).default(0), { label: 'Priority', unitless: 'Higher blends last' }),
})
