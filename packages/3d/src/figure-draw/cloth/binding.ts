import { attachment } from '../../geometry/attachment.ts'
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
export const hairCollider = z.union([jointCollider, z.object({ shape: z.literal('brim'), joint, offset3D: triple })])
const distance = number.nonnegative()
const direction = triple.refine((axis) => axis.some((value) => value !== 0))
/** Validates a spring or a joint flexion correction. */
export const clothParticleSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('spring'),
    panel: z.string().min(1).optional(),
    region: z.enum(['hair', 'hem', 'soft']),
    parent: z.int().min(-1),
    pinned: z.boolean(),
    depth: weight.optional(),
    normal: direction.optional(),
    cap: distance.optional(),
    cardCone: z.object({ axis: direction, sine: weight, travel: distance }).optional(),
    position: triple,
    joints: z.tuple([joint, joint, joint, joint]),
    weights: z.tuple([weight, weight, weight, weight]),
  }),
  z.object({ kind: z.literal('flexion'), joint, direction: triple, gain: number.nonnegative() }),
])
/** A spring or flexion node in a cloth lattice. */
export type ClothParticle = z.infer<typeof clothParticleSchema>
/** Stores the particles and rig used to animate cloth. */
export type FigureCloth = {
  readonly colliders?: readonly JointCollider[]
  readonly hairColliders?: readonly z.infer<typeof hairCollider>[]
  particles: ClothParticle[]
  rig: Rig
  order: number[]
  attributes: Float32Array
}
const cloth = Symbol('figure cloth')
export function bindCloth(geometry: Geometry, value: FigureCloth | undefined) {
  Object.defineProperty(geometry, cloth, { value, configurable: true })
}
const selected = attachment<Geometry, { source: FigureCloth; indices: number[]; part: FigureCloth }>()
/**
 * Looks up cloth data attached to geometry.
 * @param geometry - Geometry carrying the cloth binding.
 */
export function figureCloth(geometry: Geometry) {
  const value = (geometry as { [cloth]?: FigureCloth })[cloth]
  const indices = splatIndices.get(geometry)
  if (!value || !indices || Object.hasOwn(geometry, cloth)) return value
  const cached = selected.get(geometry)
  if (cached?.source === value && cached.indices === indices) return cached.part
  const part = { ...value, attributes: selectRows(value.attributes, indices, 8) }
  selected.set(geometry, { source: value, indices, part })
  return part
}
