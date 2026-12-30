import {
  add3D,
  clamp,
  dot,
  inverseLerp,
  length3D,
  scale3D,
  smoothStep,
  secondOrderAngleState,
  secondOrderState,
  secondOrderState3D,
  type Simulation,
  type WorldQuery3D,
} from '@automataframework/core'
import { compassTurned, forward, pitchedOffset, yaw } from '../../cameras/angles.ts'
import { cameraSweep } from '../../cameras/collision.ts'
import type { Shot, ShotMask } from '../../cameras/camera.ts'
import {
  createFollowLookCamera,
  defaults,
  drawn,
  radians,
  seconds,
  type FollowLookCamera,
  type FollowLookInput,
} from '../state.ts'
import { stepLook } from '../look.ts'
import { stepFeel } from '../feel.ts'
import { followLookShot } from '../shot.ts'

/** Skull, face, eyes, mouth and brows in the character atlas. */
export const firstPersonHiddenRegions = [1, 4, 8, 9, 10] as const

/**
 * Starts a first-person camera at rest.
 * @param settings - Camera tuning.
 */
export function createFirstPersonCamera(settings = defaults): FollowLookCamera {
  return createFollowLookCamera('firstPerson', settings)
}

/**
 * Follows the subject at eye height for one tick.
 * @param simulation - Game receiving compass events.
 * @param camera - Previous first-person state.
 * @param input - Subject and look controls.
 * @param query - World queries, or null in open space.
 * @param tick - Current simulation tick.
 * @param settings - Camera tuning.
 */
export function stepFirstPersonCamera(
  simulation: Simulation,
  camera: FollowLookCamera,
  input: FollowLookInput,
  query: WorldQuery3D | null,
  tick: number,
  settings = defaults,
): FollowLookCamera {
  const { target } = input
  const { facing3D } = target
  const unstepped = !camera.eye && !camera.follow3D && camera.arm.value === 0
  const assigned = camera.yaw !== drawn(camera.yawState.value)
  const manualYaw = settings.yaw !== undefined || assigned
  let start = camera
  if (unstepped && (manualYaw || facing3D.x * facing3D.x + facing3D.z * facing3D.z > 1e-12)) {
    const heading = radians(assigned ? camera.yaw : (settings.yaw ?? yaw(facing3D)))
    const initial = drawn(heading)
    start = {
      ...camera,
      yaw: initial,
      yawTarget: heading,
      yawState: secondOrderAngleState(heading),
      compassYaw: initial,
    }
  }
  const next = { ...start, ...stepLook(start, input, query, tick, settings) }
  const { firstPerson: view, shoulder } = settings
  const { position3D, velocity3D, grounded, landed, stridePhase } = target
  const height = view.headHeight ?? target.eyeHeight ?? 1.58
  const pivot = { ...position3D, y: position3D.y + height - view.neckUp }
  const neck = pitchedOffset(view.neckUp, view.neckForward, radians(next.pitch))
  const lean = smoothStep(clamp((-next.pitch - 45) / 35))
  const offset = scale3D(forward(next.yaw), neck.ahead + lean * 0.08)
  // As the torso leans forward, lift the eye out of the chest.
  const minimum = (target.collarHeight ?? -Infinity) + 0.02
  offset.y = Math.max(neck.up + lean * (view.neckUp - neck.up), minimum - height + view.neckUp)
  const { distance } = cameraSweep(
    query,
    pivot,
    add3D(pivot, offset),
    view.armRadius,
    { mask: shoulder.armMask, skip: [target.body] },
    view.armLeast,
  )
  const reach = length3D(offset)
  const { x, z } = velocity3D
  const speed = Math.sqrt(x * x + z * z)
  const full = shoulder.widenFull
  if (grounded && stridePhase === undefined) next.stride += (speed * seconds) / view.strideLength
  next.eye = {
    offset3D: reach ? scale3D(offset, distance / reach) : offset,
    ...(target.collarHeight !== undefined && { minimumY: position3D.y + minimum }),
    ...(target.headRadius !== undefined && { headRadius: target.headRadius }),
    subject: target.subject ?? (Number(target.body) || 0),
    pace: grounded ? clamp(speed / full) : 0,
    strafe: clamp(dot(velocity3D, forward(next.yaw + 90)) / full, -1, 1),
    landing: clamp(inverseLerp(view.dip.from, view.dip.full, landed)),
    stridePhase: stridePhase ?? next.stride,
  }
  next.pivot3D = secondOrderState3D(pivot)
  next.anchor = secondOrderState(position3D.y)
  next.bypassing = tick <= next.look.activeUntil
  next.arm = secondOrderState()
  next.follow3D = null
  Object.assign(next, stepFeel(next, input, speed, settings))
  const clearance = pivot.y + next.eye.offset3D.y - position3D.y - minimum
  next.dip.value = Math.max(next.dip.value, -Math.max(0, clearance))
  compassTurned(simulation, next, next.yaw)
  return next
}

export function headMask(subject: number, pivot3D: ShotMask['pivot3D'], within = 0.23): ShotMask {
  return {
    subject,
    regions: firstPersonHiddenRegions,
    hair: true,
    headwear: true,
    pivot3D: { ...pivot3D },
    within,
  }
}

/**
 * Frames the view from the subject's eyes.
 * @param camera - Updated first-person state.
 * @param settings - Camera tuning.
 * @param motion - Motion reduction level.
 */
export function firstPersonShot(camera: FollowLookCamera, settings = defaults, motion: 0 | 1 | 2 = 0) {
  const { firstPerson: view, look } = settings
  const { eye } = camera
  const shot: Shot = {
    ...followLookShot(camera, settings, motion),
    near: view.near,
    playerFieldOfView: { base: view.fieldOfView, most: view.fieldOfViewMost },
  }
  if (view.hideHead) {
    const pivot = camera.pivot3D.value3D
    const centre = { ...pivot, y: pivot.y + view.neckUp }
    shot.mask = headMask(eye?.subject ?? 0, centre, (eye?.headRadius ?? 0.16) + 0.07)
  }
  if (!motion) {
    const turn = look.stickSpeed.x ? clamp(camera.look.stickSpeed / look.stickSpeed.x, -1, 1) : 0
    const room = eye?.minimumY === undefined ? view.bobVertical : Math.max(0, shot.position3D.y - eye.minimumY)
    shot.sway = {
      roll: radians(view.strafeRoll * (eye?.strafe ?? 0) + view.turnRoll * turn),
      rollResponse: view.rollResponse,
      bob: { up: Math.min(view.bobVertical, room), across: view.bobHorizontal, nod: radians(view.bobNod) },
      bobResponse: view.bobResponse,
      pace: eye?.pace ?? 0,
      stridePhase: eye?.stridePhase ?? camera.stride,
      nod: radians(view.dipNod * (eye?.landing ?? 0)),
      nodResponse: view.dip.response,
    }
  }
  return shot
}
