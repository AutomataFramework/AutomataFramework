import { add3D, clamp, normalize3D, scale3D, subtract3D, type Vector2D, type Vector3D } from '@automataframework/core'
import { forward, shorterTurn } from '../cameras/angles.ts'
import type { Shot } from '../cameras/camera.ts'

/** Frames a subject from a fixed distance. All angles are in degrees. */
export type TurntableSettings = {
  /** Centre of rotation in world space. */
  target3D: Vector3D
  /** Distance from the eye to the centre, in metres. */
  distance: number
  /** Starting horizontal angle. Defaults to zero, looking along negative Z. */
  yaw?: number
  /** Starting vertical angle. Defaults to zero, looking level. */
  pitch?: number
  /** Minimum yaw. Omit both yaw limits for a full turn. */
  yawLow?: number
  /** Maximum yaw. */
  yawHigh?: number
  /** Minimum pitch. */
  pitchLow?: number
  /** Maximum pitch. */
  pitchHigh?: number
  /** Degrees turned per unit of look input. Defaults to one. */
  turnSpeed?: number
  /** Vertical field of view in degrees. Omit to use the renderer's lens. */
  fieldOfView?: number
  /** Shift the aim point along camera right in metres, leaving the eye in place. */
  offsetAcross?: number
}

/** Current horizontal and vertical angles in degrees. */
export type TurntableCamera = { yaw: number; pitch: number }

function angles(yaw: number, pitch: number, settings: TurntableSettings): TurntableCamera {
  const { yawLow, yawHigh, pitchLow, pitchHigh } = settings
  if (yawLow !== undefined || yawHigh !== undefined) yaw = clamp(yaw, yawLow ?? -Infinity, yawHigh ?? Infinity)
  else if (yaw < -180 || yaw >= 180) yaw = shorterTurn(0, yaw)
  return { yaw, pitch: clamp(pitch, pitchLow ?? -Infinity, pitchHigh ?? Infinity) }
}

/**
 * Start a turntable at its configured angles, respecting the travel limits.
 * @param settings - Subject, distance and initial angles.
 * @example `createTurntableCamera({ target3D: { x: 0, y: 1, z: 0 }, distance: 4 })`
 */
export function createTurntableCamera(settings: TurntableSettings): TurntableCamera {
  return angles(settings.yaw ?? 0, settings.pitch ?? 0, settings)
}

/**
 * Apply a turn without changing the previous camera. Free yaw wraps to [-180, 180).
 * @param camera - Angles before the turn.
 * @param turn - Horizontal and vertical look input. Positive values look right and up.
 * @param settings - Sensitivity and travel limits.
 * @example `view = stepTurntableCamera(view, { x: 5, y: 0 }, settings)`
 */
export function stepTurntableCamera(
  camera: TurntableCamera,
  turn: Vector2D,
  settings: TurntableSettings,
): TurntableCamera {
  const speed = settings.turnSpeed ?? 1
  return angles(camera.yaw + turn.x * speed, camera.pitch + turn.y * speed, settings)
}

/**
 * Place the eye around the subject and aim at the requested horizontal offset.
 * @param camera - Current viewing angles.
 * @param settings - Centre, distance, framing offset and lens.
 * @example `camera(renderer, turntableShot(view, settings))`
 */
export function turntableShot(camera: TurntableCamera, settings: TurntableSettings): Shot {
  const { target3D, distance, offsetAcross, fieldOfView } = settings
  const direction = forward(camera.yaw, camera.pitch)
  const position3D = subtract3D(target3D, scale3D(direction, distance))
  const aim = { ...target3D }
  if (offsetAcross) {
    const heading = normalize3D(forward(camera.yaw))
    add3D(aim, scale3D({ x: -heading.z, y: 0, z: heading.x }, offsetAcross), aim)
  }
  return { position3D, target3D: aim, ...(fieldOfView !== undefined && { fieldOfView }) }
}
