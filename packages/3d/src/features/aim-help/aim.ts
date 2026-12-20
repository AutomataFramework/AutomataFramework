import {
  type Command,
  type Vector2D,
  type Vector3D,
  type WorldQuery3D,
  dot3D,
  length3D,
  subtract3D,
} from '@automataframework/core'
import { angleBetween3D, forward3D, pitch3D, shorterTurn3D, yaw3D } from '../camera-angles/angles.ts'
import type { CameraSettings3D } from '../camera-settings/settings.ts'

export type AimTarget3D = { id: string; position3D: Vector3D; radius: number; body?: string }

export function cameraCommand3D(camera: { aimStrength: number }, command: Command): boolean {
  if (command.name !== 'camera.aim-help') return false
  const strength = command.params?.strength
  if (typeof strength !== 'number' || !(strength >= 0 && strength <= 100)) return false
  camera.aimStrength = strength / 100
  return true
}

type Aim = { id: string; direction: Vector3D; angle: number; size: number }

export function helpTurn3D(
  camera: { yaw: number; pitch: number; aimStrength: number },
  position3D: Vector3D,
  player: string,
  targets: AimTarget3D[],
  query: WorldQuery3D | null,
  stick: Vector2D,
  drag: Vector2D,
  { range, margin, slow, leanSpeed }: CameraSettings3D['aimHelp'],
  seconds: number,
) {
  const { yaw, pitch, aimStrength } = camera
  const forward = forward3D(yaw, pitch)
  let best: Aim | undefined
  for (const target of targets) {
    const direction = subtract3D(target.position3D, position3D)
    const distance = length3D(direction)
    if (distance > range || dot3D(direction, forward) <= 0) continue
    const angle = angleBetween3D(forward, direction)
    if (best && (angle > best.angle || (angle === best.angle && target.id >= best.id))) continue
    const skip = target.body ? [player, target.body] : [player]
    if (query?.sight(position3D, target.position3D, { skip })) continue
    const size = (target.radius / distance) * (180 / Math.PI) + margin
    best = { id: target.id, direction, angle, size }
  }
  if (!best || best.angle > 2 * best.size) return
  const { angle, size, direction } = best
  if (angle <= size) {
    const scale = 1 - slow * aimStrength
    stick.x *= scale
    stick.y *= scale
    drag.x *= scale
    drag.y *= scale
  }
  const limit = leanSpeed * aimStrength * (1 - angle / (2 * size)) * seconds
  const across = shorterTurn3D(yaw + stick.x + drag.x, yaw3D(direction))
  const up = pitch3D(direction) - (pitch + stick.y + drag.y)
  const remaining = Math.sqrt(across * across + up * up)
  if (!remaining) return
  const share = Math.min(1, limit / remaining)
  drag.x += across * share
  drag.y += up * share
}
