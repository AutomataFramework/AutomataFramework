import {
  secondOrderAngleState,
  secondOrderState,
  secondOrderState3D,
  secondsFromTicks,
  type SecondOrderAngleState,
  type SecondOrderState,
  type SecondOrderState3D,
  type Vector3D,
  type Vector2D,
} from '@automataframework/core'
import { cameras3D, type CameraSettings, type CameraTarget } from '../camera-content/settings.ts'
import { degreesPerRadian } from '../camera-settings/schema.ts'
import { shorterTurn } from '../cameras/angles.ts'
import type { AimTarget } from '../cameras/aim.ts'
import type { WallFades } from '../cameras/fade.ts'
import type { LookInput } from '../cameras/look.ts'

export const defaults = cameras3D()
export const seconds = secondsFromTicks(1)
export const radians = (angle: number) => angle / degreesPerRadian
export const drawn = (angle: number) => shorterTurn(0, angle * degreesPerRadian)

/** One tick of controls, subject motion and optional scene influences. */
export type FollowLookInput = {
  target: CameraTarget
  look: LookInput
  recenter: boolean
  aimTargets?: AimTarget[]
  fadeable?: readonly string[]
  widen?: number
}

/** Saved tracking state. Assign yaw or pitch in degrees to redirect the next step. */
export type FollowLookCamera = {
  mode: 'orbit' | 'shoulder' | 'firstPerson'
  yaw: number
  pitch: number
  yawState: SecondOrderAngleState
  pitchState: SecondOrderAngleState
  yawTarget: number
  pitchTarget: number
  look: { across: number; up: number; activeUntil: number; stickSpeed: number; verticalSpeed: number }
  recenter: { startTick: number; fromYaw: number; fromPitch: number } | null
  pivot3D: SecondOrderState3D
  follow3D: Vector3D | null
  anchor: SecondOrderState
  anchorGround: number
  lead3D: SecondOrderState3D
  zone: { correctingAcross: boolean; correctingUp: boolean }
  bypassing: boolean
  arm: SecondOrderState
  widen: SecondOrderState
  dip: SecondOrderState
  stride: number
  eye?: {
    offset3D: Vector3D
    headRadius?: number
    minimumY?: number
    subject: number
    pace: number
    strafe: number
    landing: number
    stridePhase: number
  }
  tier: keyof CameraSettings['shoulder']['tiers']
  floorY: number
  compassYaw: number
  aimStrength: number
  holds: WallFades
  fades: WallFades
}

/**
 * Starts a camera at rest. The first step places the pivot on its subject.
 * @param mode - View to use.
 * @param settings - Starting angles, height and arm length.
 */
export function createFollowLookCamera(
  mode: FollowLookCamera['mode'],
  settings: CameraSettings = defaults,
): FollowLookCamera {
  const { orbit, shoulder, firstPerson } = settings
  const yawTarget = radians(mode === 'orbit' ? orbit.yaw : 0)
  const pitchTarget = radians(mode === 'orbit' ? orbit.pitch : mode === 'shoulder' ? shoulder.restPitch : 0)
  const tier = shoulder.restTier
  const distance = mode === 'orbit' ? orbit.distance : mode === 'shoulder' ? shoulder.tiers[tier] : 0
  return {
    mode,
    yaw: drawn(yawTarget),
    pitch: drawn(pitchTarget),
    compassYaw: drawn(yawTarget),
    yawTarget,
    pitchTarget,
    yawState: secondOrderAngleState(yawTarget),
    pitchState: secondOrderAngleState(pitchTarget),
    look: { across: 0, up: 0, activeUntil: -1, stickSpeed: 0, verticalSpeed: 0 },
    recenter: null,
    pivot3D: secondOrderState3D({
      x: mode === 'shoulder' ? shoulder.shoulder : 0,
      y: mode === 'firstPerson' ? (firstPerson.headHeight ?? 1.58) - firstPerson.neckUp : shoulder.headHeight,
      z: 0,
    }),
    follow3D: null,
    anchor: secondOrderState(),
    anchorGround: 0,
    lead3D: secondOrderState3D(),
    zone: { correctingAcross: false, correctingUp: false },
    bypassing: false,
    arm: secondOrderState(distance),
    widen: secondOrderState(),
    dip: secondOrderState(),
    stride: 0,
    tier,
    floorY: 0,
    aimStrength: 0.5,
    holds: {},
    fades: {},
  }
}

