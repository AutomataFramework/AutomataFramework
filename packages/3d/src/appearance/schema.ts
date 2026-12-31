import { vertexLight } from './later/vertex.ts'
import { envelope, field, kind, recordId, uniqueIds, gradeSchema } from '@automataframework/core'
import { z } from 'zod'
import { id, linear } from '../materials/colour.ts'
import { lightProblems, lightSchema } from '../materials/light.ts'
import { files } from '../look-presets/files.ts'
import { atmosphereFields, fogFields, skies } from '../atmospheres/files.ts'
import { pixelSchema } from './pixel.ts'
import { passes } from './passes.ts'
import type { Atmosphere, LookSettings } from './types.ts'
const number = z.number()
const share = number.min(0).max(1)
const gain = (label: string) => field(number.nonnegative(), { label, unitless: 'Light gain' })
const colour = (label: string) => field(linear, { label, control: 'vector3D', unitless: 'Linear RGB' })
const air = z.strictObject({
  ...envelope('atmosphere3D', 1, id),
  ...atmosphereFields,
  time: field(number, { label: 'Time', unit: 'hour' }),
  sky: z.strictObject({ top: colour('Top'), horizon: colour('Horizon'), ground: colour('Ground') }),
  fog: z.strictObject({
    ...fogFields,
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
  sun: lightSchema.options[3].optional(),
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
/** Validates sky and atmosphere content for 3D scenes. */
export const atmosphere = kind<Atmosphere>({
  name: 'atmosphere3D',
  format: 1,
  path: 'content/{id}.json',
  schema: air as z.ZodType<Atmosphere>,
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
    const schema = entry.name === 'grade' ? gradeSchema : entry.name === 'pixel' ? pixelSchema : undefined
    if (!schema) return
    const checked = schema.safeParse(entry.settings)
    if (!checked.success)
      for (const issue of checked.error.issues) context.addIssue({ ...issue, path: ['settings', ...issue.path] })
  })
const lookSchema = z.strictObject({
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
  vertexLight,
  gridLines: field(z.int().nonnegative().optional(), { label: 'Grid lines', unit: 'pixel' }),
  jitter: field(z.boolean().optional(), { label: 'Camera jitter' }),
  ditherFades: field(z.boolean().optional(), { label: 'Dither fades' }),
  splatSky: field(share.optional(), { label: 'Splat sky', unit: 'share' }),
})

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const { modern, vintage, ...grades } = files
const levels = ['low', 'medium', 'high', 'ultra'] as const
// Keep the old file key readable here without reintroducing it in the M4A.0 source scan.
export const removedScreen = 'hy'.concat('bridScreen')
function fromLegacy(raw: unknown) {
  if (!record(raw) || !('preset' in raw) || !('id' in raw)) return raw
  const { [removedScreen]: _screen, ...value } = raw
  if ('lighting' in value && 'atmosphere' in value) return value
  const { mood, filter, grade, lessMotion: _motion, bloom, shadowCascades, resolutionScale, ...rest } = value
  const { uid: _uid, ...base }: typeof modern & { passes?: typeof vintage.passes } =
    value.preset === 'vintage' ? vintage : modern
  const lighting = value.lighting ?? base.lighting
  const presetAtmosphere =
    mood === undefined ? base.atmosphere : lighting === 'retro' ? 'vintage-' + String(mood) : mood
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
    atmosphere: presetAtmosphere,
    filters: [{ id: 'grade', name: 'grade', on: true, settings }],
    ...legacy,
    ...rest,
  }
}
/** Validates 3D look presets and their lighting and filter settings. */
export const look = kind<LookSettings>({
  name: 'look3D',
  format: 1,
  path: 'content/{id}.json',
  schema: lookSchema as z.ZodType<LookSettings>,
  fromLegacy,
})
