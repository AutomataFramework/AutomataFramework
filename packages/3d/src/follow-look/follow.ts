import { stepLook } from './look.ts'
import { stepArm } from './arm.ts'
import { stepFeel } from './feel.ts'
import { fadeSweep } from '../cameras/sweep.ts'
import { updateWallFades3D } from '../cameras/fade.ts'
import {
  type Simulation,
  add3D,
  clamp,
  cross,
  dot,
  normalize3D,
  scale3D,
  secondOrderState,
  secondOrderState3D,
  stepSecondOrder,
  stepSecondOrder3D,
  subtract3D,
  type Vector3D,
  type WorldQuery3D,
} from '@automataframework/core'
import type { CameraSettings } from '../camera-content/settings.ts'
import { compassTurned, forward } from '../cameras/angles.ts'
import { defaults, seconds, type FollowLookCamera, type FollowLookInput } from './state.ts'
import { followLookShot } from './shot.ts'

function ground(
  camera: FollowLookCamera,
  target: FollowLookInput['target'],
  query: WorldQuery3D | null,
  settings: CameraSettings,
) {
  const { anchor, shoulder } = settings
  const { position3D, grounded } = target
  const height = position3D.y
  const band = camera.mode === 'orbit' ? settings.orbit.airBand : shoulder.airBand
  const hit = grounded
    ? null
    : query?.ground(position3D, anchor.probeDistance, { mask: shoulder.armMask, skip: [target.body] })
  const floorY = grounded ? height : (hit?.position3D.y ?? camera.floorY)
  let anchorGround = grounded || !camera.follow3D ? height : camera.anchorGround
  if (hit && Math.abs(floorY - anchorGround) >= anchor.reanchorHeight) anchorGround = floorY
  const anchored = anchor.enabled && camera.mode !== 'firstPerson'
  const wanted = anchored ? clamp(anchorGround, height - band, height + band) : height
  const jump =
    Math.abs(wanted - camera.anchor.previousTarget) >= anchor.reanchorHeight ||
    (!grounded && anchorGround !== camera.anchorGround)
  const start = jump ? { ...camera.anchor, previousTarget: wanted, velocity: 0 } : camera.anchor
  const next =
    camera.follow3D && anchored ? stepSecondOrder(start, wanted, anchor.response, seconds) : secondOrderState(wanted)
  if (!grounded) next.value = clamp(next.value, height - band, height + band)
  return { anchor: next, anchorGround, floorY }
}

function frame(previous: FollowLookCamera, wanted: Vector3D, settings: CameraSettings) {
  const { deadWidth, deadHeight, softWidth, softHeight, damping, hysteresis } = settings.softZone
  const shot = followLookShot(previous, settings)
  const direction = normalize3D(subtract3D(shot.target3D, shot.position3D))
  const right = normalize3D(cross(direction, { x: 0, y: 1, z: 0 }))
  const up = cross(right, direction)
  const depth = dot(subtract3D(wanted, shot.position3D), direction)
  const half = forward(shot.fieldOfView! / 2)
  const height = (2 * depth * half.x) / -half.z
  const point = { ...wanted }
  const zone = { ...previous.zone }
  const limits: { axis: Vector3D; extent: number }[] = []
  if (height <= 0.000001) return { point, zone, limits }
  const delta = subtract3D(wanted, shot.target3D)
  function correct(axis: Vector3D, size: number, dead: number, soft: number, key: keyof typeof zone) {
    limits.push({ axis, extent: (size * soft) / 2 })
    const signed = dot(delta, axis) / size
    const offset = Math.abs(signed)
    const edge = dead / 2
    if (offset > edge + hysteresis || offset > soft / 2) zone[key] = true
    else if (offset < edge - hysteresis) zone[key] = false
    let shift = 0
    if (offset > soft / 2) shift = offset - soft / 2
    else if (zone[key]) shift = (Math.max(0, offset - edge) * seconds) / (seconds + damping)
    const held = (signed < 0 ? -1 : 1) * (offset - shift) * size
    add3D(point, scale3D(axis, -held), point)
  }
  correct(right, (height * 16) / 9, deadWidth, softWidth, 'correctingAcross')
  correct(up, height, deadHeight, softHeight, 'correctingUp')
  return { point, zone, limits }
}

