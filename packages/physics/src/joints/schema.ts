import { z } from 'zod'
import type { Vector3D } from '@automataframework/core'
import type { ShapeDescription3D } from '../world/shapes.ts'

const bodyId = z.string().min(1)
const degrees = z.number()
const position = z.strictObject({ x: z.number(), y: z.number(), z: z.number() })
const ends = Object.freeze({ from: bodyId, to: bodyId, anchorFrom3D: position, anchorTo3D: position })

/** Validates local joint anchors and hinge stops in degrees. */
export const jointSchema3D = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('ball'), ...ends }),
  z.strictObject({
    type: z.literal('hinge'),
    ...ends,
    axis3D: position,
    limits: z.strictObject({ min: degrees, max: degrees }).optional(),
  }),
  z.strictObject({ type: z.literal('fixed'), ...ends }),
])
/** Connects two named bodies at points in their local frames. */
export type JointDescription3D = z.input<typeof jointSchema3D>
/** Identifies a joint in one physics world. */
export type JointHandle3D = number
/** Describes how a bone moves relative to its parent. */
export type RagdollJoint3D =
  | { readonly type: 'ball' }
  | {
      readonly type: 'hinge'
      readonly axis3D: Vector3D
      readonly limits?: { readonly min: number; readonly max: number }
    }
  | { readonly type: 'fixed' }
/** Gives one simulated bone its collider and mass in kilograms. */
export type RagdollBone3D = {
  readonly bone: string
  readonly parent?: string
  readonly shape: ShapeDescription3D
  readonly mass: number
  readonly joint?: RagdollJoint3D
}
