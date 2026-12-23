import { z } from 'zod'

const positive = z.number().positive()
const vector = z.strictObject({ x: z.number(), y: z.number(), z: z.number() })
const properties = Object.freeze({
  position3D: vector.optional(),
  rotation3D: vector.extend({ w: z.number() }).optional(),
  layer: z.string().min(1).optional(),
  mask: z.array(z.string().min(1)).optional(),
  sensor: z.boolean().optional(),
  friction: z.number().nonnegative().optional(),
  bounce: z.number().nonnegative().optional(),
  density: positive.optional(),
  ground: z.string().min(1).optional(),
})
export const shapeSchema3D = z
  .discriminatedUnion(
    'shape',
    [
      z.strictObject({
        ...properties,
        shape: z.literal('box'),
        size3D: z.strictObject({ x: positive, y: positive, z: positive }),
      }),
      z.strictObject({ ...properties, shape: z.literal('sphere'), radius: positive }),
      z.strictObject({ ...properties, shape: z.literal('capsule'), radius: positive, height: positive }),
      z.strictObject({ ...properties, shape: z.literal('cylinder'), radius: positive, height: positive }),
      z.strictObject({ ...properties, shape: z.literal('mesh'), model: z.string().min(1) }),
      z.strictObject({ ...properties, shape: z.literal('hull'), points3D: z.array(vector).min(4).max(64) }),
    ],
    { error: 'Use a box, sphere, capsule, cylinder, mesh or hull' },
  )
  .refine(
    (shape) => shape.shape !== 'capsule' || shape.height >= 2 * shape.radius,
    'Make the capsule at least as tall as its diameter',
  )

export const bodySchema3D = z
  .strictObject({
    type: z.enum(['fixed', 'dynamic', 'kinematic']),
    shapes: z.array(shapeSchema3D).min(1, 'Add at least one shape to the body'),
    velocity3D: vector.optional(),
    lockRotation: z.boolean().optional(),
    gravityScale: z.number().optional(),
  })
  .superRefine((body, context) => {
    if (body.type === 'fixed') return
    body.shapes.forEach((shape, index) => {
      if (shape.shape === 'mesh')
        context.addIssue({
          code: 'custom',
          path: ['shapes', index, 'shape'],
          message: 'Use mesh only on fixed bodies or choose a hull for a moving body',
        })
    })
  })
export type BodyDescription3D = z.infer<typeof bodySchema3D>
export type ShapeDescription3D = z.infer<typeof shapeSchema3D>

export const physicsComponents3D = Object.freeze({
  body3D: bodySchema3D,
  region3D: z.strictObject({ layer: properties.layer, mask: properties.mask }),
})