/**
 * Tracks a grounded subject without a physics body.
 * @param position3D - Feet in world space.
 * @param facing3D - Direction for recentring.
 * @param velocity3D - Motion in metres per second.
 * @example `followTarget(position3D, facing3D, velocity3D)`
 */
export function followTarget(
  position3D: Vector3D,
  facing3D: Vector3D,
  velocity3D: Vector3D = { x: 0, y: 0, z: 0 },
): FollowLookInput['target'] {
  return { body: '', position3D, facing3D, velocity3D, grounded: true, landed: 0 }
}

/**
 * Changes view while preserving the turn in progress and current arm length.
 * @param camera - Previous view.
 * @param mode - Destination view.
 * @param settings - Tier defaults for the destination.
 */
export function switchFollowLookMode(
  camera: FollowLookCamera,
  mode: FollowLookCamera['mode'],
  settings = defaults,
): FollowLookCamera {
  if (camera.mode === mode) return { ...camera }
  return {
    ...camera,
    mode,
    tier: settings.shoulder.restTier,
    arm: secondOrderState(camera.arm.value),
    zone: { correctingAcross: false, correctingUp: false },
    bypassing: false,
    recenter: null,
  }
}

type Spring = Pick<SecondOrderState, 'value' | 'velocity'>
type Legacy = {
  yaw: number
  pitch: number
  compassYaw: number
  aimStrength: number
  pivot3D: Vector3D
  speed: Vector2D
  holds: WallFades
  fades: WallFades
  center: { start: number; yaw: number; pitch: number } | null
} & (
  | { arm: Spring; velocity3D: Vector3D | null }
  | {
      tier: FollowLookCamera['tier']
      length: number
      velocity: number
      floorY: number
      follow3D: Vector3D | null
      height: Spring
      leadX: Spring
      leadZ: Spring
      widen: Spring
      dip: Spring
    }
)
/**
 * Restores an orbit or shoulder save, including saves made before the shared camera.
 * @param saved - Serialized camera state.
 * @param settings - Original camera settings.
 */
export function upgradeFollowLookCamera(saved: unknown, settings = defaults): FollowLookCamera {
  if (!saved || typeof saved !== 'object' || !('pivot3D' in saved) || !('yaw' in saved) || !('pitch' in saved))
    throw new Error('Expected a saved follow camera.')
  if ('yawState' in saved) return structuredClone(saved as FollowLookCamera)
  const old = saved as Legacy
  const camera = createFollowLookCamera('arm' in old ? 'orbit' : 'shoulder', settings)
  const { yaw, pitch, compassYaw, aimStrength, pivot3D, speed, center } = old
  Object.assign(camera, { compassYaw, aimStrength, holds: { ...old.holds }, fades: { ...old.fades } })
  camera.yawTarget = radians(yaw)
  camera.pitchTarget = radians(pitch)
  camera.yawState = secondOrderAngleState(camera.yawTarget)
  camera.pitchState = secondOrderAngleState(camera.pitchTarget)
  camera.yaw = drawn(camera.yawTarget)
  camera.pitch = drawn(camera.pitchTarget)
  camera.look.stickSpeed = speed.x
  camera.look.verticalSpeed = speed.y
  if (center) camera.recenter = { startTick: center.start, fromYaw: center.yaw, fromPitch: center.pitch }
  camera.pivot3D = secondOrderState3D(pivot3D)
  if ('arm' in old) {
    camera.arm = { ...old.arm, previousTarget: old.arm.value }
    const feet = { ...pivot3D, y: pivot3D.y - settings.shoulder.headHeight }
    camera.anchor = secondOrderState(feet.y)
    camera.anchorGround = feet.y
    camera.floorY = feet.y
    if (old.velocity3D) {
      camera.follow3D = feet
      camera.pivot3D.velocity3D = { ...old.velocity3D }
    }
  } else {
    camera.arm = { value: old.length, velocity: old.velocity, previousTarget: old.length }
    camera.tier = old.tier
    camera.anchorGround = old.floorY
    camera.floorY = old.floorY
    camera.follow3D = old.follow3D && { ...old.follow3D }
    camera.anchor = { ...old.height, previousTarget: old.height.value }
    camera.lead3D = secondOrderState3D({ x: old.leadX.value, y: 0, z: old.leadZ.value })
    camera.lead3D.velocity3D = { x: old.leadX.velocity, y: 0, z: old.leadZ.velocity }
    camera.widen = { ...old.widen, previousTarget: old.widen.value }
    camera.dip = { ...old.dip, previousTarget: 0 }
  }
  return camera
}
