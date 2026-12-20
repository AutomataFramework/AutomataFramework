import { ticksFromSeconds, type Vector3D } from '@automataframework/core'
import { z } from 'zod'

const amount = z.number().nonnegative()
const ticks = z.int().nonnegative()
const share = amount.max(1)
const grace = ticksFromSeconds(0.28)

export const floatingSchema3D = z
  .strictObject({
    hoverFrequency: amount.max(10).default(3),
    dampingRatio: share.default(1),
    heightTolerance: amount.default(0.12),
    settleSpeed: amount.default(0.6),
    edgeSlop: amount.default(0.25),
    edgeSpeedBonus: amount.default(0.4),
    edgeExtraSpeed: amount.default(0.25),
    maxUpSpeed: amount.default(20),
    maxDownSpeed: amount.default(30),
    leanRays: z.int().min(1).max(5).default(2),
    groundedFrames: z.int().positive().default(4),
    radius: z.number().positive().default(0.3),
    height: z.number().positive().default(1.2),
    hoverHeight: amount.default(0.5),
    rayRing: amount.default(0.2),
    reach: amount.default(0.35),
    groundMask: z.array(z.string().min(1)).default(() => ['world']),
  })
  .refine((settings) => settings.height >= 2 * settings.radius, 'Make the capsule at least as tall as its diameter.')

const movement = z.strictObject({
  speed: amount.default(5),
  acceleration: amount.default(40),
  deceleration: amount.default(50),
  airSteer: amount.default(0.35),
  groundFriction: amount.default(8),
  airFriction: amount.default(0.5),
  slopeLimit: amount.default(45),
  sprint: amount.default(1.5),
  turnRate: amount.default(720),
  leanShare: share.default(0.5),
  leanMost: amount.default(20),
  markReach: amount.default(30),
  jumpSpeed: amount.default(6.5),
  coyoteTicks: ticks.default(grace),
  jumpBufferTicks: ticks.default(grace),
  airJumps: ticks.default(0),
  landAirTicks: ticks.default(6),
  landDrop: amount.default(0.3),
  appearTicks: ticks.default(30),
  hopCut: share.default(0.5),
  apexSpeed: amount.default(1),
  apexGravity: amount.default(0.5),
  cornerNudge: amount.default(0.12),
})

export const movementSchema3D = z.strictObject({
  format: z.literal(1).default(1),
  id: z.string().min(1).default('movement'),
  kind: z.literal('movement3D').default('movement3D'),
  floating: floatingSchema3D.prefault({}),
  movement: movement.prefault({}),
})

export function movement3D(data: unknown) {
  return movementSchema3D.parse(data)
}

export type FloatingSettings3D = z.input<typeof floatingSchema3D>
export type MovementSettings3D = z.input<typeof movement>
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
