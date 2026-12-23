import { type Vector3D, type View, dot3D, cross3D, subtract3D, normalize3D } from '@automataframework/core'
import { type Matrix4, lens3D, multiply3D, transform3D } from '../geometry/matrix.ts'
export type Shot3D = {
  position3D: Vector3D
  target3D: Vector3D
  up3D?: Vector3D
  fieldOfView?: number
  near?: number
  far?: number
}
export const defaultShot3D: Shot3D = { position3D: { x: 0, y: 4, z: 10 }, target3D: { x: 0, y: 0, z: 0 } }
export function focalLength3D(height: number, fieldOfView = 50) {
  return height / (2 * Math.tan((fieldOfView * Math.PI) / 360))
}
export function projection3D(
  { position3D: eye, target3D, up3D = { x: 0, y: 1, z: 0 }, fieldOfView = 50, near = 0.1, far = 400 }: Shot3D,
  [width, height]: readonly [number, number],
  view: View,
  signed = false,
) {
  const back = normalize3D(subtract3D(eye, target3D))
  const right = normalize3D(cross3D(up3D, back))
  const up = cross3D(back, right)
  const basis = new Float32Array([
    right.x,
    up.x,
    back.x,
    0,
    right.y,
    up.y,
    back.y,
    0,
    right.z,
    up.z,
    back.z,
    0,
    -dot3D(right, eye),
    -dot3D(up, eye),
    -dot3D(back, eye),
    1,
  ])
  const across = view.right - view.left
  const down = view.bottom - view.top
  const extent = 2 * focalLength3D(height, fieldOfView)
  return multiply3D(
    lens3D(
      extent / across,
      extent / down,
      (width - view.left - view.right) / across,
      (view.top + view.bottom - height) / down,
      near,
      far,
      signed,
    ),
    basis,
  )
}
export type Projected3D = { x: number; y: number; visible: boolean }
export function project3D(matrix: Matrix4, view: View, point: Vector3D): Projected3D {
  const { x, y, visible } = projectWithDepth3D(matrix, view, point)
  return { x, y, visible }
}
export function projectWithDepth3D(matrix: Matrix4, view: View, point: Vector3D) {
  const { x, y, z, w } = transform3D(matrix, point)
  const front = w > 0.000001
  const extent = Math.max(Math.abs(x), Math.abs(y))
  const divisor = front ? Math.max(w, extent) : extent
  return {
    x: view.left + ((1 + (divisor ? x / divisor : 0)) * (view.right - view.left)) / 2,
    y: view.top + ((1 - (divisor ? y / divisor : -1)) * (view.bottom - view.top)) / 2,
    distance: w,
    visible: front && extent <= w && z >= 0 && z <= w,
  }
}
