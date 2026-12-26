import { add3D, scale3D, subtract3D, dot3D, normalize3D } from '@automataframework/core'
import { compose3D } from '../geometry/matrix.ts'
import { rayTriangle3D, type Ray3D } from '../primitives/rays.ts'
import { cameraAxes, type CameraView3D } from '../cameras/camera.ts'
import { sizeOf } from '../sprites/pool.ts'
import type { Cards } from '../sprites/batch.ts'

function axes(camera: CameraView3D, { position3D, rotation3D, billboard }: Cards['items'][number]['sprite']) {
  if (billboard === 'camera') return cameraAxes(camera)
  if (billboard === 'y') {
    const ray =
      camera.projection.type === 'orthographic' ? cameraAxes(camera).back : subtract3D(camera.position3D, position3D)
    const level = { x: ray.z, y: 0, z: -ray.x }
    return {
      right: dot3D(level, level) > 0.000001 ? normalize3D(level) : { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
    }
  }
  const model = compose3D(position3D, rotation3D)
  const column = (start: number) => ({ x: model[start]!, y: model[start + 1]!, z: model[start + 2]! })
  return { right: column(0), up: column(4) }
}
export function quadHit(ray: Ray3D, camera: CameraView3D, cards: Cards, item: Cards['items'][number]) {
  const { position3D, pivot = [0.5, 0.5] } = item.sprite
  const { right, up } = axes(camera, item.sprite)
  const { across, down } = sizeOf(item, cards.atlas)
  const corner = (x: number, y: number) =>
    add3D(position3D, add3D(scale3D(right, across * (x - pivot[0])), scale3D(up, down * (pivot[1] - y))))
  const first = corner(0, 0),
    last = corner(1, 1)
  return rayTriangle3D(ray, first, corner(1, 0), last) ?? rayTriangle3D(ray, first, last, corner(0, 1))
}
