import { rigFields, projectionSchema } from './fields.ts'
import {
  type ContentKind,
  type FieldUnit,
  type Vector3D,
  contentValue,
  field,
  kind,
  fileUid,
} from '@automataframework/core'
import { z } from 'zod'

/** Supplies the tracked body's pose and movement to a camera. */
export type CameraTarget = {
  body: string
  position3D: Vector3D
  facing3D: Vector3D
  velocity3D: Vector3D
  grounded: boolean
  landed: number
}

const positive = (value: number) => z.number().positive().default(value)
const amount = (label: string, unit: FieldUnit, value: number) => field(positive(value), { label, unit })
const pitch = (label: string, value: number) =>
  field(z.number().min(-89).max(89).default(value), { label, unit: 'degree', control: 'angle' })
const fieldOfView = (value: number) =>
  field(z.number().min(10).max(120).default(value), { label: 'Field of view', unit: 'degree', control: 'angle' })
const flag = (label: string, value: boolean) => field(z.boolean().default(value), { label })
const share = (label: string, schema: z.ZodDefault<z.ZodNumber>) => field(schema, { label, unit: 'share' })
/** How fast the look's own speed changes. */
const change = (label: string, value: number) =>
  field(positive(value), { label, unitless: 'Degrees per second, each second' })
const dragged = 'Degrees for each part of the screen moved'
const lookSchema = z.strictObject({
  stickSpeed: z
    .strictObject({
      x: amount('Stick speed across', 'degreePerSecond', 180),
      y: amount('Stick speed up and down', 'degreePerSecond', 120),
    })
    .prefault({}),
  dragSpeed: field(positive(40), { label: 'Drag speed', unitless: dragged }),
  mouseSpeed: field(positive(25), { label: 'Mouse speed', unitless: dragged }),
  flipVertical: flag('Flip up and down', false),
  deadZone: share('Dead zone', z.number().min(0).lt(1).default(0.25)),
  speedUp: change('Speeds up by', 900),
  slowDown: change('Slows down by', 1200),
})
const tiers = z
  .strictObject({
    near: amount('Near', 'metre', 0.95),
    middle: amount('Middle', 'metre', 1.35),
    far: amount('Far', 'metre', 1.85),
  })
  .refine(({ near, middle, far }) => near < middle && middle < far, {
    message: 'must put near below middle and middle below far',
  })
const shoulderSchema = z.strictObject({
  projection: projectionSchema.optional(),
  fieldOfView: fieldOfView(52),
  restTier: field(z.enum(['middle', 'far']).default('middle'), { label: 'Usual distance' }),
  tiers: tiers.prefault({}),
  pitchLow: pitch('Lowest pitch', -60),
  pitchHigh: pitch('Highest pitch', 70),
  restPitch: pitch('Usual pitch', -10),
  recenterSeconds: amount('Recentres in', 'second', 0.3),
  boxAcross: amount('Free room across', 'metre', 0.8),
  boxAlong: amount('Free room along', 'metre', 0.8),
  airBand: amount('Free room in the air', 'metre', 1.2),
  headHeight: amount('Head height', 'metre', 1.55),
  shoulder: amount('Beside the shoulder', 'metre', 0.44),
  leadSeconds: amount('Looks ahead by', 'second', 0.2),
  leadMost: amount('Looks ahead at most', 'metre', 1.2),
  armRadius: amount('Room around the camera', 'metre', 0.3),
  armMask: field(z.array(z.string().min(1)).default(['world']), { label: 'Stopped by layers' }),
  give: amount('Give', 'metre', 0.4),
  armLeast: amount('Shortest arm', 'metre', 0.3),
  widenMost: amount('Widens at most', 'degree', 15),
  widenFrom: amount('Widening start speed', 'metrePerSecond', 5),
  widenFull: amount('Widest at', 'metrePerSecond', 7.5),
  dipMost: amount('Dips at most', 'metre', 0.25),
  dipFrom: amount('Dip start speed', 'metrePerSecond', 6),
})
const degreesPerRadian = 57.29577951308232
const fastestTurn = 20
const orbitSchema = z.strictObject({
  projection: projectionSchema.optional(),
  distance: amount('Distance', 'metre', 5),
  pitch: pitch('Pitch', -20),
  yaw: field(z.number().min(-180).max(180).default(0), { label: 'Yaw', unit: 'degree', control: 'angle' }),
  playerTurns: flag('The player turns it', true),
  lockYaw: flag('Yaw is locked', false),
  lockPitch: flag('Pitch is locked', false),
  turnSpeed: field(
    z
      .number()
      .positive()
      .max(fastestTurn * degreesPerRadian)
      .default(2 * degreesPerRadian),
    { label: 'Turn speed', unit: 'degreePerSecond', step: 1 },
  ),
  fieldOfView: fieldOfView(56),
  pitchLow: pitch('Lowest pitch', -80),
  pitchHigh: pitch('Highest pitch', -5),
})
// Zod's partial() still supplies each missing field's default. An override must inherit it from the rig.
function overrides(schema: z.ZodObject) {
  const fields: Record<string, z.ZodType> = {}
  for (const [key, value] of Object.entries(schema.shape)) {
    fields[key] =
      value instanceof z.ZodDefault ? (value.unwrap() as z.ZodType).optional().meta(value.meta() ?? {}) : value
  }
  return z.strictObject(fields)
}
export const modeOverrides = z.union([
  overrides(orbitSchema),
  overrides(shoulderSchema.omit({ tiers: true })).extend({ tiers: overrides(tiers).optional() }),
  rigFields.firstPerson.unwrap(),
  rigFields.rail.unwrap(),
  rigFields.fixed.unwrap(),
])
const settings = z.strictObject({
  ...rigFields,
  format: field(z.literal(3), { label: 'Format', control: 'hidden' }),
  id: field(z.string().min(1).optional(), { label: 'Id' }),
  uid: fileUid,
  kind: field(z.literal('cameras3D').optional(), { label: 'Kind', control: 'hidden' }),
  look: lookSchema.prefault({}),
  shoulder: shoulderSchema.prefault({}),
  orbit: orbitSchema.prefault({}),
  blend: z
    .strictObject({ seconds: amount('Length', 'second', 0.6), cutDistance: amount('Cut distance', 'metre', 12) })
    .prefault({}),
  aimHelp: z
    .strictObject({
      range: amount('Range', 'metre', 40),
      slow: share('Slows the look by', z.number().min(0).max(1).default(0.6)),
      leanSpeed: amount('Leans to the target at', 'degreePerSecond', 30),
      margin: amount('Room around a target', 'degree', 2),
    })
    .prefault({}),
  photo: z
    .strictObject({ radius: amount('Reach', 'metre', 6), speed: amount('Speed', 'metrePerSecond', 3) })
    .prefault({}),
})
/** Configures camera behaviour independently of file metadata. */
export type CameraSettings = Omit<z.output<typeof settings>, 'id' | 'uid' | 'kind' | 'format'>

