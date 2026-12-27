import { type FieldUnit, type Vector3D, field, ticksFromSeconds, fileUid } from '@automataframework/core'
import { z } from 'zod'

const amount = z.number().nonnegative()
const ticks = z.int().nonnegative()
const share = amount.max(1)
const setting = <Schema extends z.ZodType>(schema: Schema, label: string, unit: FieldUnit) =>
  field(schema, { label, unit })
const perSecond = 'metrePerSecond'
const perSecondSquared = 'metrePerSecondSquared'
const grace = ticksFromSeconds(0.28)

export const floatingSchema3D = z
  .strictObject({
    hoverFrequency: setting(amount.max(10).default(3), 'Stiffness of the hover', 'hertz'),
    dampingRatio: setting(share.default(1), 'Damping of the hover', 'share'),
    heightTolerance: setting(amount.default(0.12), 'Room above the ground', 'metre'),
    settleSpeed: setting(amount.default(0.6), 'Settles below', perSecond),
    edgeSlop: setting(amount.default(0.25), 'More room at an edge', 'metre'),
    edgeSpeedBonus: setting(amount.default(0.4), 'More speed at an edge', perSecond),
    edgeExtraSpeed: setting(amount.default(0.25), 'Speed that still holds', perSecond),
    maxUpSpeed: setting(amount.default(20), 'Fastest rise', perSecond),
    maxDownSpeed: setting(amount.default(30), 'Fastest fall', perSecond),
    leanRays: setting(z.int().min(1).max(5).default(2), 'Rays that must hit to lean', 'count'),
    groundedFrames: setting(z.int().positive().default(4), 'Grounded after', 'tick'),
    radius: setting(z.number().positive().default(0.3), 'Radius', 'metre'),
    height: setting(z.number().positive().default(1.2), 'Height', 'metre'),
    hoverHeight: setting(amount.default(0.5), 'Hovers at', 'metre'),
    rayRing: setting(amount.default(0.2), 'Ring of the rays', 'metre'),
    reach: setting(amount.default(0.35), 'Reach below', 'metre'),
    groundMask: field(
      z.array(z.string().min(1)).default(() => ['world']),
      { label: 'Stands on layers' },
    ),
  })
  .refine((settings) => settings.height >= 2 * settings.radius, 'Make the capsule at least as tall as its diameter.')

const movement = z.strictObject({
  stepDistance: setting(z.number().positive().optional(), 'Distance per step', 'metre'),
  speed: setting(amount.default(5), 'Speed', perSecond),
  acceleration: setting(amount.default(40), 'Speeds up by', perSecondSquared),
  deceleration: setting(amount.default(50), 'Slows down by', perSecondSquared),
  airSteer: setting(amount.default(0.35), 'Steering in the air', 'share'),
  groundFriction: setting(amount.default(8), 'Friction on the ground', 'perSecond'),
  airFriction: setting(amount.default(0.5), 'Friction in the air', 'perSecond'),
  slopeLimit: setting(amount.default(45), 'Steepest slope', 'degree'),
  sprint: field(amount.default(1.5), { label: 'Sprint', unitless: 'Times the speed' }),
  turnRate: setting(amount.default(720), 'Turns at', 'degreePerSecond'),
  leanShare: setting(share.default(0.5), 'Leans with the slope', 'share'),
  leanMost: setting(amount.default(20), 'Leans at most', 'degree'),
  markReach: setting(amount.default(30), 'Landing mark reaches', 'metre'),
  jumpSpeed: setting(amount.default(6.5), 'Jump speed', perSecond),
  coyoteTicks: setting(ticks.default(grace), 'Can still jump after an edge', 'tick'),
  jumpBufferTicks: setting(ticks.default(grace), 'Remembers a jump press', 'tick'),
  airJumps: setting(ticks.default(0), 'Jumps in the air', 'count'),
  landAirTicks: setting(ticks.default(6), 'Lands after air time of', 'tick'),
  landDrop: setting(amount.default(0.3), 'Lands after a drop of', 'metre'),
  appearTicks: setting(ticks.default(30), 'Appears in', 'tick'),
  hopCut: setting(share.default(0.5), 'Speed kept by a short hop', 'share'),
  apexSpeed: setting(amount.default(1), 'Light at the top below', perSecond),
  apexGravity: setting(amount.default(0.5), 'Gravity at the top', 'share'),
  cornerNudge: setting(amount.default(0.12), 'Slides past corners by', 'metre'),
})

/** Validates spatial character movement settings. */
export const movementSchema3D = z.strictObject({
  format: field(z.literal(1).default(1), { label: 'Format', control: 'hidden' }),
  id: field(z.string().min(1).default('movement'), { label: 'Id' }),
  uid: fileUid,
  kind: field(z.literal('movement3D').default('movement3D'), { label: 'Kind', control: 'hidden' }),
  floating: floatingSchema3D.prefault({}),
  movement: movement.prefault({}),
})

/**
 * Reads and validates 3D movement settings.
 * @param data - Movement configuration.
 */
export function movement3D(data: unknown) {
  return movementSchema3D.parse(data)
}

/** Tunes the floating response of a spatial capsule. */
export type FloatingSettings3D = z.input<typeof floatingSchema3D>
/** Configures movement for a spatial character. */
export type MovementSettings3D = z.input<typeof movement>
/** Tracks a spatial character's body and floating controller state. */
export type FloatingCapsule3D = {
  id: string
  floating: z.output<typeof floatingSchema3D>
  grounded: boolean
  steadyFrames: number
  slopeNormal3D: Vector3D
  hits: number
  ground: string | null
  facing3D: Vector3D
  landed: { tick: number; drop: number; speed: number; ground: string; position3D: Vector3D } | null
}
