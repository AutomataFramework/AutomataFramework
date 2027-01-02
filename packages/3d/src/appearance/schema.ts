import { painted } from './later/vertex.ts'
import { envelope, field, kind, recordId, uniqueIds, gradeSchema as baseGrade } from '@automataframework/core'
import { z } from 'zod'
import { id, linear } from '../materials/colour.ts'
import { lightProblems, lightSchema } from '../materials/light.ts'
import { fromLegacy, inheritPasses } from './later/defaults.ts'
export { removedScreen } from './later/defaults.ts'
import { atmosphereFields, fogFields, skies } from '../atmospheres/files.ts'
import { pixelSchema } from './pixel.ts'
import { passes } from './passes.ts'
import type { Atmosphere, LookSettings } from './types.ts'
const number = z.number()
const share = number.min(0).max(1)
const gain = (label: string) => field(number.nonnegative(), { label, unitless: 'Light gain' })
const colour = (label: string) => field(linear, { label, control: 'vector3D', unitless: 'Linear RGB' })
const gradeSchema = baseGrade.extend({
  deband: field(z.union([z.boolean(), z.enum(['off', 'light', 'strong'])]).optional(), { label: 'Deband' }),
})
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
  splatFootprint: field(z.enum(['elliptical', 'disk']).optional(), { label: 'Splat footprint', unitless: 'Shape' }),
  outline: field(
    z
      .strictObject({
        colour: field(
          z
            .string()
            .regex(/^#[0-9a-fA-F]{6}$/)
            .optional(),
          { label: 'Outline colour', unitless: 'Hex RGB' },
        ),
        depthShare: field(number.nonnegative().optional(), { label: 'Depth share', unit: 'share' }),
        depthFloor: field(number.nonnegative().optional(), { label: 'Depth floor', unit: 'metre' }),
      })
      .optional(),
    { label: 'Outline', unitless: 'Edge settings' },
  ),
  toneMap: field(z.enum(['none', 'ACES', 'AgX']), { label: 'Tone map' }),
  filters: z.array(filterSchema).superRefine(uniqueIds),
  passes,
  painted: painted.optional(),
  gridLines: field(z.int().nonnegative().optional(), { label: 'Grid lines', unit: 'pixel' }),
  vertexSnap: field(z.int().nonnegative().optional(), { label: 'Vertex snap lines', unit: 'pixel' }),
  affineWarp: field(share.optional(), { label: 'Affine warp', unit: 'share' }),
  jitter: field(z.boolean().optional(), { label: 'Camera jitter' }),
  ditherFades: field(z.boolean().optional(), { label: 'Dither fades' }),
  splatSky: field(share.optional(), { label: 'Splat sky', unit: 'share' }),
})

/** Validates 3D look presets and their lighting and filter settings. */
export const look = kind<LookSettings>({
  name: 'look3D',
  format: 1,
  path: 'content/{id}.json',
  schema: Object.assign(z.preprocess(inheritPasses, lookSchema), {
    shape: lookSchema.shape,
  }) as z.ZodType<LookSettings>,
  fromLegacy,
})
