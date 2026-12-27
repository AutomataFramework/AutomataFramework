import {
  type Simulation,
  scale3D,
  smoothStep,
  type Vector2D,
  type Vector3D,
  type WorldQuery3D,
  add3D,
  clamp,
  dot,
  length2D,
  normalize3D,
  secondsFromTicks,
  springToward,
  subtract3D,
  ticksFromSeconds,
} from '@automataframework/core'
import { type AimTarget, helpTurn3D } from '../cameras/aim.ts'
import type { Shot } from '../cameras/camera.ts'
import { compassTurned, forward as forwardVector, shorterTurn, yaw as yawAngle } from '../cameras/angles.ts'
import { updateFeel3D } from '../cameras/feel.ts'
import { cameras3D, type CameraTarget } from '../camera-content/settings.ts'
import { fadeSweep } from '../cameras/sweep.ts'
import { lookTurns, type LookInput } from '../cameras/look.ts'
import { springArm, type SpringArm } from '../cameras/arm.ts'
import { updateWallFades3D, type WallFades } from '../cameras/fade.ts'

const defaults = cameras3D()
const spring = () => ({ value: 0, velocity: 0 })
const seconds = secondsFromTicks(1)
type Input = {
  look: LookInput
  recenter: boolean
  target: CameraTarget
  fadeable?: readonly string[]
  widen?: number
  aimTargets?: AimTarget[]
}
export type ShoulderCamera = ReturnType<typeof createShoulderCamera>

export function createShoulderCamera({ shoulder }: typeof defaults = defaults) {
  return {
    tier: shoulder.restTier as SpringArm['tier'],
    length: shoulder.tiers[shoulder.restTier],
    floorY: 0,
    velocity: 0,
    aimStrength: 0.5,
    yaw: 0,
    pitch: shoulder.restPitch,
    compassYaw: 0,
    speed: { x: 0, y: 0 },
    center: null as { start: number; yaw: number; pitch: number; end: number } | null,
    follow3D: null as Vector3D | null,
    pivot3D: { x: shoulder.shoulder, y: shoulder.headHeight, z: 0 },
    height: spring(),
    leadX: spring(),
    leadZ: spring(),
    widen: spring(),
    dip: spring(),
    holds: {} as WallFades,
    fades: {} as WallFades,
  }
}

export function moveDirection(push: Vector2D, yaw: number, into?: Vector3D): Vector3D {
  const { x, z } = forwardVector(yaw)
  const direction = into ?? { x: 0, y: 0, z: 0 }
  direction.x = -z * push.x - x * push.y
  direction.y = 0
  direction.z = x * push.x - z * push.y
  return direction
}

export function turnShoulder(
  camera: ShoulderCamera,
  input: Input,
  tick: number,
  settings: typeof defaults,
  query: WorldQuery3D | null,
) {
  const { look, shoulder } = settings
  const { stick, drag, mouse } = lookTurns(camera.speed, input.look, look, seconds)
  const { pitchLow, pitchHigh, restPitch, recenterSeconds } = shoulder
  const turning = length2D(input.look.stick) > look.deadZone || drag.x || drag.y
  const active = turning || mouse.x || mouse.y
  if (turning && camera.aimStrength && input.aimTargets?.length)
    helpTurn3D(
      camera,
      shoulderShot(camera, settings, 1).position3D,
      input.target.body,
      input.aimTargets,
      query,
      stick,
      drag,
      settings.aimHelp,
      seconds,
    )
  if (active) camera.center = null
  else if (input.recenter) {
    camera.speed.x = camera.speed.y = 0
    camera.center = { start: tick, yaw: camera.yaw, pitch: camera.pitch, end: yawAngle(input.target.facing3D) }
  }
  const center = camera.center
  if (!center) {
    if (stick.x || stick.y || active) {
      camera.yaw = shorterTurn(0, camera.yaw + stick.x + drag.x + mouse.x)
      camera.pitch = clamp(camera.pitch + stick.y + drag.y + mouse.y, pitchLow, pitchHigh)
    }
    return
  }
  const share = (tick - center.start + 1) / Math.max(1, ticksFromSeconds(recenterSeconds))
  const smooth = smoothStep(share)
  camera.yaw = share >= 1 ? center.end : shorterTurn(0, center.yaw + shorterTurn(center.yaw, center.end) * smooth)
  camera.pitch = share >= 1 ? restPitch : center.pitch + (restPitch - center.pitch) * smooth
  if (share >= 1) camera.center = null
}

function follow(camera: ShoulderCamera, target: CameraTarget, { shoulder }: typeof defaults) {
  const {
    position3D,
    velocity3D: { x, z },
  } = target
  if (!camera.follow3D) {
    camera.follow3D = { ...position3D }
    camera.height.value = position3D.y
  }
  const point = camera.follow3D
  const forward = normalize3D(forwardVector(camera.yaw))
  const right = { x: -forward.z, y: 0, z: forward.x }
  const offset = subtract3D(position3D, point)
  function slide(axis: Vector3D, width: number) {
    const distance = dot(offset, axis)
    const excess = distance - clamp(distance, -width / 2, width / 2)
    if (excess) add3D(point, scale3D(axis, excess), point)
  }
  slide(right, shoulder.boxAcross)
  slide(forward, shoulder.boxAlong)
  if (target.grounded || Math.abs(position3D.y - point.y) > shoulder.airBand)
    point.y = springToward(camera.height, position3D.y, { speed: 2, bounce: 0 }, seconds).value

  const speed = Math.sqrt(x * x + z * z)
  const lead = speed ? Math.min(shoulder.leadSeconds, shoulder.leadMost / speed) : 0
  const rate = { speed: 1.5, bounce: 0 }
  const pivot = add3D(point, scale3D(right, shoulder.shoulder), camera.pivot3D)
  pivot.y += shoulder.headHeight
  pivot.x += springToward(camera.leadX, x * lead, rate, seconds).value
  pivot.z += springToward(camera.leadZ, z * lead, rate, seconds).value
}

export function updateShoulderCamera(
  simulation: Simulation,
  camera: ShoulderCamera,
  input: Input,
  query: WorldQuery3D | null,
  tick: number,
  settings = defaults,
): void {
  turnShoulder(camera, input, tick, settings, query)
  follow(camera, input.target, settings)
  const { target } = input
  if (target.grounded) camera.floorY = target.position3D.y
  else {
    const ground = query?.ground(camera.pivot3D, settings.shoulder.tiers.far + settings.shoulder.headHeight, {
      mask: settings.shoulder.armMask,
      skip: [target.body],
    })
    if (ground) camera.floorY = ground.position3D.y
  }
  const backward = scale3D(forwardVector(camera.yaw, camera.pitch), -1)
  springArm(camera, camera.pivot3D, backward, input.target, query, settings.shoulder, input.fadeable)
  updateFeel3D(camera, input.target, input.widen ?? 0, settings.shoulder)
  compassTurned(simulation, camera, camera.yaw)
  const { position3D } = shoulderShot(camera, settings)
  updateWallFades3D(camera, fadeSweep(query, input, position3D, settings.shoulder))
}

export function shoulderShot(camera: ShoulderCamera, settings = defaults, motion: 0 | 1 | 2 = 0): Shot {
  const target3D = { ...camera.pivot3D }
  const position3D = subtract3D(target3D, scale3D(forwardVector(camera.yaw, camera.pitch), camera.length))
  if (!motion) position3D.y += camera.dip.value
  position3D.y = Math.max(camera.floorY + 0.25, position3D.y)
  return { position3D, target3D, fieldOfView: settings.shoulder.fieldOfView + (motion ? 0 : camera.widen.value) }
}