function requirement(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case 'too_small':
      return issue.inclusive ? `must be at least ${issue.minimum}` : `must be greater than ${issue.minimum}`
    case 'too_big':
      return issue.inclusive ? `must be at most ${issue.maximum}` : `must be less than ${issue.maximum}`
    case 'invalid_type':
      return issue.expected === 'number' ? 'must be a finite number' : `must be of type ${issue.expected}`
    case 'unrecognized_keys':
      return 'is unknown and should be removed'
    case 'invalid_value':
      return `must be ${issue.values.join(' or ')}`
    default:
      return issue.message
  }
}

/** Format 1 wrote the orbit camera's turn speed in radians per second. */
function inDegrees(file: unknown) {
  const { orbit } = file as { orbit?: { turnSpeed?: unknown } | null }
  if (typeof orbit?.turnSpeed !== 'number') return file
  return { ...(file as object), orbit: { ...orbit, turnSpeed: orbit.turnSpeed * degreesPerRadian } }
}

/** Validates versioned 3D camera settings. */
export const camerasKind: ContentKind<CameraSettings> = kind({
  name: 'cameras3D',
  format: 3,
  path: 'config/{id}.json',
  schema: settings,
  moreReferences: ({ rail }) => (rail?.id ? [{ kind: 'path3D', id: rail.id, path: ['rail', 'id'] }] : []),
  upgrades: { 1: inDegrees, 2: (file) => file },
  explain(issue, file) {
    const path = [...issue.path, ...(issue.code === 'unrecognized_keys' ? issue.keys.slice(0, 1) : [])]
    const name = path.join('.')
    // An older file is told the limit in the unit that it is written in.
    const inRadians = name === 'orbit.turnSpeed' && Number((file as { format?: unknown }).format ?? 1) === 1
    const said = inRadians && issue.code === 'too_big' ? { ...issue, maximum: fastestTurn } : issue
    return { path, message: `"${name || 'cameras'}" ${requirement(said)}.`, fix: '' }
  },
})

/** Validate 3D camera settings and fill in defaults.
 * @param data - Camera overrides, with turn speed in radians per second for the default format.
 * @example `cameras3D({ shoulder: { leadSeconds: 0.05 } })`
 */
export function cameras3D(data: unknown = {}): CameraSettings {
  const parsed = contentValue(camerasKind, data)
  return Object.fromEntries(
    Object.entries(parsed).filter(([key]) => !['kind', 'id', 'format', 'uid'].includes(key)),
  ) as CameraSettings
}
