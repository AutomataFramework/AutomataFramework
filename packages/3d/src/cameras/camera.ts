import {
  type Projection,
  type Vector2D,
  type Vector3D,
  add3D,
  scale3D,
  type View,
  dot3D,
  cross3D,
  subtract3D,
  normalize3D,
} from '@automataframework/core'
import { type Matrix4, lens3D, multiply3D, transform3D } from '../geometry/matrix.ts'
export type Shot3D = {
  position3D: Vector3D
  target3D: Vector3D
  up3D?: Vector3D
  projection?: Projection
  fieldOfView?: number
  near?: number
  far?: number
}
export const defaultShot3D: Shot3D = { position3D: { x: 0, y: 4, z: 10 }, target3D: { x: 0, y: 0, z: 0 } }
export function focalLength3D(height: number, fieldOfView = 50) {
  return height / (2 * Math.tan((fieldOfView * Math.PI) / 360))
}
export type CameraView3D = Readonly<Omit<Shot3D, 'fieldOfView' | 'near' | 'far' | 'projection'>> & {
  readonly projection: Projection
  readonly near: number
  readonly far: number
}
export type CameraMatrices3D = {
  readonly toView: Matrix4
  readonly toPicture: Matrix4
  readonly projection: Projection
}

export function orthoLens3D(height: number, aspect: number, near: number, far: number, signed = false) {
  const depth = far - near
  return new Float32Array([
    2 / (height * aspect),
    0,
    0,
    0,
    0,
    2 / height,
    0,
    0,
    0,
    0,
    -(signed ? 2 : 1) / depth,
    0,
    0,
    0,
    -(signed ? far + near : near) / depth,
    1,
  ])
}

export function cameraAxes({ position3D: eye, target3D, up3D = { x: 0, y: 1, z: 0 } }: Shot3D) {
  const back = normalize3D(subtract3D(eye, target3D))
  const across = cross3D(up3D, back)
  const right = normalize3D(dot3D(across, across) ? across : cross3D({ x: 0, y: 0, z: -1 }, back))
  const up = cross3D(back, right)
  return { right, up, back }
}

function viewMatrix(shot: Shot3D) {
  const { right, up, back } = cameraAxes(shot)
  const eye = shot.position3D
  return new Float32Array([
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
}
export function matricesForShot(
  shot: Shot3D,
  [width, height]: readonly [number, number],
  view: View,
  signed = false,
): CameraMatrices3D {
  const { near = 0.1, far = 400, projection = { type: 'perspective', fieldOfView: shot.fieldOfView ?? 50 } } = shot
  const toView = viewMatrix(shot)
  const across = view.right - view.left,
    down = view.bottom - view.top
  const offsetX = (width - view.left - view.right) / across
  const offsetY = (view.top + view.bottom - height) / down
  let lens: Matrix4
  if (projection.type === 'orthographic') {
    lens = orthoLens3D((projection.height * down) / height, across / down, near, far, signed)
    lens[12] = offsetX
    lens[13] = offsetY
  } else {
    const extent = 2 * focalLength3D(height, projection.fieldOfView)
    lens = lens3D(extent / across, extent / down, offsetX, offsetY, near, far, signed)
  }
  return { toView, toPicture: multiply3D(lens, toView), projection }
}
export function cameraMatrices3D(camera: CameraView3D, shown: View): CameraMatrices3D {
  const width = shown.right - shown.left,
    height = shown.bottom - shown.top
  return matricesForShot(camera, [width, height], { left: 0, top: 0, right: width, bottom: height })
}
export function projection3D(shot: Shot3D, size: readonly [number, number], view: View, signed = false) {
  return matricesForShot(shot, size, view, signed).toPicture
}
export function cameraRay3D(camera: CameraView3D, shown: View, pointer: Vector2D) {
  const { right, up, back } = cameraAxes(camera)
  const { position3D, projection, near } = camera
  const height = shown.bottom - shown.top
  const scale =
    projection.type === 'orthographic' ? projection.height / height : 1 / focalLength3D(height, projection.fieldOfView)
  const offset = add3D(
    scale3D(right, (pointer.x - (shown.left + shown.right) / 2) * scale),
    scale3D(up, ((shown.top + shown.bottom) / 2 - pointer.y) * scale),
  )
  if (projection.type === 'orthographic')
    return { origin3D: add3D(position3D, subtract3D(offset, scale3D(back, near))), direction3D: scale3D(back, -1) }
  return { origin3D: { ...position3D }, direction3D: normalize3D(subtract3D(offset, back)) }
}
export type Projected3D = { x: number; y: number; visible: boolean }
export function project3D(matrix: CameraMatrices3D | Matrix4, view: View, point: Vector3D): Projected3D {
  const { x, y, visible } = picture(matrix instanceof Float32Array ? matrix : matrix.toPicture, view, point)
  return { x, y, visible }
}
function picture(matrix: Matrix4, view: View, point: Vector3D) {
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

export function projectWithDepth3D(camera: CameraMatrices3D, view: View, point: Vector3D) {
  const projected = picture(camera.toPicture, view, point)
  if (camera.projection.type === 'orthographic') projected.distance = -transform3D(camera.toView, point).z
  return projected
}

export type CameraOverride = (
  shot: Shot3D,
  size: readonly [number, number],
  view: View,
) => { shot: Shot3D; matrix: Matrix4; projection: Projection } | undefined
