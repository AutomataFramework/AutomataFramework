import { changeFields, envelope, field, kind, recordId, uniqueIds, withIds } from '@automataframework/core'
import { z } from 'zod'

/** Lists primitive shapes available to blueprint authors. */
export const shapes = [
  'box',
  'beveledBox',
  'frame',
  'panelWithHole',
  'lathe',
  'ring',
  'tube',
  'prism',
  'wedge',
  'louverBank',
  'fasteners',
] as const

const name = z
  .string()
  .regex(/^[a-zA-Z_]\w*$/)
  .refine((value) => value !== 'span' && value !== '__proto__')
const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
const expression = z.union([z.number(), z.string().min(1).max(1024).regex(/\S/)])
const triple = z.tuple([expression, expression, expression])
const units = 'In the units of the parameter'
const parameter = z
  .strictObject({
    min: field(z.number(), { label: 'Minimum', unitless: units }),
    neutral: field(z.number(), { label: 'Default', unitless: units }),
    max: field(z.number(), { label: 'Maximum', unitless: units }),
  })
  .refine(({ min, neutral, max }) => min <= neutral && neutral <= max, 'Put neutral within the parameter limits.')
const position3D = field(triple.optional(), { label: 'Position', unit: 'metre' })
const primitive = z
  .strictObject({
    id: recordId,
    kind: field(z.enum(shapes), { label: 'Shape' }),
    material: field(id, { label: 'Surface material' }),
    tag: field(z.enum(['structural', 'detail']), { label: 'Role' }),
    size3D: field(triple, { label: 'Size', unit: 'metre' }),
    axis: field(z.enum(['x', 'y', 'z']).optional(), { label: 'Axis' }),
    position3D,
    count: field(expression.optional(), { label: 'Copies', unit: 'count' }),
    segments: field(expression.optional(), { label: 'Segments', unit: 'count' }),
    thickness: field(expression.optional(), { label: 'Thickness', unit: 'metre' }),
    profile: field(z.array(expression).min(2).max(64).optional(), { label: 'Radius profile', unit: 'share' }),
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

const variable = field(name, { label: 'Local name' })
const binding = z.strictObject({
  id: recordId,
  kind: field(z.literal('let'), { label: 'Binding' }),
  name: variable,
  value: field(expression, { label: 'Value', unitless: 'Units depend on the expression' }),
})
const use = z.strictObject({
  id: recordId,
  kind: field(z.literal('use'), { label: 'Instance' }),
  kit: field(id, { label: 'Kit', reference: 'blueprint3D' }),
  parameters: field(z.record(name, expression).optional(), { label: 'Parameters', unitless: units }),
  position3D,
})

type Expression = z.infer<typeof expression>
/** Describes one construction step in a 3D blueprint. */
export type BlueprintNode =
  | z.infer<typeof primitive>
  | z.infer<typeof binding>
  | z.infer<typeof use>
  | { id: string; kind: 'if'; condition: Expression; body: BlueprintNode[]; else?: BlueprintNode[] | undefined }
  | { id: string; kind: 'repeat'; name: string; count: Expression; body: BlueprintNode[] }
  | { id: string; kind: 'forEach'; name: string; values: Expression[]; body: BlueprintNode[] }
const body: z.ZodType<BlueprintNode[]> = z
  .array(
    z.discriminatedUnion('kind', [
      primitive,
      binding,
      use,
      z.strictObject({
        id: recordId,
        kind: field(z.literal('if'), { label: 'Branch' }),
        condition: field(expression, { label: 'Condition', unitless: 'Zero is false' }),
        get body() {
          return body
        },
        get else() {
          return body.optional()
        },
      }),
      z.strictObject({
        id: recordId,
        kind: field(z.literal('repeat'), { label: 'Repeat' }),
        name: variable,
        count: field(expression, { label: 'Repetitions', unit: 'count' }),
        get body() {
          return body
        },
      }),
      z.strictObject({
        id: recordId,
        kind: field(z.literal('forEach'), { label: 'For each' }),
        name: variable,
        values: field(z.array(expression).max(1024), { label: 'Values', unitless: 'Units depend on the expression' }),
        get body() {
          return body
        },
      }),
    ]),
  )
  .max(4096)
  .superRefine(uniqueIds)

function nameNodes(list: unknown): unknown {
  return withIds('node', changeFields({ body: nameNodes, else: nameNodes }))(list)
}
const schema = z.strictObject({
  ...envelope('blueprint3D', 1, id),
  snaps: field(z.array(z.enum(['edge', 'opening', 'wall', 'corner', 'floor'])).optional(), { label: 'Snaps to' }),
  parameters: z.record(name, parameter),
  body,
})
/** Stores a validated kit blueprint and its construction steps. */
export type BlueprintFile = z.infer<typeof schema>
/** Reads and upgrades 3D kit blueprints. */
export const blueprint = kind({
  name: 'blueprint3D',
  format: 1,
  path: 'content/kits/{id}.json',
  schema,
  fromLegacy(file) {
    if (
      !z.util.isPlainObject(file) ||
      'format' in file ||
      'kind' in file ||
      typeof file.id !== 'string' ||
      !z.util.isObject(file.parameters) ||
      !Array.isArray(file.body)
    )
      return file
    return { format: 1, kind: 'blueprint3D', ...file, body: nameNodes(file.body) }
  },
})
