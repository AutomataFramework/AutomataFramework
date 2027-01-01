import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope } from '../fields/shapes.ts'
import { type ContentKind, kind } from '../kinds/kind.ts'
import { paletteList } from '../kinds/palette.ts'
import { isObject } from '../lib/json.ts'

const nameSchema = z.string().regex(/^[a-z][a-z0-9-]*$/)
const length = 'Pixels in 2D or metres in 3D'
const speed = z.number().min(0).max(100)
const position = z.tuple([z.number(), z.number(), z.number()])
const pull = z.strictObject({
  position3D: field(position, { label: 'Position', unit: 'metre', control: 'vector3D' }),
  strength: field(z.number().min(-100).max(100), { label: 'Strength', unit: 'metrePerSecondSquared' }),
  radius: field(z.number().positive().max(64), { label: 'Radius', unit: 'metre' }),
})
const trail = z.strictObject({
  points: field(z.int().min(2).max(16), { label: 'Trail points', unit: 'count' }),
  width: field(z.number().positive().max(1), { label: 'Width', unit: 'metre' }),
})
const schema = z.strictObject({
  ...envelope('emitter', 1, nameSchema),
  gpu: z
    .strictObject({
      count: field(z.int().min(1).max(65536), { label: 'Count on the GPU', unit: 'count' }),
      trail: trail.optional(),
      collide: field(z.enum(['none', 'depth', 'height']).default('none'), { label: 'Collide with' }),
      bounce: field(z.number().min(0).max(1).default(0.3), { label: 'Bounce', unit: 'share' }),
      child: field(nameSchema.optional(), { label: 'Emitter started when one dies' }),
      pulls: field(z.array(pull).max(4).optional(), { label: 'Pull points', control: 'path3D' }),
    })
    .optional(),
  seed: field(z.int().min(0).max(2147483647), { label: 'Seed', unitless: 'Initial random state' }),
  count: field(z.int().min(1).max(256), { label: 'Count', unit: 'count' }),
  life: field(z.number().positive().max(10), { label: 'Life', unit: 'second' }),
  size: field(z.number().positive().max(4), { label: 'Size', unitless: length }),
  speed: z
    .strictObject({
      least: field(speed, { label: 'Least speed', unitless: length + ' per second' }),
      most: field(speed, { label: 'Most speed', unitless: length + ' per second' }),
    })
    .refine(({ least, most }) => least <= most, { path: ['least'], message: 'must be no greater than speed.most' }),
  spread: field(z.number().min(0).max(180), { label: 'Spread', unit: 'degree', control: 'angle' }),
  direction: field(
    position.refine((axis) => axis.some((part) => part !== 0), 'give at least one nonzero coordinate'),
    { label: 'Direction', unitless: 'Only the direction counts', control: 'vector3D' },
  ),
  gravity: field(z.number().min(-100).max(100), { label: 'Gravity', unitless: length + ' per second squared' }),
  colours: paletteList.max(8),
  material: field(nameSchema, { label: 'Picture in 2D or material in 3D' }),
  fade: field(z.enum(['shrink', 'none']), { label: 'Fade' }),
  repeat: field(z.number().min(0.05).max(60).optional(), { label: 'Repeats every', unit: 'second' }),
  lessMotion: field(z.enum(['still', 'none']), { label: 'With less motion' }),
})

type File = z.infer<typeof schema>
/** Defines how particles spawn and move. */
export type Emitter = Omit<File, 'id' | 'direction' | 'colours'> & {
  readonly id: string
  direction: readonly [number, number, number]
  colours: readonly string[]
}

/** Validates particle emitter resources. */
export const emitter: ContentKind<Emitter> = kind({
  name: 'emitter',
  format: 1,
  path: 'content/{id}.json',
  schema,
  explain(issue, source) {
    if (!isObject(source)) return
    const name = source.id
    if (issue.path[0] === 'count' && issue.code === 'too_big')
      return {
        message: `${name} has a count of ${issue.input}. A particle effect has 1 to 256 particles.`,
        fix: 'Lower it, or split it into two effects.',
      }
    if (issue.code === 'invalid_type' && issue.expected === 'number' && typeof issue.input === 'number')
      return { message: `${name} "${issue.path.join('.')}" must be a finite number.`, fix: '' }
  },
  moreReferences({ material }) {
    return [{ kind: 'material3D', alternativeKind: 'image', id: material, path: ['material'] }]
  },
  check({ id, material, direction }, project) {
    if (direction[2] === 0 || project.find('material3D', material) || !project.find('image', material)) return []
    const file = project.find('emitter', id) ?? `content/${id}.json`
    return [
      {
        file,
        path: ['direction', 2],
        message: 'A 2D direction must stay in the plane.',
        fix: 'Set the third number to 0.',
      },
    ]
  },
})
