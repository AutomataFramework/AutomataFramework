import { rigFields, projectionSchema } from './fields.ts'
import {
  type FieldUnit,
  angleDegrees,
  field,
  fileUid,
  positiveNumber,
  secondOrderSchema,
  slugId,
  unitShare,
} from '@automataframework/core'
import { z } from 'zod'

const positive = (value: number) => positiveNumber().default(value)
const amount = (label: string, unit: FieldUnit, value: number) => field(positive(value), { label, unit })
const pitch = (label: string, value: number) =>
  field(angleDegrees(-89, 89).default(value), { label, unit: 'degree', control: 'angle' })
const fieldOfView = (value: number) =>
  field(angleDegrees(10, 120).default(value), { label: 'Field of view', unit: 'degree', control: 'angle' })
const flag = (label: string, value: boolean) => field(z.boolean().default(value), { label })
const share = (label: string, schema: z.ZodDefault<z.ZodNumber>) => field(schema, { label, unit: 'share' })
/** How fast the look's own speed changes. */
const change = (label: string, value: number) =>
  field(positive(value), { label, unitless: 'Degrees per second, each second' })
const dragged = 'Degrees for each part of the screen moved'
const nonnegative = (label: string, unit: FieldUnit, value: number) =>
  field(z.number().nonnegative().default(value), { label, unit })
const fraction = (label: string, value: number) => share(label, unitShare().default(value))
const response = (frequency: number, dampingRatio = 1, initialResponse = 0) =>
  secondOrderSchema({ frequency, dampingRatio, initialResponse }).prefault({})