function box(
  previous: Vector3D,
  wanted: Vector3D,
  right: Vector3D,
  ahead: Vector3D,
  settings: CameraSettings['shoulder'],
) {
  const point = { ...wanted }
  const delta = subtract3D(wanted, previous)
  function hold(axis: Vector3D, width: number) {
    const distance = clamp(dot(delta, axis), -width / 2, width / 2)
    add3D(point, scale3D(axis, -distance), point)
  }
  hold(right, settings.boxAcross)
  hold(ahead, settings.boxAlong)
  return point
}

function follow(
  camera: FollowLookCamera,
  previous: FollowLookCamera,
  target: FollowLookInput['target'],
  query: WorldQuery3D | null,
  settings: CameraSettings,
  active: boolean,
  speed: number,
) {
  const { mode } = camera
  const { shoulder, firstPerson, follow: tuning } = settings
  const { anchor, anchorGround, floorY } = ground(camera, target, query, settings)
  const { x, z } = target.velocity3D
  const lead =
    mode === 'firstPerson' || active || speed * speed <= 0.000001
      ? 0
      : Math.min(settings[mode].leadSeconds, shoulder.leadMost / speed)
  const lead3D = stepSecondOrder3D(camera.lead3D, { x: x * lead, y: 0, z: z * lead }, tuning.leadResponse, seconds)
  const ahead = normalize3D(forward(camera.yaw))
  const right = { x: -ahead.z, y: 0, z: ahead.x }
  const feet = { ...target.position3D, y: anchor.value }
  const follow3D =
    mode === 'shoulder' && !settings.softZone.enabled && camera.follow3D
      ? box(camera.follow3D, feet, right, ahead, shoulder)
      : feet
  const wanted = add3D(follow3D, lead3D.value3D)
  if (mode === 'shoulder') add3D(wanted, scale3D(right, shoulder.shoulder), wanted)
  wanted.y +=
    mode === 'firstPerson' ? (firstPerson.headHeight ?? target.eyeHeight ?? shoulder.headHeight) : shoulder.headHeight
  const { point, zone, limits } =
    settings.softZone.enabled && camera.follow3D && mode !== 'firstPerson'
      ? frame(previous, wanted, settings)
      : { point: wanted, limits: [], zone: { correctingAcross: false, correctingUp: false } }
  const bypassing = active && (camera.bypassing ? speed < tuning.bypassAboveSpeed : speed <= tuning.bypassBelowSpeed)
  let pivot3D
  if (!camera.follow3D || bypassing || camera.bypassing || mode === 'firstPerson') {
    pivot3D = secondOrderState3D(point)
    if (camera.follow3D) pivot3D.velocity3D = scale3D(subtract3D(point, camera.pivot3D.previousTarget3D), 1 / seconds)
  } else pivot3D = stepSecondOrder3D(camera.pivot3D, point, tuning.response, seconds)
  // A sudden move can cross the soft edge before the spring advances its position.
  for (const { axis, extent } of limits) {
    const offset = dot(subtract3D(wanted, pivot3D.value3D), axis)
    const excess = offset - clamp(offset, -extent, extent)
    if (!excess) continue
    add3D(pivot3D.value3D, scale3D(axis, excess), pivot3D.value3D)
    if (bypassing || camera.bypassing) continue
    const speedAlong = dot(pivot3D.velocity3D, axis)
    subtract3D(pivot3D.velocity3D, scale3D(axis, speedAlong), pivot3D.velocity3D)
  }
  return { anchor, anchorGround, floorY, follow3D, lead3D, pivot3D, zone, bypassing }
}

/**
 * Advances a follow camera by one tick. Store the returned state for the next tick.
 * @param simulation - Game receiving compass events.
 * @param camera - Previous camera state.
 * @param input - Subject and controls for this tick.
 * @param query - World queries, or null in open space.
 * @param tick - Current simulation tick.
 * @param settings - Camera tuning.
 */
export function stepFollowLookCamera(
  simulation: Simulation,
  camera: FollowLookCamera,
  input: FollowLookInput,
  query: WorldQuery3D | null,
  tick: number,
  settings = defaults,
): FollowLookCamera {
  const next = { ...camera, ...stepLook(camera, input, query, tick, settings) }
  const { x, z } = input.target.velocity3D
  const speed = Math.sqrt(x * x + z * z)
  Object.assign(next, follow(next, camera, input.target, query, settings, tick <= next.look.activeUntil, speed))
  next.arm = stepArm(next, input, query, settings)
  Object.assign(next, stepFeel(next, input, speed, settings))
  compassTurned(simulation, next, next.yaw)
  updateWallFades3D(next, fadeSweep(query, input, followLookShot(next, settings).position3D, settings.shoulder))
  return next
}
