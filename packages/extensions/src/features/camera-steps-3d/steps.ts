import { z } from 'zod'

const coordinate = z.number('Use a finite number.')
const point = z.strictObject({ x: coordinate, y: coordinate, z: coordinate }, 'Give x, y and z coordinates.')
const seconds = z
  .number('Use a finite number of seconds.')
  .gt(0, 'Use more than 0 seconds.')
  .max(600, 'Use at most 600 seconds.')
const handover = z
  .number('Use a finite number of seconds.')
  .min(0, 'Use 0 or more seconds.')
  .max(600, 'Use at most 600 seconds.')
  .optional()
const timing = { seconds, ease: z.enum(['smooth', 'straight'], 'Use "smooth" or "straight".').optional() }
const along = z.number('Use a finite place on the rail.').nonnegative('Use a place from 0 onwards.').optional()
const scenePath = z.string('Give a scene object path.').trim().min(1, 'Give a scene object path.')
const shot = {
  position3D: point.optional(),
  target3D: point.optional(),
  object: scenePath.optional(),
  fieldOfView: z
    .number('Use a finite angle in degrees.')
    .min(10, 'Use at least 10 degrees.')
    .max(120, 'Use at most 120 degrees.')
    .optional(),
}
function oneShot({ object, position3D, target3D }: z.infer<typeof cut>) {
  return object === undefined ? !!position3D && !!target3D : !position3D && !target3D
}
const cut = z.strictObject(shot)
const chooseShot = 'Give either "object" or both "position3D" and "target3D".'
const degrees = z
  .number('Use a finite angle in degrees.')
  .refine((value) => value !== 0 && Math.abs(value) <= 720, 'Use a nonzero angle from -720 to 720 degrees.')

function parameters<Shape extends z.ZodType>(schema: Shape) {
  return z.unknown().transform((value, check) => {
    const result = schema.safeParse(value)
    if (result.success) return result.data
    const issue = result.error.issues[0]!
    const extra = issue.code === 'unrecognized_keys' ? issue.keys[0] : undefined
    const path = extra === undefined ? issue.path : [...issue.path, extra]
    const field = path.length ? `"${path.join('.')}"` : 'The camera shot'
    const message = extra === undefined ? `${field} is invalid.` : `${field} is unknown.`
    const fix = extra === undefined ? issue.message : `Remove "${extra}".`
    check.addIssue({ code: 'custom', path, message, params: { sentence: true, fix } })
    return z.NEVER
  })
}

export const cameraStepParams3D = Object.freeze({
  'camera.cut': parameters(cut.refine(oneShot, chooseShot)),
  'camera.move': parameters(z.strictObject({ ...shot, ...timing }).refine(oneShot, chooseShot)),
  'camera.orbit': parameters(z.strictObject({ around3D: point, degrees, ...timing })),
  'camera.rail': parameters(
    z.strictObject({ rail: scenePath, from: along, to: along, target3D: point.optional(), ...timing }),
  ),
  'camera.blend': parameters(z.strictObject({ camera: scenePath, seconds: handover })),
  'camera.reset': parameters(z.strictObject({ seconds: handover })),
})