export const fullDipSpeed = 20
function landingDip(firstPerson = false) {
  return z
    .strictObject({
      most: field((firstPerson ? z.number().max(0.1) : z.number()).nonnegative().default(firstPerson ? 0.1 : 0.25), {
        label: 'Dips at most',
        unit: 'metre',
      }),
      from: nonnegative('Dip start speed', 'metrePerSecond', firstPerson ? 4 : 5),
      full: amount('Full dip speed', 'metrePerSecond', firstPerson ? 18 : fullDipSpeed),
      response: response(3.2),
    })
    .refine(({ from, full }) => full > from, 'must reach full dip above the start speed')
    .prefault({})
}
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
  stickDeadZone: share('Stick dead zone', z.number().min(0).lt(1).default(0.25)),
  deadZone: share('Filtered look dead zone', z.number().min(0).lt(1).default(0.02)),
  holdSeconds: nonnegative('Hold look for', 'second', 0.06),
  releaseDecay: amount('Input decay', 'perSecond', 25),
  response: response(4.8, 0.9, 1),
  releaseYawDamping: amount('Yaw damping', 'perSecond', 10),
  releasePitchDamping: amount('Pitch damping', 'perSecond', 12),
  stopSpeed: nonnegative('Stop speed', 'degreePerSecond', 0.05),
  settleAngle: nonnegative('Settle angle', 'degree', 0.25),
  recenterSeconds: amount('Recentres in', 'second', 0.3),
  autoLevelSpeed: nonnegative('Pitch return speed', 'degreePerSecond', 0),
  autoLevelDelay: nonnegative('Pitch return delay', 'second', 1),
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
  dip: landingDip(),
  pointerSmoothing: flag('Smooth pointer input', true),
})
export const degreesPerRadian = 57.29577951308232
export const fastestTurn = 20
const orbitSchema = z.strictObject({
  projection: projectionSchema.optional(),
  dip: landingDip(),
  pointerSmoothing: flag('Smooth pointer input', true),
  leadSeconds: nonnegative('Looks ahead by', 'second', 0),
  airBand: amount('Free room in the air', 'metre', 1.2),
  widenMost: nonnegative('Widens at most', 'degree', 5),
  distance: amount('Distance', 'metre', 5),
  pitch: pitch('Pitch', -20),
  yaw: field(angleDegrees(-180, 180).default(0), { label: 'Yaw', unit: 'degree', control: 'angle' }),
  playerTurns: flag('The player turns it', true),
  lockYaw: flag('Yaw is locked', false),
  lockPitch: flag('Pitch is locked', false),
  turnSpeed: field(
    positiveNumber()
      .max(fastestTurn * degreesPerRadian)
      .default(2 * degreesPerRadian),
    { label: 'Turn speed', unit: 'degreePerSecond', step: 1 },
  ),
  fieldOfView: fieldOfView(56),
  pitchLow: pitch('Lowest pitch', -80),
  pitchHigh: pitch('Highest pitch', -5),
})
const firstPersonSchema = z.strictObject({
  projection: projectionSchema.optional(),
  headHeight: field(positiveNumber().optional(), { label: 'Eye height', unit: 'metre' }),
  neckUp: nonnegative('Eye above neck', 'metre', 0.1),
  neckForward: nonnegative('Eye ahead of neck', 'metre', 0.08),
  fieldOfView: fieldOfView(68),
  fieldOfViewMost: field(angleDegrees(10, 120).default(80), { label: 'Widest field of view', unit: 'degree' }),
  pitchLow: pitch('Lowest pitch', -80),
  pitchHigh: pitch('Highest pitch', 85),
  near: amount('Near plane', 'metre', 0.05),
  armRadius: amount('Room around the camera', 'metre', 0.16),
  armLeast: nonnegative('Shortest arm', 'metre', 0),
  pointerSmoothing: flag('Smooth pointer input', false),
  strafeRoll: nonnegative('Sideways roll', 'degree', 1.8),
  turnRoll: nonnegative('Turn roll', 'degree', 0.8),
  rollResponse: response(5.5, 0.85),
  bobVertical: nonnegative('Vertical bob', 'metre', 0.028),
  bobHorizontal: nonnegative('Horizontal bob', 'metre', 0.016),
  bobNod: nonnegative('Bob nod', 'degree', 0.4),
  bobResponse: response(4),
  strideLength: amount('Stride length', 'metre', 1),
  sprintWiden: field(angleDegrees(6, 10).default(8), { label: 'Sprint widening', unit: 'degree' }),
  sprintResponse: response(3.5),
  dip: landingDip(true),
  dipNod: nonnegative('Landing nod', 'degree', 2.5),
  hideHead: flag('Hide head', true),
})
// Zod's partial() still supplies each missing field's default. An override must inherit it from the rig.
function overrides(schema: z.ZodObject) {
  const fields: Record<string, z.ZodType> = {}
  for (const [key, value] of Object.entries(schema.shape)) {
    if (value instanceof z.ZodPrefault && value.unwrap() instanceof z.ZodObject)
      fields[key] = overrides(value.unwrap() as z.ZodObject).optional()
    else if (value instanceof z.ZodDefault || value instanceof z.ZodPrefault)
      fields[key] = (value.unwrap() as z.ZodType).optional().meta(value.meta() ?? {})
    else fields[key] = value
  }
  return z.strictObject(fields)
}
export const modeOverrides = z.union([
  overrides(orbitSchema),
  overrides(shoulderSchema),
  overrides(firstPersonSchema),
  rigFields.rail.unwrap(),
  rigFields.fixed.unwrap(),
])
export const settings = z.strictObject({
  ...rigFields,
  format: field(z.literal(4), { label: 'Format', control: 'hidden' }),
  id: field(slugId.min(1).optional(), { label: 'Id' }),
  uid: fileUid,
  kind: field(z.literal('cameras3D').optional(), { label: 'Kind', control: 'hidden' }),
  look: lookSchema.prefault({}),
  follow: z
    .strictObject({
      response: response(3.8, 1, 2),
      bypassBelowSpeed: nonnegative('Bypass below', 'metrePerSecond', 7),
      bypassAboveSpeed: amount('Resume above', 'metrePerSecond', 8.5),
      leadResponse: response(1.77),
    })
    .refine(
      ({ bypassBelowSpeed, bypassAboveSpeed }) => bypassBelowSpeed < bypassAboveSpeed,
      'must resume above the bypass speed',
    )
    .prefault({}),
  anchor: z
    .strictObject({
      enabled: flag('Anchor to ground', true),
      reanchorHeight: amount('Reanchor height', 'metre', 1),
      probeDistance: amount('Probe distance', 'metre', 12),
      response: response(4, 1, 2),
    })
    .prefault({}),
  softZone: z
    .strictObject({
      enabled: flag('Use screen framing', true),
      deadWidth: fraction('Dead width', 0.08),
      deadHeight: fraction('Dead height', 0.07),
      softWidth: fraction('Soft width', 0.24),
      softHeight: fraction('Soft height', 0.21),
      damping: amount('Correction time', 'second', 1.33),
      hysteresis: fraction('Correction margin', 0.013),
    })
    .refine(
      (zone) => zone.deadWidth <= zone.softWidth && zone.deadHeight <= zone.softHeight,
      'must fit the dead zone inside the soft zone',
    )
    .prefault({}),
  arm: z.strictObject({ recoverResponse: response(3.5) }).prefault({}),
  feel: z.strictObject({ widenResponse: response(3) }).prefault({}),
  firstPerson: firstPersonSchema.prefault({}),
  shoulder: shoulderSchema.prefault({}),
  orbit: orbitSchema.prefault({}),
  blend: z
    .strictObject({ seconds: amount('Length', 'second', 0.6), cutDistance: amount('Cut distance', 'metre', 12) })
    .prefault({}),
  aimHelp: z
    .strictObject({
      range: amount('Range', 'metre', 40),
      slow: fraction('Slows the look by', 0.6),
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
