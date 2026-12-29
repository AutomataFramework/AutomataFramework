import { angleDegrees, describeZodIssue, positiveNumber } from '@automataframework/core'
import { z } from 'zod'
import { schemaWords } from '../lib/file-issues.ts'

const coordinate = z.number('Use a finite number.')
const point = z.strictObject({ x: coordinate, y: coordinate, z: coordinate }, 'Give x, y and z coordinates.')
function bounded(schema: z.ZodNumber, invalid: string, low: string, high: string) {
  return schema.clone({
    ...schema.def,
    error: ({ code }: { code: string }) => (code === 'too_small' ? low : code === 'too_big' ? high : invalid),
  })
}
const finiteTime = 'Use a finite number of seconds.'
const timeLimit = 'Use at most 600 seconds.'
const seconds = bounded(positiveNumber().max(600), finiteTime, 'Use more than 0 seconds.', timeLimit)
const handover = bounded(z.number().min(0).max(600), finiteTime, 'Use 0 or more seconds.', timeLimit).optional()
const timing = { seconds, ease: z.enum(['smooth', 'straight'], 'Use "smooth" or "straight".').optional() }
const along = z.number('Use a finite place on the rail.').nonnegative('Use a place from 0 onwards.').optional()
const scenePath = z.string('Give a scene object path.').trim().min(1, 'Give a scene object path.')
const fieldOfView = bounded(
  angleDegrees(10, 120),
  'Use a finite angle in degrees.',
  'Use at least 10 degrees.',
  'Use at most 120 degrees.',
)
const shot = {
  position3D: point.optional(),
  target3D: point.optional(),
  object: scenePath.optional(),
  fieldOfView: fieldOfView.optional(),
}
function oneShot({ object, position3D, target3D }: z.infer<typeof cut>) {
  return object === undefined ? !!position3D && !!target3D : !position3D && !target3D
}
const cut = z.strictObject(shot)
const chooseShot = 'Give either "object" or both "position3D" and "target3D".'
const degrees = z
  .number('Use a finite angle in degrees.')
  .refine((value) => value !== 0 && Math.abs(value) <= 720, 'Use a nonzero angle from -720 to 720 degrees.')

/** Validates parameters for a scripted camera step. */
export const cameraStepParams = Object.freeze({
  'camera.cut': cut.refine(oneShot, chooseShot),
  'camera.move': z.strictObject({ ...shot, ...timing }).refine(oneShot, chooseShot),
  'camera.orbit': z.strictObject({ around3D: point, degrees, ...timing }),
  'camera.rail': z.strictObject({ rail: scenePath, from: along, to: along, target3D: point.optional(), ...timing }),
  'camera.blend': z.strictObject({ camera: scenePath, seconds: handover }),
  'camera.reset': z.strictObject({ seconds: handover }),
})

/** A camera step's first mistake in plain words, or nothing when its fields are right. */
export function cameraStepProblem(schema: z.ZodType, params: unknown) {
  const issue = schema.safeParse(params).error?.issues[0]
  if (!issue) return undefined
  const extra = issue.code === 'unrecognized_keys' ? issue.keys[0] : undefined
  const path = extra === undefined ? issue.path : [...issue.path, extra]
  const field = path.length ? `"${path.join('.')}"` : 'The camera shot'
  return extra === undefined
    ? { path, message: `${field} is invalid.`, fix: describeZodIssue(issue, schemaWords) }
    : { path, message: `${field} is unknown.`, fix: `Remove "${extra}".` }
}
