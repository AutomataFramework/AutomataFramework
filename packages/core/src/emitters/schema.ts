import { z } from 'zod'
import { envelope } from '../fields/shapes.ts'
import { type ContentKind, kind } from '../kinds/kind.ts'
import { paletteList } from '../kinds/palette.ts'
import { isObject } from '../lib/json.ts'
import { id as nameSchema } from '../scene-fields/appearance.ts'
import * as inspector from './inspector/fields.ts'

const speed = z.number().min(0).max(100)
const position = z.tuple([z.number(), z.number(), z.number()])
const acceleration = z.number().min(-100).max(100)
const pull = z.strictObject({ position3D: position, strength: acceleration, radius: z.number().positive().max(64) })
const trail = z.strictObject({ points: z.int().min(2).max(16), width: z.number().positive().max(1) })
const schema = z.strictObject({
  ...envelope('emitter', 1, nameSchema),
  gpu: z
    .strictObject({
      count: z.int().min(1).max(65536),
      trail: trail.optional(),
      collide: z.enum(['none', 'depth', 'height']).default('none'),
      bounce: z.number().min(0).max(1).default(0.3),
      child: nameSchema.optional(),
      pulls: z.array(pull).max(4).optional(),
    })
    .optional(),
  seed: z.int().min(0).max(2147483647),
  count: z.int().min(1).max(256),
  life: z.number().positive().max(10),
  size: z.number().positive().max(4),
  speed: z
    .strictObject({ least: speed, most: speed })
    .refine(({ least, most }) => least <= most, { path: ['least'], message: 'must be no greater than speed.most' }),
  spread: z.number().min(0).max(180),
  direction: position.refine((axis) => axis.some((part) => part !== 0), 'give at least one nonzero coordinate'),
  gravity: acceleration,
  colours: paletteList.max(8),
  material: nameSchema,
  fade: z.enum(['shrink', 'none']),
  repeat: z.number().min(0.05).max(60).optional(),
  lessMotion: z.enum(['still', 'none']),
})

// The inspector reads these labels in tools and development. Game builds only need the validators.
if ((import.meta as { env?: { MODE?: string } }).env?.MODE !== 'production') {
  inspector.describe(pull.shape, inspector.pullFields)
  inspector.describe(trail.shape, inspector.trailFields)
  inspector.describe(schema.shape.gpu.unwrap().shape, inspector.gpuFields)
  inspector.describe(schema.shape.speed.shape, inspector.speedFields)
  inspector.describe(schema.shape, inspector.emitterFields)
}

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
