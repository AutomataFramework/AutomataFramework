import {
  type Simulation,
  smoothStep,
  clamp,
  length2D,
  secondsFromTicks,
  springToward,
  type Vector3D,
  type WorldQuery3D,
} from '@automataframework/core'
import { helpTurn3D, type AimTarget } from '../cameras/aim.ts'
import type { Shot } from '../cameras/camera.ts'
import { compassTurned, forward, shorterTurn, yaw as yawAngle } from '../cameras/angles.ts'
import { cameraSweep } from '../cameras/collision.ts'
import { cameras3D, type CameraSettings, type CameraTarget } from '../camera-content/settings.ts'
import { fadeSweep } from '../cameras/sweep.ts'
import { lookTurns, type LookInput } from '../cameras/look.ts'
import { updateWallFades3D, type WallFades } from '../cameras/fade.ts'

const defaults = cameras3D()
const seconds = secondsFromTicks(1)
/** Controls how an orbit camera turns and frames its target. */
export type OrbitSettings = CameraSettings['orbit']
/** Holds mutable tracking and spring state for an orbit camera. */
export type OrbitCamera = ReturnType<typeof createOrbitCamera>
type Input = {
  look: LookInput
  recenter: boolean
  target: CameraTarget
  aimTargets?: AimTarget[]
  fadeable?: readonly string[]
}

/**
 * Validates orbit settings and fills in defaults.
 * @param data - Orbit configuration to read.
 */
export function orbitCamera(data: unknown): OrbitSettings {
  return cameras3D({ orbit: data }).orbit
}

/** Creates an orbit camera from orbit and shoulder settings. */
export function createOrbitCamera({ orbit, shoulder } = defaults) {
  return {
    yaw: orbit.yaw,
    pitch: orbit.pitch,
    compassYaw: orbit.yaw,
    speed: { x: 0, y: 0 },
    aimStrength: 0.5,
    center: null as { start: number; yaw: number; pitch: number; end: number } | null,
    pivot3D: { x: 0, y: shoulder.headHeight, z: 0 },
    velocity3D: null as Vector3D | null,
    arm: { value: orbit.distance, velocity: 0 },
    holds: {} as WallFades,
    fades: {} as WallFades,
  }
}

function position(camera: OrbitCamera, distance: number) {
  const { pivot3D, yaw, pitch } = camera
  const direction = forward(yaw, pitch)
  return {
    x: pivot3D.x - distance * direction.x,
    y: pivot3D.y - distance * direction.y,
    z: pivot3D.z - distance * direction.z,
  }
}

function turn(camera: OrbitCamera, input: Input, query: WorldQuery3D | null, tick: number, settings: CameraSettings) {
  const { orbit, look } = settings
  const { lockYaw, lockPitch, turnSpeed, pitchLow, pitchHigh } = orbit
  if (!orbit.playerTurns) {
    camera.speed.x = camera.speed.y = 0
    camera.center = null
    return
  }
  const { stick, drag, mouse } = lookTurns(
    camera.speed,
    input.look,
    {
      ...look,
      stickSpeed: { x: turnSpeed, y: turnSpeed },
    },
    seconds,
  )
  const turning = length2D(input.look.stick) > look.stickDeadZone || drag.x || drag.y
  if (turning && camera.aimStrength && input.aimTargets?.length)
    helpTurn3D(
      camera,
      position(camera, camera.arm.value),
      input.target.body,
      input.aimTargets,
      query,
      stick,
      drag,
      settings.aimHelp,
      seconds,
    )
  if (turning || mouse.x || mouse.y) camera.center = null
  else if (input.recenter) {
    camera.speed.x = camera.speed.y = 0
    camera.center = { start: tick, yaw: camera.yaw, pitch: camera.pitch, end: yawAngle(input.target.facing3D) }
  }
  const center = camera.center
  if (center) {
    const share = Math.min(1, (tick - center.start + 1) / 18)
    const smooth = smoothStep(share)
    if (!lockYaw) camera.yaw = shorterTurn(0, center.yaw + shorterTurn(center.yaw, center.end) * smooth)
    if (!lockPitch) camera.pitch = center.pitch + (orbit.pitch - center.pitch) * smooth
    if (share === 1) camera.center = null
    return
  }
  const across = stick.x + drag.x + mouse.x
  const up = stick.y + drag.y + mouse.y
  if (!lockYaw && across) camera.yaw = shorterTurn(0, camera.yaw + across)
  if (!lockPitch && up) camera.pitch = clamp(camera.pitch + up, pitchLow, pitchHigh)
}

function follow(camera: OrbitCamera, target: Vector3D, headHeight: number) {
  const wanted = { ...target, y: target.y + headHeight }
  if (!camera.velocity3D) {
    camera.pivot3D = wanted
    camera.velocity3D = { x: 0, y: 0, z: 0 }
    return
  }
  for (const axis of ['x', 'y', 'z'] as const) {
    const spring = { value: camera.pivot3D[axis], velocity: camera.velocity3D[axis] }
    springToward(spring, wanted[axis], { speed: 4, bounce: 0 }, seconds)
    camera.pivot3D[axis] = spring.value
    camera.velocity3D[axis] = spring.velocity
  }
}

/**
 * Advances orbit tracking, turning and obstruction handling by one tick.
 * @param simulation - Simulation that owns the state.
 * @param camera - Orbit state to update.
 * @param input - Target and look controls.
 * @param query - World queries for camera collisions.
 * @param tick - Current simulation tick.
 * @param settings - Orbit and collision tuning.
 */
export function updateOrbitCamera(
  simulation: Simulation,
  camera: OrbitCamera,
  input: Input,
  query: WorldQuery3D | null,
  tick: number,
  settings = defaults,
): void {
  const { headHeight, armRadius, armMask, armLeast } = settings.shoulder
  follow(camera, input.target.position3D, headHeight)
  turn(camera, input, query, tick, settings)
  compassTurned(simulation, camera, camera.yaw)
  const { arm, pivot3D } = camera
  const skip = [input.target.body]
  let length = settings.orbit.distance
  const wanted = position(camera, length)
  for (let skipped = 0; skipped <= 4; skipped++) {
    const { hit, distance } = cameraSweep(query, pivot3D, wanted, armRadius, { mask: armMask, skip }, armLeast)
    if (!hit) break
    if (skipped === 4 || !input.fadeable?.includes(hit.body)) {
      length = distance
      break
    }
    skip.push(hit.body)
  }
  if (arm.value < length) springToward(arm, length, { speed: 3, bounce: 0 }, seconds)
  if (arm.value >= length) {
    arm.value = length
    arm.velocity = 0
  }
  updateWallFades3D(camera, fadeSweep(query, input, position(camera, arm.value), settings.shoulder))
}

/**
 * Builds a shot from the orbit arm and pivot.
 * @param camera - Current orbit state.
 * @param settings - Field of view settings.
 * @param _motion - Reserved motion preference, currently ignored.
 */
export function orbitShot(camera: OrbitCamera, settings = defaults, _motion: 0 | 1 | 2 = 0): Shot {
  return {
    position3D: position(camera, camera.arm.value),
    target3D: { ...camera.pivot3D },
    shakeRoom: settings.shoulder.armRadius,
    fieldOfView: settings.orbit.fieldOfView,
  }
}
