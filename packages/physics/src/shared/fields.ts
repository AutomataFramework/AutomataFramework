import { z } from 'zod'
import { field, recordId } from '@automataframework/core'

export const controller = (reference: 'movement2D' | 'movement3D') =>
  z.strictObject({
    movement: field(z.string().min(1).optional(), { label: 'Movement', reference }),
  })

const bodyType = z.enum(['static', 'rigidbody', 'kinematic'])
/** Selects how a rigid body responds to motion. */
export type BodyType = z.infer<typeof bodyType>

export const bodyFields = Object.freeze({
  type: field(bodyType, { label: 'Type' }),
  movedBy: field(z.enum(['velocity', 'position']).optional(), { label: 'Moved by' }),
  lockRotation: field(z.boolean().optional(), { label: 'Never turns' }),
  gravityScale: field(z.number().optional(), { label: 'Gravity', unitless: 'Times the gravity of the world' }),
})

export function validMotion(body: { type: BodyType; movedBy?: string | undefined }) {
  return body.type === 'kinematic' || body.movedBy === undefined
}

export const motionIssue = Object.freeze({ path: ['movedBy'], message: 'Only a kinematic body can specify movedBy.' })

export const shapeFields = Object.freeze({
  id: recordId,
  layer: field(z.string().min(1).optional(), { label: 'Layer' }),
  mask: field(z.array(z.string().min(1)).optional(), { label: 'Meets layers' }),
  sensor: field(z.boolean().optional(), { label: 'Only senses' }),
  friction: field(z.number().nonnegative().optional(), { label: 'Friction', unitless: 'A coefficient' }),
  bounce: field(z.number().nonnegative().optional(), { label: 'Bounce', unit: 'share' }),
  ground: field(z.string().min(1).optional(), { label: 'Ground' }),
})

export const layerName = z.string().min(1, { abort: true })
export const layers = field(
  z
    .array(layerName)
    .default(['world', 'props'])
    .refine((names) => names.length <= 16, 'Use at most 16 physics layers including world.')
    .refine((names) => names.includes('world'), 'Add "world" to the physics layers.')
    .refine((names) => new Set(names).size === names.length, 'Name each physics layer once.'),
  { label: 'Layers' },
)
