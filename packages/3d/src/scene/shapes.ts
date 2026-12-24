import { field } from '@automataframework/core'
import { z as zod } from 'zod'

export const id = zod.string().regex(/^[a-z][a-z0-9-]*$/)
export const vector = zod.strictObject({ x: zod.number(), y: zod.number(), z: zod.number() })
export const rotation = vector
  .extend({ w: zod.number() })
  .refine(
    ({ x, y, z, w }) => Math.abs(Math.sqrt(x * x + y * y + z * z + w * w) - 1) <= 0.001,
    'Use a rotation3D of length 1',
  )
export const scale = vector.refine(({ x, y, z }) => x !== 0 && y !== 0 && z !== 0, 'Use a nonzero scale3D on each axis')
export const region = zod.discriminatedUnion('shape', [
  zod.strictObject({
    shape: field(zod.literal('box'), { label: 'Shape' }),
    size3D: field(
      vector.refine(({ x, y, z }) => x > 0 && y > 0 && z > 0),
      { label: 'Size', unit: 'metre', control: 'vector3D' },
    ),
  }),
  zod.strictObject({
    shape: field(zod.literal('sphere'), { label: 'Shape' }),
    radius: field(zod.number().positive(), { label: 'Radius', unit: 'metre' }),
  }),
])
export const notes = {
  position3D: { label: 'Position', unit: 'metre', control: 'vector3D' },
  rotation3D: { label: 'Rotation', unitless: 'A quaternion of length 1', control: 'rotation3D' },
  scale3D: { label: 'Scale', unitless: 'Times its own size', control: 'vector3D' },
  visible: { label: 'Visible' },
  tags: { label: 'Tags' },
} as const
