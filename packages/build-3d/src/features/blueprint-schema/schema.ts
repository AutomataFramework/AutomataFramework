import { z } from 'zod'
import { shapes3D } from '../kit-primitives/geometry.ts'
const name = z
  .string()
  .regex(/^[a-zA-Z_]\w*$/)
  .refine((value) => value !== 'span' && value !== '__proto__')
const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
const expression = z.union([z.number(), z.string().trim().min(1).max(1024)])
const triple = z.tuple([expression, expression, expression])
const parameter = z
  .strictObject({ min: z.number(), neutral: z.number(), max: z.number() })
  .refine(({ min, neutral, max }) => min <= neutral && neutral <= max, 'Put neutral within the parameter limits.')
const primitive = z
  .strictObject({
    kind: z.enum(shapes3D),
    material: id,
    tag: z.enum(['structural', 'detail']),
    size3D: triple,
    axis: z.enum(['x', 'y', 'z']).optional(),
    position3D: triple.optional(),
    count: expression.optional(),
    segments: expression.optional(),
    thickness: expression.optional(),
    profile: z.array(expression).min(2).max(64).optional(),
  })
  .superRefine((node, context) => {
    const options = {
      thickness: ['beveledBox', 'frame', 'panelWithHole', 'ring', 'tube'],
      profile: ['lathe'],
      segments: ['lathe', 'prism', 'ring', 'tube'],
      count: ['fasteners', 'louverBank'],
    }
    for (const key of Object.keys(options) as (keyof typeof options)[])
      if (node[key] !== undefined && !options[key].includes(node.kind))
        context.addIssue({ code: 'custom', path: [key], message: node.kind + ' does not take ' + key })
  })
const binding = z.strictObject({ kind: z.literal('let'), name, value: expression })
const use = z.strictObject({
  kind: z.literal('use'),
  kit: id,
  parameters: z.record(name, expression).optional(),
  position3D: triple.optional(),
})
type Expression = z.infer<typeof expression>
export type BlueprintNode3D =
  | z.infer<typeof primitive>
  | z.infer<typeof binding>
  | z.infer<typeof use>
  | { kind: 'if'; condition: Expression; body: BlueprintNode3D[]; else?: BlueprintNode3D[] | undefined }
  | { kind: 'repeat'; name: string; count: Expression; body: BlueprintNode3D[] }
  | { kind: 'forEach'; name: string; values: Expression[]; body: BlueprintNode3D[] }
const body: z.ZodType<BlueprintNode3D[]> = z.lazy(() =>
  z
    .array(
      z.discriminatedUnion('kind', [
        primitive,
        binding,
        use,
        z.strictObject({ kind: z.literal('if'), condition: expression, body, else: body.optional() }),
        z.strictObject({ kind: z.literal('repeat'), name, count: expression, body }),
        z.strictObject({ kind: z.literal('forEach'), name, values: z.array(expression).max(1024), body }),
      ]),
    )
    .max(4096),
)
export const blueprintSchema3D = z.strictObject({
  id,
  snaps: z.array(z.enum(['edge', 'opening', 'wall', 'corner', 'floor'])).optional(),
  parameters: z.record(name, parameter),
  body,
})
export type Blueprint3D = z.infer<typeof blueprintSchema3D>
