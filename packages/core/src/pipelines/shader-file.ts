import { z } from 'zod'
import { field, fieldUnits } from '../fields/field.ts'
import { envelope, recordId, uniqueIds } from '../fields/shapes.ts'
import { closestNames } from '../kinds/close-names.ts'
import { kind } from '../kinds/kind.ts'

const number = z.number()
const starts = {
  number,
  colour: z.string().regex(/^#[\da-fA-F]{6}$/),
  vector2D: z.tuple([number, number]),
  vector3D: z.tuple([number, number, number]),
  image: z.string().min(1),
}
const parameter = z
  .strictObject({
    id: recordId,
    label: field(z.string().min(1), { label: 'Label' }),
    type: field(z.enum(['number', 'colour', 'vector2D', 'vector3D', 'image']), { label: 'Type' }),
    unit: field(z.enum(fieldUnits).optional(), { label: 'Unit' }),
    start: field(z.union([number, z.string(), starts.vector2D, starts.vector3D]), {
      label: 'Initial value',
      unitless: 'Defined by the field',
    }),
    min: field(number.optional(), { label: 'Minimum', unitless: 'Defined by the field' }),
    max: field(number.optional(), { label: 'Maximum', unitless: 'Defined by the field' }),
    per: field(z.enum(['material', 'instance']).optional(), { label: 'Set per' }),
  })
  .superRefine(({ type, start, per, min, max }, context) => {
    const issue = (key: string, message: string) => context.addIssue({ code: 'custom', path: [key], message })
    if (!starts[type].safeParse(start).success) issue('start', 'Give a ' + type + ' value.')
    if (type === 'image' && per === 'instance') issue('per', 'Images belong to the material.')
    if (min !== undefined && max !== undefined && min > max) issue('min', 'Keep the minimum below the maximum.')
    for (const value of Array.isArray(start) ? start : [start]) {
      if (typeof value === 'number' && (value < (min ?? -Infinity) || value > (max ?? Infinity))) {
        issue('start', 'Give a value inside the limits.')
        break
      }
    }
  })
const schema = z
  .strictObject({
    ...envelope('shader', 1, z.string().regex(/^[a-z][a-z0-9-]*$/)),
    use: field(z.enum(['material', 'filter']), { label: 'Use' }),
    source: field(z.string().min(1), { label: 'TSL module' }),
    fields: z.array(parameter).superRefine(uniqueIds),
  })
  .superRefine(({ id, source, fields }, context) => {
    const sizes = { number: 1, colour: 3, vector2D: 2, vector3D: 3, image: 0 }
    const count = fields.reduce((total, item) => total + (item.per === 'instance' ? sizes[item.type] : 0), 0)
    if (count > 16)
      context.addIssue({
        code: 'custom',
        path: ['fields'],
        message: 'Shader "' + id + '" (' + source + ') needs ' + count + ' instance numbers. The limit is 16.',
      })
  })
/** Declares a shader resource and its parameters. */
export type ShaderFile = z.infer<typeof schema>

/**
 * Creates a shader content definition restricted to known names.
 * @param names - Allowed shader names.
 */
export function shaderKind(names: readonly string[]) {
  return kind({
    name: 'shader',
    format: 1,
    path: 'content/{id}.json',
    schema,
    check({ source, id }, project) {
      if (names.includes(source)) return []
      return [
        {
          file: project.find('shader', id) ?? 'content/' + id + '.json',
          path: ['source'],
          message: 'Unknown shader module "' + source + '".' + closestNames(source, names),
          fix: 'Offer the module in shaders or choose a registered name.',
        },
      ]
    },
  })
}
/** Defines shader content for the default registry. */
export const shader = shaderKind([])
