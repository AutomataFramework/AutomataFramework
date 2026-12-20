import { z } from 'zod'

const name = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/, 'must start with a lowercase letter and use only lowercase letters, digits and hyphens')
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/, 'must be a color like #ffb060')
const range = (low: number, high: number) => z.number().min(low).max(high)
const positive = (high: number) => z.number().positive().max(high)
const whole = (low: number, high: number) => range(low, high).refine(Number.isInteger, 'must be a whole number')
const share = range(0, 1)
const direction3D = z
  .strictObject({ x: z.number(), y: z.number(), z: z.number() })
  .refine((vector) => vector.x !== 0 || vector.y !== 0 || vector.z !== 0, 'must have at least one nonzero coordinate')
const speed = z
  .strictObject({ least: range(0, 100), most: range(0, 100) })
  .refine(({ least, most }) => least <= most, { path: ['least'], message: 'must be no greater than speed.most' })
const lighting = z.discriminatedUnion('mode', [
  z.strictObject({
    mode: z.literal('retro'),
    level: share.optional(),
    sun: share.optional(),
    direction3D: direction3D.optional(),
    tint: color.optional(),
  }),
  z.strictObject({
    mode: z.literal('modern'),
    ambient: share.optional(),
    sun: range(0, 8).optional(),
    direction3D: direction3D.optional(),
    sunColor: color.optional(),
  }),
])
const lamp = z
  .strictObject({
    kind: z.enum(['point', 'spot']),
    color,
    strength: positive(8),
    radius: positive(64),
    cone: range(1, 89),
    flicker: share,
  })
  .partial()
const minuteInSeconds = 60_000 / 1000
const particle = z
  .strictObject({
    count: whole(1, 256),
    life: positive(10),
    size: positive(4),
    speed,
    spread: range(0, 180),
    direction3D,
    gravity: range(-100, 100),
    colors: z.array(color).min(1).max(8),
    material: name,
    fade: z.enum(['shrink', 'none']),
    repeat: range(0.05, minuteInSeconds),
    lessMotion: z.enum(['still', 'none']),
    seed: whole(0, 2147483647),
  })
  .partial()
const grade = z
  .strictObject({
    gain: color,
    lift: color,
    saturation: range(0, 2),
    contrast: range(0.5, 1.5),
    litLift: range(-0.2, 0.2),
  })
  .partial()
const screen = z.strictObject({ grain: share, dither: share, scanlines: share, scanlineRows: whole(1, 8) }).partial()
const file = z.strictObject({
  format: z.literal(1),
  id: name,
  kind: z.literal('effects3D'),
  materials: z.record(name, z.strictObject({ color, glow: share, shine: share }).partial()).optional(),
  lightings: z.record(name, lighting).optional(),
  lamps: z.record(name, lamp).optional(),
  particles: z.record(name, particle).optional(),
  grades: z.record(name, grade).optional(),
  screens: z.record(name, screen).optional(),
  levels: z.record(name, z.strictObject({ grade: name, screen: name }).partial()).optional(),
})
export type EffectFile3D = z.infer<typeof file>

function requirement(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case 'too_small':
      return issue.origin === 'array'
        ? 'must include at least one color'
        : 'must be ' + (issue.inclusive ? 'at least ' : 'greater than ') + issue.minimum
    case 'too_big':
      return issue.origin === 'array' ? 'must include at most eight colors' : 'must be at most ' + issue.maximum
    case 'invalid_type':
      return issue.expected === 'number' ? 'must be a finite number' : 'must be of type ' + issue.expected
    case 'invalid_value':
      return 'must be ' + issue.values.join(' or ')
    case 'invalid_union':
      return 'must be retro or modern'
    case 'invalid_key':
      return issue.issues[0]!.message
    case 'unrecognized_keys':
      return 'is unknown and should be removed'
    default:
      return issue.message
  }
}

const schema = z.unknown().transform((data, context): EffectFile3D => {
  const result = file.safeParse(data, { reportInput: true })
  if (result.success) return result.data
  for (const issue of result.error.issues) {
    const keys = issue.code === 'unrecognized_keys' ? issue.keys : []
    for (const path of keys.length ? keys.map((key) => issue.path.concat(key)) : [issue.path]) {
      const entry = String(path[1] ?? 'Effects file')
      const field = path.length > 2 ? path.slice(2).join('.') : String(path[0] ?? 'file')
      const message =
        field === 'count' && issue.code === 'too_big'
          ? entry +
            ' has a count of ' +
            issue.input +
            '. A particle effect has 1 to 256 particles. Lower it, or split it into two effects.'
          : entry + ' "' + field + '" ' + requirement(issue) + '.'
      context.addIssue({ code: 'custom', path, message, params: { sentence: true, fix: '' } })
    }
  }
  return z.NEVER
})
export const effectKinds3D = { effects3D: schema }
export function effects3D(data: EffectFile3D): EffectFile3D {
  const result = schema.safeParse(data)
  if (!result.success) throw new Error(result.error.issues[0]!.message)
  return result.data
}
