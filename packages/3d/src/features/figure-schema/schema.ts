import { z } from 'zod'

const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
const name = z.string().min(1)
const density = z.number().min(1).max(16)
const schema = z.strictObject({
  format: z.literal(1),
  id,
  kind: z.literal('figure3D'),
  model: id,
  surface: z.enum(['mesh', 'splat']).default('mesh'),
  rig: z
    .strictObject({ names: z.enum(['humanoid', 'own']).default('humanoid'), joints: z.record(name, name).optional() })
    .prefault({}),
  clips: z
    .array(z.strictObject({ name, clip: name, model: id.optional(), loop: z.boolean().default(true) }))
    .optional(),
  bake: z
    .strictObject({
      interpolateBindings: z.boolean().optional(),
      seed: z.int().default(1),
      count: z.int().min(100).max(262144).default(20000),
      density: z.strictObject({ face: density.default(4), hands: density.default(3) }).prefault({}),
    })
    .prefault({}),
})
export type FigureFile3D = z.output<typeof schema>
const checked = z.unknown().transform((data, context): FigureFile3D => {
  const result = schema.safeParse(data)
  if (result.success) return result.data
  for (const issue of result.error.issues) {
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys)
        context.addIssue({
          code: 'custom',
          path: [...issue.path, key],
          message: `A figure has no field named "${key}".`,
          params: { sentence: true, fix: 'Remove that field.' },
        })
    } else context.addIssue({ ...issue })
  }
  return z.NEVER
})
export const figureKinds3D = { figure3D: checked }
export function figure3D(data: z.input<typeof schema>): FigureFile3D {
  return checked.parse(data)
}
