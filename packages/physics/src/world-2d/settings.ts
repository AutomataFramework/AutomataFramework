import {
  type ContentKind,
  kind,
  field,
  fileUid,
  contentValue,
  uniqueIds,
  withIds,
  changeFields,
  type DeepReadonly,
} from '@automataframework/core'
import { z } from 'zod'
import { movementKind2D, characterController2D } from './movement.ts'
import { bodyFields, shapeFields, validMotion, motionIssue, layers } from '../shared/fields.ts'

const vector = z.strictObject({ x: z.number(), y: z.number() })
/** Validates 2D physics configuration. */
export const physicsSchema2D = z.strictObject({
  format: field(z.literal(1).default(1), { label: 'Format', control: 'hidden' }),
  id: field(z.string().min(1).default('physics'), { label: 'Id' }),
  uid: fileUid,
  kind: field(z.literal('physics2D').default('physics2D'), { label: 'Kind', control: 'hidden' }),
  pixelsPerMetre: field(z.number().positive().default(16), { label: 'Pixels per metre', unit: 'pixel' }),
  gravity2D: field(vector.optional(), { label: 'Gravity', unit: 'pixelPerSecondSquared', control: 'vector2D' }),
  layers,
})
/** Configures a planar physics world. */
export type PhysicsSettings2D = z.input<typeof physicsSchema2D>
const physicsKind2D: ContentKind<z.output<typeof physicsSchema2D>> = kind({
  name: 'physics2D',
  format: 1,
  path: 'config/{id}.json',
  schema: physicsSchema2D,
})
/** Groups content definitions for 2D physics. */
export const physicsKinds2D = Object.freeze({ physics2D: physicsKind2D, movement2D: movementKind2D })
/**
 * Reads and validates 2D world settings.
 * @param data - Physics configuration.
 */
export function physics2D(data: unknown) {
  const value = contentValue(physicsKind2D, data)
  return { ...value, gravity2D: value.gravity2D ?? { x: 0, y: 9.81 * value.pixelsPerMetre } }
}

const positive = z.number().positive()
const properties = Object.freeze({
  ...shapeFields,
  position2D: field(vector.optional(), { label: 'Position', unit: 'pixel', control: 'vector2D' }),
  rotation: field(z.number().optional(), { label: 'Rotation', unit: 'degree', control: 'angle' }),
  density: field(positive.optional(), { label: 'Density', unitless: 'Kilograms in a square metre' }),
  oneWay: field(z.boolean().optional(), { label: 'One-way floor' }),
})
const radius = field(positive, { label: 'Radius', unit: 'pixel' })
const form = <Name extends string>(name: Name) => field(z.literal(name), { label: 'Shape' })
/** Validates a planar collision shape. */
export const shapeSchema2D = z
  .discriminatedUnion('shape', [
    z.strictObject({
      ...properties,
      shape: form('box'),
      size2D: field(z.strictObject({ x: positive, y: positive }), {
        label: 'Size',
        unit: 'pixel',
        control: 'vector2D',
      }),
    }),
    z.strictObject({ ...properties, shape: form('circle'), radius }),
    z.strictObject({
      ...properties,
      shape: form('capsule'),
      radius,
      height: field(positive, { label: 'Height', unit: 'pixel' }),
    }),
    z.strictObject({
      ...properties,
      shape: form('hull'),
      points2D: field(z.array(vector).min(3).max(64), { label: 'Points', unit: 'pixel', control: 'polygon2D' }),
    }),
  ])
  .refine(
    (shape) => shape.shape !== 'capsule' || shape.height >= 2 * shape.radius,
    'Make the capsule at least as tall as its diameter',
  )

const damping = (label: string) => field(z.number().nonnegative().optional(), { label, unit: 'perSecond' })
/** Validates a planar rigid body definition. */
export const bodySchema2D = z
  .strictObject({
    ...bodyFields,
    shapes: z.array(shapeSchema2D).min(1).superRefine(uniqueIds),
    velocity2D: field(vector.optional(), { label: 'First speed', unit: 'pixelPerSecond', control: 'vector2D' }),
    linearDamping: damping('Linear damping'),
    angularDamping: damping('Angular damping'),
  })
  .refine(validMotion, { ...motionIssue })
/** Specifies a planar body's motion and colliders. */
export type BodyDescription2D = DeepReadonly<z.input<typeof bodySchema2D>>
/** Defines geometry for a planar collider. */
export type ShapeDescription2D = DeepReadonly<z.input<typeof shapeSchema2D>>
/** Lists the physics components accepted in 2D scenes. */
export const physicsComponents2D = Object.freeze({ body2D: bodySchema2D, characterController2D })
const nameShapes = changeFields({ shapes: withIds('shape') })
export const readBody2D = (data: unknown) => bodySchema2D.parse(nameShapes(data))
