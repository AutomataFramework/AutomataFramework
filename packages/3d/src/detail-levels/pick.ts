import { dot, subtract3D, type Vector3D } from '@automataframework/core'
import { cameraAxes, focalLength3D, type CameraView } from '../cameras/camera.ts'

export function pickLevel(
  enabled: boolean,
  camera: CameraView,
  height: number,
  position3D: Vector3D,
  radius: number,
  levels: readonly { error: number }[],
  scale = 1,
  threshold = 1,
) {
  if (!enabled) return 0
  const lens = camera.projection
  const depth = dot(subtract3D(camera.position3D, position3D), cameraAxes(camera).back) - radius * scale
  const pixels =
    lens.type === 'orthographic'
      ? height / lens.height
      : focalLength3D(height, lens.fieldOfView) / Math.max(camera.near, depth)
  for (let index = levels.length - 1; index > 0; index--)
    if (levels[index]!.error * scale * pixels <= threshold) return index
  return 0
}
