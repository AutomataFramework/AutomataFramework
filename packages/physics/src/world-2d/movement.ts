import {
  field,
  fileUid,
  kind,
  ticksFromSeconds,
  contentValue,
  type FieldUnit,
  type JumpTimers,
  type Vector2D,
  type DeepReadonly,
} from '@automataframework/core'
import { responseFields, upgradeMovement, checkHover } from '../shared/movement.ts'
import { z } from 'zod'
import { controller } from '../shared/fields.ts'

const amount = z.number().nonnegative()
const share = amount.max(1)
const positive = z.number().positive()
const ticks = z.int().nonnegative()
const grace = ticksFromSeconds(0.28)
const setting = <Schema extends z.ZodType>(schema: Schema, label: string, unit: FieldUnit) =>
  field(schema, { label, unit })
const speed = 'pixelPerSecond'
const floating = z
  .strictObject({
    radius: setting(positive.default(4.8), 'Radius', 'pixel'),
    height: setting(positive.default(19.2), 'Height', 'pixel'),
    hoverHeight: setting(amount.default(8), 'Hovers at', 'pixel'),
    raySpan: setting(amount.default(3.2), 'Spacing between rays', 'pixel'),
    reach: setting(amount.default(5.6), 'Reach below', 'pixel'),
    hoverFrequency: setting(amount.max(30).default(3), 'Stiffness of the hover', 'hertz'),
    crushTicks: setting(z.int().positive().default(3), 'Crushed after', 'tick'),
    dampingRatio: setting(amount.max(2).default(1), 'Damping of the hover', 'share'),
    heightTolerance: setting(amount.default(0.1), 'Room above ground', 'pixel'),
    settleSpeed: setting(amount.default(1), 'Settles below', speed),
    maxUpSpeed: setting(amount.default(320), 'Fastest rise', speed),
    maxDownSpeed: setting(amount.default(480), 'Fastest fall', speed),
    groundedFrames: setting(z.int().positive().default(2), 'Grounded after', 'tick'),
    groundMask: field(
      z.array(z.string().min(1)).default(() => ['world']),
      { label: 'Stands on layers' },
    ),
  })
  .refine((value) => value.height >= 2 * value.radius, 'Make the capsule at least as tall as its diameter.')

export const movementRules = z.strictObject({
  ...responseFields(false),
  speed: setting(amount.default(80), 'Speed', speed),
  acceleration: setting(amount.default(640), 'Speeds up by', 'pixelPerSecondSquared'),
  deceleration: setting(amount.default(800), 'Slows down by', 'pixelPerSecondSquared'),
  airSteer: setting(share.default(0.6), 'Steering in the air', 'share'),
  groundFriction: setting(amount.default(8), 'Friction on the ground', 'perSecond'),
  airFriction: setting(amount.default(0.5), 'Friction in the air', 'perSecond'),
  slopeLimit: setting(amount.max(90).default(45), 'Steepest slope', 'degree'),
  jumpSpeed: setting(amount.default(104), 'Jump speed', speed),
  coyoteTicks: setting(ticks.default(grace), 'Can still jump after an edge', 'tick'),
  jumpBufferTicks: setting(ticks.default(grace), 'Remembers a jump press', 'tick'),
  airJumps: setting(ticks.default(0), 'Jumps in the air', 'count'),
  hopCut: setting(share.default(0.5), 'Speed kept by a short hop', 'share'),
  apexSpeed: setting(amount.default(16), 'Light at the top below', speed),
  apexGravity: setting(share.default(0.5), 'Gravity at the top', 'share'),
  cornerNudge: setting(amount.default(1.92), 'Slides past corners by', 'pixel'),
  dropTicks: setting(ticks.default(24), 'Drops through floors for', 'tick'),
  wallSlideSpeed: setting(amount.optional(), 'Slides down walls at', speed),
  wallJump: field(
    z.strictObject({ away: setting(amount, 'Away', speed), up: setting(amount, 'Up', speed) }).optional(),
    { label: 'Wall jump' },
  ),
  landDrop: setting(amount.optional(), 'Lands after a drop of', 'pixel'),
  appearTicks: setting(ticks.default(30), 'Appears in', 'tick'),
  stepDistance: setting(positive.optional(), 'Distance per step', 'pixel'),
})
/** Validates planar character movement settings. */
export const movementSchema2D = z.strictObject({
  format: field(z.literal(2).default(2), { label: 'Format', control: 'hidden' }),
  id: field(z.string().min(1).default('movement'), { label: 'Id' }),
  uid: fileUid,
  kind: field(z.literal('movement2D').default('movement2D'), { label: 'Kind', control: 'hidden' }),
  mode: field(z.enum(['sideView', 'topDown']).default('sideView'), { label: 'View' }),
  floating: floating.prefault({}),
  movement: movementRules.prefault({}),
})
export const movementKind2D = kind<z.output<typeof movementSchema2D>>({
  name: 'movement2D',
  format: 2,
  upgrades: { 1: upgradeMovement(false) },
  check: checkHover,
  path: 'config/{id}.json',
  schema: movementSchema2D,
})
/**
 * Reads and validates 2D movement settings.
 * @param data - Movement configuration.
 */
export function movement2D(data: unknown) {
  return typeof data === 'object' && data !== null && 'format' in data && data.format === 1
    ? contentValue(movementKind2D, data)
    : movementSchema2D.parse(data)
}
export const characterController2D = controller('movement2D')
/** Configures a 2D character controller component. */
export type CharacterController2D = z.input<typeof characterController2D>
/** Tunes the floating response of a planar capsule. */
export type FloatingSettings2D = DeepReadonly<z.input<typeof floating>>
/** Specifies input settings for planar movement. */
export type MovementSettings2D = z.input<typeof movementRules>
/** Holds resolved movement rules for a planar character. */
export type Movement2D = Pick<z.output<typeof movementSchema2D>, 'id' | 'uid' | 'format' | 'kind'> & {
  mode?: 'sideView' | 'topDown'
  floating?: FloatingSettings2D
  movement?: MovementSettings2D
}
/** Describes movement controls for a 2D character. */
export type CharacterInput2D = { direction2D: Vector2D; jumpHeld: boolean; jumpPressed: boolean; dropDown: boolean }
/** Tracks a planar controller's body, jump timing and airborne state. */
export type FloatingCapsule2D = {
  id: string
  mode: 'sideView' | 'topDown'
  floating: z.output<typeof floating>
  jump: JumpTimers
  air: { ticks: number; peak: number; fallSpeed: number; takeoff?: number }
  lastLandTick?: number
  steering?: { acceleration2D: Vector2D; previousTarget2D: Vector2D }
  crushedTicks: number
  supported?: boolean
  lastSupportTick?: number
  ignoreSupportUntil?: number
  grounded: boolean
  steadyFrames: number
  hits: number
  ground: string | null
  slopeNormal2D: Vector2D
  facing2D: Vector2D
  standingOn: string | null
  dropUntil: number
  landed: { tick: number; drop: number; speed: number; ground: string; position2D: Vector2D } | null
  appeared: number
  distanceSinceStep: number
}
