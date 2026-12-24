import { type ContentKind, contentValue, envelope, field, kind } from '@automataframework/core'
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
  .strictObject({
    least: field(range(0, 100), { label: 'Least speed', unit: 'metrePerSecond' }),
    most: field(range(0, 100), { label: 'Most speed', unit: 'metrePerSecond' }),
  })
  .refine(({ least, most }) => least <= most, { path: ['least'], message: 'must be no greater than speed.most' })
const way = field(direction3D.optional(), {
  label: 'Direction',
  unitless: 'Only the direction counts',
  control: 'vector3D',
})
const strength = 'Times the light of the look'
const tint = (label: string) => field(color.optional(), { label, control: 'colour' })
const lighting = z.discriminatedUnion('mode', [
  z.strictObject({
    mode: field(z.literal('retro'), { label: 'Mode' }),
    level: field(share.optional(), { label: 'Level', unit: 'share' }),
    sun: field(share.optional(), { label: 'Sun', unit: 'share' }),
    direction3D: way,
    tint: tint('Tint'),
  }),
  z.strictObject({
    mode: field(z.literal('modern'), { label: 'Mode' }),
    ambient: field(share.optional(), { label: 'Light from all sides', unit: 'share' }),
    sun: field(range(0, 8).optional(), { label: 'Sun', unitless: strength }),
    direction3D: way,
    sunColor: tint('Sun colour'),
  }),
])
const lamp = z
  .strictObject({
    kind: field(z.enum(['point', 'spot']), { label: 'Kind' }),
    color: field(color, { label: 'Colour', control: 'colour' }),
    strength: field(positive(8), { label: 'Strength', unitless: strength }),
    radius: field(positive(64), { label: 'Radius', unit: 'metre' }),
    cone: field(range(1, 89), { label: 'Cone', unit: 'degree', control: 'angle' }),
    flicker: field(share, { label: 'Flicker', unit: 'share' }),
  })
  .partial()
const minuteInSeconds = 60_000 / 1000
const particle = z
  .strictObject({
    count: field(whole(1, 256), { label: 'Count', unit: 'count' }),
    life: field(positive(10), { label: 'Life', unit: 'second' }),
    size: field(positive(4), { label: 'Size', unit: 'metre' }),
    speed,
    spread: field(range(0, 180), { label: 'Spread', unit: 'degree', control: 'angle' }),
    direction3D: way,
    gravity: field(range(-100, 100), { label: 'Gravity', unit: 'metrePerSecondSquared' }),
    colors: field(z.array(color).min(1).max(8), { label: 'Colours', control: 'colour' }),
    material: field(name, { label: 'Material' }),
    fade: field(z.enum(['shrink', 'none']), { label: 'Fade' }),
    repeat: field(range(0.05, minuteInSeconds), { label: 'Repeats every', unit: 'second' }),
    lessMotion: field(z.enum(['still', 'none']), { label: 'With less motion' }),
    seed: field(whole(0, 2147483647), { label: 'Seed', unitless: 'Any whole number' }),
  })
  .partial()
const grade = z
  .strictObject({
    gain: field(color, { label: 'Light parts', control: 'colour' }),
    lift: field(color, { label: 'Dark parts', control: 'colour' }),
    saturation: field(range(0, 2), { label: 'Saturation', unit: 'share' }),
    contrast: field(range(0.5, 1.5), { label: 'Contrast', unit: 'share' }),
    litLift: field(range(-0.2, 0.2), { label: 'Lift of lit parts', unit: 'share' }),
  })
  .partial()
const screen = z
  .strictObject({
    grain: field(share, { label: 'Grain', unit: 'share' }),
    dither: field(share, { label: 'Dither', unit: 'share' }),
    scanlines: field(share, { label: 'Scanlines', unit: 'share' }),
    scanlineRows: field(whole(1, 8), { label: 'Rows of a scanline', unit: 'pixel' }),
  })
  .partial()
const material = z
  .strictObject({
    color: field(color, { label: 'Colour', control: 'colour' }),
    glow: field(share, { label: 'Glow', unit: 'share' }),
    shine: field(share, { label: 'Shine', unit: 'share' }),
  })
  .partial()
const level = z
  .strictObject({ grade: field(name, { label: 'Grade' }), screen: field(name, { label: 'Screen' }) })
  .partial()
const file = z.strictObject({
  ...envelope('effects3D', 1, name),
  materials: z.record(name, material).optional(),
  lightings: z.record(name, lighting).optional(),
  lamps: z.record(name, lamp).optional(),
  particles: z.record(name, particle).optional(),
  grades: z.record(name, grade).optional(),
  screens: z.record(name, screen).optional(),
  levels: z.record(name, level).optional(),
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

const effectsKind3D: ContentKind<EffectFile3D> = kind({
  name: 'effects3D',
  format: 1,
  path: 'content/{id}.json',
  schema: file,
  explain(issue) {
    const keys = issue.code === 'unrecognized_keys' ? issue.keys : []
    return (keys.length ? keys.map((key) => issue.path.concat(key)) : [issue.path]).map((path) => {
      const entry = String(path[1] ?? 'Effects file')
      const place = path.length > 2 ? path.slice(2).join('.') : String(path[0] ?? 'file')
      const message =
        place === 'count' && issue.code === 'too_big'
          ? entry +
            ' has a count of ' +
            issue.input +
            '. A particle effect has 1 to 256 particles. Lower it, or split it into two effects.'
          : entry + ' "' + place + '" ' + requirement(issue) + '.'
      return { path, message, fix: '' }
    })
  },
})
export const effectKinds3D = { effects3D: effectsKind3D }
export function effects3D(data: EffectFile3D): EffectFile3D {
  return contentValue(effectsKind3D, data)
}
