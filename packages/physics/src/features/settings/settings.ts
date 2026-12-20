import { z } from 'zod'
import { layerNames } from '../layers/layers.ts'

export const physicsSchema3D = z.strictObject({
  format: z.literal(1).default(1),
  id: z.string().min(1).default('physics'),
  kind: z.literal('physics3D').default('physics3D'),
  gravity3D: z.strictObject({ x: z.number(), y: z.number(), z: z.number() }).optional(),
  layers: z
    .array(z.string().min(1))
    .default([])
    .transform(layerNames)
    .refine((names) => names.length <= 16, 'Use at most 16 physics layers including world.'),
})

export type PhysicsSettings3D = z.input<typeof physicsSchema3D>
export function physics3D(data: unknown) {
  const result = physicsSchema3D.safeParse(data)
  if (!result.success) throw new Error(result.error.issues[0]!.message)
  return result.data
}

export const physicsKinds3D = Object.freeze({ physics3D: physicsSchema3D })
