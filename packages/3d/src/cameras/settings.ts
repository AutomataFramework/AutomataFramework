import type { Vector3D } from '@automataframework/core'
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
const orbitSchema = z.strictObject({
  distance: positive(5),
  pitch: pitch(-20),
  yaw: z.number().min(-180).max(180).default(0),
  playerTurns: z.boolean().default(true),
  lockYaw: z.boolean().default(false),
  lockPitch: z.boolean().default(false),
  turnSpeed: z
    .number()
    .positive()
    .max(20)
    .default(2)
    .transform((speed) => speed * 57.29577951308232),
  fieldOfView: fieldOfView(56),
  pitchLow: pitch(-80),
  pitchHigh: pitch(-5),
})
const settings = z.strictObject({
  format: z.literal(1).optional(),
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

export const camerasKind3D = z.unknown().transform((data, context): CameraSettings3D => {
  const result = settings.safeParse(data)
  if (result.success) {
    const { look, shoulder, orbit, blend, aimHelp, photo } = result.data
    return { look, shoulder, orbit, blend, aimHelp, photo }
  }
  for (const issue of result.error.issues) {
    const path = issue.code === 'unrecognized_keys' ? [...issue.path, issue.keys[0]!] : issue.path
    context.addIssue({
      code: 'custom',
      path,
      message: `"${path.join('.') || 'cameras'}" ${requirement(issue)}.`,
      params: { sentence: true, fix: '' },
    })
  }
  return z.NEVER
})

export function cameras3D(data: unknown = {}): CameraSettings3D {
  const result = camerasKind3D.safeParse(data)
  if (!result.success) throw new Error(result.error.issues[0]!.message)
  return result.data
}
