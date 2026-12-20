import { add3D, length3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { Shot3D } from '../camera/camera.ts'
import type { CameraSettings3D } from '../camera-settings/settings.ts'

export function blendTicks3D(from: Shot3D, to: Shot3D, { seconds, cutDistance }: CameraSettings3D['blend']) {
  return length3D(subtract3D(from.position3D, to.position3D)) <= cutDistance ? Math.round(seconds * 60) : 0
}

const up = { x: 0, y: 1, z: 0 }
function forward(shot: Shot3D) {
  return normalize3D(subtract3D(shot.target3D, shot.position3D))
}

export function blendShot3D(from: Shot3D, to: Shot3D, tick: number, ticks: number): Shot3D {
  if (tick >= ticks) return to
  if (tick <= 0) return from
  const t = tick / ticks
  const share = t * t * (3 - 2 * t)
  const mix = (a: number, b: number) => a + (b - a) * share
  function vector(a: Vector3D, b: Vector3D) {
    return { x: mix(a.x, b.x), y: mix(a.y, b.y), z: mix(a.z, b.z) }
  }
  function direction(a: Vector3D, b: Vector3D) {
    const mixed = vector(a, b)
    return normalize3D(length3D(mixed) < 1e-12 ? b : mixed)
  }
  const position3D = vector(from.position3D, to.position3D)
  return {
    position3D,
    target3D: add3D(position3D, direction(forward(from), forward(to))),
    up3D: direction(normalize3D(from.up3D ?? up), normalize3D(to.up3D ?? up)),
    fieldOfView: mix(from.fieldOfView ?? 50, to.fieldOfView ?? 50),
  }
}
