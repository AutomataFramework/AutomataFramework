import { envelope, field, kind, recordId, uniqueIds } from '@automataframework/core'
import type { GradeControl } from '@automataframework/core'
import { z } from 'zod'
import { id, linear } from '../materials/colour.ts'
import { lightProblems, lightSchema3D } from '../materials/light.ts'
import { files } from '../look-presets/files.ts'
import { skies } from '../atmospheres/files.ts'
import { passes } from './passes.ts'
import type { Atmosphere3D, LookSettings3D } from './types.ts'

const number = z.number()
const share = number.min(0).max(1)
const gain = (label: string) => field(number.nonnegative(), { label, unitless: 'Light gain' })
const colour = (label: string) => field(linear, { label, control: 'vector3D', unitless: 'Linear RGB' })
const signed = number.min(-1).max(1)
const control = (label: string, range = signed) => field(range.optional(), { label, unitless: 'Grade control' })
const gradeSchema = z.strictObject({
  exposure: control('Exposure', number),
  brilliance: control('Brilliance'),
  contrast: control('Contrast'),
  highlights: control('Highlights'),
  shadows: control('Shadows'),
  whites: control('Whites'),
  blacks: control('Blacks'),
  temperature: control('Temperature'),
  tint: control('Tint'),
  vibrance: control('Vibrance'),
  saturation: control('Saturation'),
  lift: control('Lift', number),
  gamma: control('Gamma', number.min(0.01)),
  gain: control('Gain', number),
  vignette: control('Vignette', share),
  grain: control('Grain', share),
  sharpness: control('Sharpness', share),
} satisfies Record<GradeControl, z.ZodType>)

const air = z.strictObject({
  ...envelope('atmosphere3D', 1, id),
  time: field(number, { label: 'Time', unit: 'hour' }),
  sky: z.strictObject({ top: colour('Top'), horizon: colour('Horizon'), ground: colour('Ground') }),
  fog: z.strictObject({
    colour: colour('Fog colour'),
    density: field(number.nonnegative(), { label: 'Density', unitless: 'Extinction per metre' }),
    height: field(number, { label: 'Height', unit: 'metre' }),
    falloff: field(number.nonnegative(), { label: 'Falloff', unitless: 'Decay per metre' }),
  }),
  rain: field(share, { label: 'Rain', unit: 'share' }),
  wind: z.strictObject({
    direction: field(number, { label: 'Wind direction', unit: 'degree' }),
    speed: field(number.nonnegative(), { label: 'Wind speed', unitless: 'Metres per second' }),
  }),
  sun: lightSchema3D.options[3].optional(),
  meter: field(number.nonnegative(), { label: 'Meter', unit: 'lux' }),
  gains: z.strictObject({
    exterior: gain('Exterior'),
    interior: gain('Interior'),
    emission: gain('Emission'),
    bounce: gain('Bounce'),
    bloom: gain('Bloom'),
  }),
  figureRim: field(share, { label: 'Figure rim', unit: 'share' }),
  grade: gradeSchema,
  daylight: field(linear.optional(), { label: 'Daylight', control: 'vector3D', unitless: 'Linear RGB' }),
  knee: field(number.nonnegative().optional(), { label: 'Lamp knee', unitless: 'Linear threshold' }),
  emissiveReflection: field(share.optional(), {
    label: 'Emissive reflection',
    unitless: 'Reflection gain',
  }),
  lowSun: field(share.optional(), { label: 'Low sun', unit: 'share' }),
  lightKey: field(z.string().min(1).optional(), { label: 'Light field key' }),
  ambientStrength: field(number.nonnegative().optional(), { label: 'Ambient strength', unitless: 'Ambient gain' }),
})
export const atmosphere3D = kind<Atmosphere3D>({
  name: 'atmosphere3D',
  format: 1,
  path: 'content/{id}.json',
  schema: air as z.ZodType<Atmosphere3D>,
  check(value, project) {
    return value.sun
      ? lightProblems(project.find('atmosphere3D', value.id) ?? 'content/' + value.id + '.json', ['sun'], value.sun)
      : []
  },
})

