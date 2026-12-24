import { type ContentKind, type Vector3D, contentValue, field, kind } from '@automataframework/core'
import { z } from 'zod'

export type CameraTarget3D = {
  body: string
  position3D: Vector3D
  facing3D: Vector3D
  velocity3D: Vector3D
  grounded: boolean
  landed: number
}

const positive = (value: number) => z.number().positive().default(value)
const pitch = (value: number) => z.number().min(-89).max(89).default(value)
const fieldOfView = (value: number) => z.number().min(10).max(120).default(value)
const lookSchema = z.strictObject({
  stickSpeed: z.strictObject({ x: positive(180), y: positive(120) }).prefault({}),
  dragSpeed: positive(40),
  mouseSpeed: positive(25),
  flipVertical: z.boolean().default(false),
  deadZone: z.number().min(0).lt(1).default(0.25),
  speedUp: positive(900),
  slowDown: positive(1200),
})
const tiers = z
  .strictObject({ near: positive(0.95), middle: positive(1.35), far: positive(1.85) })
  .refine(({ near, middle, far }) => near < middle && middle < far, {
    message: 'must put near below middle and middle below far',
  })
const shoulderSchema = z.strictObject({
  fieldOfView: fieldOfView(52),
  restTier: z.enum(['middle', 'far']).default('middle'),
  tiers: tiers.prefault({}),
  pitchLow: pitch(-60),
  pitchHigh: pitch(70),
  restPitch: pitch(-10),
  recenterSeconds: positive(0.3),
  boxAcross: positive(0.8),
  boxAlong: positive(0.8),
  airBand: positive(1.2),
  headHeight: positive(1.55),
  shoulder: positive(0.44),
  leadSeconds: positive(0.2),
  leadMost: positive(1.2),
  armRadius: positive(0.3),
  armMask: z.array(z.string().min(1)).default(['world']),
  give: positive(0.4),
  armLeast: positive(0.3),
  widenMost: positive(15),
  widenFrom: positive(5),
  widenFull: positive(7.5),
  dipMost: positive(0.25),
  dipFrom: positive(6),
})
const degreesPerRadian = 57.29577951308232
const fastestTurn = 20
const orbitSchema = z.strictObject({
  distance: positive(5),
  pitch: pitch(-20),
  yaw: z.number().min(-180).max(180).default(0),
  playerTurns: z.boolean().default(true),
  lockYaw: z.boolean().default(false),
  lockPitch: z.boolean().default(false),
  turnSpeed: field(
    z
      .number()
      .positive()
      .max(fastestTurn * degreesPerRadian)
      .default(2 * degreesPerRadian),
    { label: 'Turn speed', unit: 'degreePerSecond', step: 1 },
  ),
  fieldOfView: fieldOfView(56),
  pitchLow: pitch(-80),
  pitchHigh: pitch(-5),
})
const settings = z.strictObject({
  format: z.literal(2),
  id: z.string().min(1).optional(),
  kind: z.literal('cameras3D').optional(),
  look: lookSchema.prefault({}),
  shoulder: shoulderSchema.prefault({}),
  orbit: orbitSchema.prefault({}),
  blend: z.strictObject({ seconds: positive(0.6), cutDistance: positive(12) }).prefault({}),
  aimHelp: z
    .strictObject({
      range: positive(40),
      slow: z.number().min(0).max(1).default(0.6),
      leanSpeed: positive(30),
      margin: positive(2),
    })
    .prefault({}),
  photo: z.strictObject({ radius: positive(6), speed: positive(3) }).prefault({}),
})
export type CameraSettings3D = Omit<z.output<typeof settings>, 'id' | 'kind' | 'format'>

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

export const camerasKind3D: ContentKind<CameraSettings3D> = kind({
  name: 'cameras3D',
  format: 2,
  path: 'config/{id}.json',
  schema: settings,
  upgrades: { 1: inDegrees },
  explain(issue, file) {
    const path = [...issue.path, ...(issue.code === 'unrecognized_keys' ? issue.keys.slice(0, 1) : [])]
    const name = path.join('.')
    // An older file is told the limit in the unit that it is written in.
    const inRadians = name === 'orbit.turnSpeed' && (file as { format?: unknown }).format !== 2
    const said = inRadians && issue.code === 'too_big' ? { ...issue, maximum: fastestTurn } : issue
    return { path, message: `"${name || 'cameras'}" ${requirement(said)}.`, fix: '' }
  },
})

/** Settings written in code. Without a `format` line they are format 1, so `turnSpeed` is in radians per second. */
export function cameras3D(data: unknown = {}): CameraSettings3D {
  const { look, shoulder, orbit, blend, aimHelp, photo } = contentValue(camerasKind3D, data)
  return { look, shoulder, orbit, blend, aimHelp, photo }
}
