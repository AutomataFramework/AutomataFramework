import { selectRows, splatIndices } from '../splats/rows.ts'
import type { Geometry } from '../../geometry/batches.ts'
import type { Rig } from '../../rig/rig.ts'
import { z } from 'zod'
const number = z.number()
const joint = z.int().nonnegative()
const weight = number.min(0).max(1)
const triple = z.tuple([number, number, number])
export const jointCollider = z.object({
  shape: z.literal('capsule'),
  joint,
  radius: number.positive(),
  offset3D: triple,
  tail3D: triple,
})
/** A bind-pose capsule in model space, attached to a rig joint. */
export type JointCollider = z.infer<typeof jointCollider>
export const particle = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('spring'),
    panel: z.string().min(1).optional(),
    region: z.enum(['hair', 'hem', 'soft']),
    parent: z.int().min(-1),
    pinned: z.boolean(),
    position: triple,
    joints: z.tuple([joint, joint, joint, joint]),
    weights: z.tuple([weight, weight, weight, weight]),
  }),
  z.object({ kind: z.literal('flexion'), joint, direction: triple, gain: number.nonnegative() }),
])
/** Stores the particles and rig used to animate cloth. */
export type FigureCloth = {
  readonly colliders?: readonly JointCollider[]
  particles: z.infer<typeof particle>[]
  rig: Rig
  order: number[]
  attributes: Float32Array
}
const cloth = Symbol('figure cloth')
export function bindCloth(geometry: Geometry, value: FigureCloth) {
  Object.defineProperty(geometry, cloth, { value, configurable: true })
}
/**
 * Looks up cloth data attached to geometry.
 * @param geometry - Geometry carrying the cloth binding.
 */
export function figureCloth(geometry: Geometry) {
  const value = (geometry as { [cloth]?: FigureCloth })[cloth]
  const indices = splatIndices.get(geometry)
  if (!value || !indices || Object.hasOwn(geometry, cloth)) return value
  const part = { ...value, attributes: selectRows(value.attributes, indices, 8) }
  bindCloth(geometry, part)
  return part
}
