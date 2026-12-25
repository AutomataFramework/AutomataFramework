import type { Geometry3D } from '../geometry/batches.ts'
import type { Rig3D } from '../rig/rig.ts'
import { z } from 'zod'
const number = z.number()
const joint = z.int().nonnegative()
const weight = number.min(0).max(1)
const triple = z.tuple([number, number, number])
export const particle = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('spring'),
    region: z.enum(['hair', 'hem', 'soft']),
    parent: z.int().min(-1),
    pinned: z.boolean(),
    position: triple,
    joints: z.tuple([joint, joint, joint, joint]),
    weights: z.tuple([weight, weight, weight, weight]),
  }),
  z.object({ kind: z.literal('flexion'), joint, direction: triple, gain: number.nonnegative() }),
])
export type FigureCloth3D = {
  particles: z.infer<typeof particle>[]
  rig: Rig3D
  order: number[]
  attributes: Float32Array
}
const cloth = Symbol('figure cloth')
export function bindCloth3D(geometry: Geometry3D, value: FigureCloth3D) {
  Object.defineProperty(geometry, cloth, { value, configurable: true })
}
export function figureCloth3D(geometry: Geometry3D) {
  return (geometry as { [cloth]?: FigureCloth3D })[cloth]
}
