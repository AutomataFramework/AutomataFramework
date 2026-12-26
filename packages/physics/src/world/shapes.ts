import { bodyFields, shapeFields, validMotion, motionIssue } from '../shared/fields.ts'
import { z } from 'zod'
import { changeFields, field, uniqueIds, withIds } from '@automataframework/core'

const positive = z.number().positive()
const vector = z.strictObject({ x: z.number(), y: z.number(), z: z.number() })
const properties = Object.freeze({
  ...shapeFields,
  position3D: field(vector.optional(), { label: 'Position', unit: 'metre', control: 'vector3D' }),
  rotation3D: field(vector.extend({ w: z.number() }).optional(), {
    label: 'Rotation',
    unitless: 'A quaternion of length 1',
    control: 'rotation3D',
  }),
  density: field(positive.optional(), { label: 'Density', unitless: 'Kilograms in a cubic metre' }),
})
const form = <Name extends string>(name: Name) => field(z.literal(name), { label: 'Shape' })
const radius = field(positive, { label: 'Radius', unit: 'metre' })
const height = field(positive, { label: 'Height', unit: 'metre' })
export const shapeSchema3D = z
  .discriminatedUnion(
    'shape',
    [
      z.strictObject({
        ...properties,
        shape: form('box'),
        size3D: field(z.strictObject({ x: positive, y: positive, z: positive }), {
          label: 'Size',
          unit: 'metre',
          control: 'vector3D',
        }),
      }),
      z.strictObject({ ...properties, shape: form('sphere'), radius }),
      z.strictObject({ ...properties, shape: form('capsule'), radius, height }),
      z.strictObject({ ...properties, shape: form('cylinder'), radius, height }),
      z.strictObject({
        ...properties,
        shape: form('mesh'),
        model: field(z.string().min(1), { label: 'Model', reference: 'model3D' }),
      }),
      z.strictObject({
        ...properties,
        shape: form('hull'),
        points3D: field(z.array(vector).min(4).max(64), { label: 'Points', unit: 'metre', control: 'vector3D' }),
      }),
    ],
    { error: 'Use a box, sphere, capsule, cylinder, mesh or hull' },
  )
  .refine(
    (shape) => shape.shape !== 'capsule' || shape.height >= 2 * shape.radius,
    'Make the capsule at least as tall as its diameter',
  )

export const bodySchema3D = z
  .strictObject({
    ...bodyFields,
    shapes: z.array(shapeSchema3D).min(1, 'Add at least one shape to the body').superRefine(uniqueIds),
    velocity3D: field(vector.optional(), { label: 'First speed', unit: 'metrePerSecond', control: 'vector3D' }),
  })
  .refine(validMotion, { ...motionIssue })
  .superRefine((body, context) => {
    if (body.type === 'static') return
    body.shapes.forEach((shape, index) => {
      if (shape.shape === 'mesh')
        context.addIssue({
          code: 'custom',
          path: ['shapes', index, 'shape'],
          message: 'Use mesh only on static bodies or choose a hull for a moving body',
        })
    })
  })
const nameShapes = changeFields({ shapes: withIds('shape') })
/** Checks a body written in code, whose shapes may have no ids. */
export const readBody3D = (body: unknown) => bodySchema3D.parse(nameShapes(body))
export type BodyDescription3D = z.input<typeof bodySchema3D>
export type ShapeDescription3D = z.input<typeof shapeSchema3D>

// Older scenes and partial prefab overrides use the original Rapier names.
function upgradeBodyType(value: unknown) {
  return value === 'fixed' ? 'static' : value === 'dynamic' ? 'rigidbody' : value
}
export const physicsComponents3D = Object.freeze({
  body3D: bodySchema3D.safeExtend({
    type: field(
      z.preprocess((value: z.infer<typeof bodyFields.type>) => upgradeBodyType(value), bodyFields.type),
      { label: 'Type' },
    ),
  }),
  region3D: z.strictObject({ layer: properties.layer, mask: properties.mask }),
})