const text = z.string().min(1)
const filterSchema = z
  .strictObject({
    id: recordId,
    name: field(text, { label: 'Filter' }),
    settings: field(z.json(), { label: 'Settings', unitless: 'Filter parameters' }),
    on: field(z.boolean(), { label: 'Enabled' }),
  })
  .superRefine((entry, context) => {
    if (entry.name !== 'grade') return
    const checked = gradeSchema.safeParse(entry.settings)
    if (!checked.success)
      for (const issue of checked.error.issues) context.addIssue({ ...issue, path: ['settings', ...issue.path] })
  })
const look = z.strictObject({
  ...envelope('look3D', 1, id),
  preset: field(text, { label: 'Preset' }),
  lighting: field(text, { label: 'Lighting' }),
  atmosphere: field(
    z.union([
      z.enum(skies.map((file) => file.id)),
      field(id, { label: 'Project atmosphere', reference: 'atmosphere3D' }),
    ]),
    { label: 'Atmosphere' },
  ),
  textures: field(z.enum(['source', 'palette']), { label: 'Textures' }),
  textureFilter: field(z.enum(['nearest', 'bilinear']), { label: 'Texture filter' }),
  edges: field(z.boolean(), { label: 'Edges' }),
  toneMap: field(z.enum(['none', 'ACES', 'AgX']), { label: 'Tone map' }),
  filters: z.array(filterSchema).superRefine(uniqueIds),
  passes,
  gridLines: field(z.int().nonnegative().optional(), { label: 'Grid lines', unit: 'pixel' }),
  jitter: field(z.boolean().optional(), { label: 'Camera jitter' }),
  ditherFades: field(z.boolean().optional(), { label: 'Dither fades' }),
  splatSky: field(share.optional(), { label: 'Splat sky', unit: 'share' }),
  hybridScreen: field(z.boolean().optional(), { label: 'Hybrid screen' }),
})

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const { modern, vintage, ...grades } = files
const levels = ['low', 'medium', 'high', 'ultra'] as const
function fromLegacy(value: unknown) {
  if (!record(value) || ('lighting' in value && 'atmosphere' in value) || !('preset' in value) || !('id' in value))
    return value
  const { mood, filter, grade, lessMotion: _motion, bloom, shadowCascades, resolutionScale, ...rest } = value
  const { uid: _uid, ...base }: typeof modern & { passes?: typeof vintage.passes } =
    value.preset === 'vintage' ? vintage : modern
  const lighting = value.lighting ?? base.lighting
  const atmosphere = mood === undefined ? base.atmosphere : lighting === 'retro' ? 'vintage-' + String(mood) : mood
  const changes: Record<string, unknown> = {}
  if (bloom !== undefined) changes.bloom = bloom ? 1 : 0
  if (shadowCascades !== undefined && shadowCascades !== 'tier') changes.shadowCascades = shadowCascades
  if (resolutionScale !== undefined) changes.resolutionScale = resolutionScale
  const legacy = Object.keys(changes).length
    ? { passes: Object.fromEntries(levels.map((level) => [level, { ...base.passes?.[level], ...changes }])) }
    : {}
  const selected =
    typeof filter === 'string' && Object.hasOwn(grades, filter) ? grades[filter as keyof typeof grades] : undefined
  const settings = { ...selected?.filters[0]?.settings, ...(record(grade) ? grade : base.filters[0]?.settings) }
  return {
    ...base,
    lighting,
    atmosphere,
    filters: [{ id: 'grade', name: 'grade', on: true, settings }],
    ...legacy,
    ...rest,
  }
}
export const look3D = kind<LookSettings3D>({
  name: 'look3D',
  format: 1,
  path: 'content/{id}.json',
  schema: look as z.ZodType<LookSettings3D>,
  fromLegacy,
})
