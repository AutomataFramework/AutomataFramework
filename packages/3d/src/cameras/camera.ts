import {
  type Projection,
  type Vector2D,
  type Vector3D,
  add3D,
  scale3D,
  type View,
  dot,
  cross,
  subtract3D,
  normalize3D,
} from '@automataframework/core'
import type { ShotSway } from './sway/state.ts'
import { decompose3D } from '../rig/rig.ts'
import { type Matrix4, lens3D, multiply, transform } from '../geometry/matrix.ts'

/** Figure parts to leave out of view passes while the eye is near the head. */
export type ShotMask = {
  subject: number
  regions: readonly number[]
  hair: boolean
  headwear: boolean
  pivot3D: Vector3D
  within: number
}
export type { ShotSway } from './sway/state.ts'
/** Frames a world target from a camera position with optional lens overrides. */
export type Shot = import('../camera-physical/schema.ts').CameraPresentation & {
  position3D: Vector3D
  target3D: Vector3D
  up3D?: Vector3D
  projection?: Projection
  /** Distance to the sharp plane in metres. Defaults to the distance to the target. */
  focusDistance?: number
  /** Lens blur from zero to one. */
  focusStrength?: number
  /** Marks a directed cutscene shot for photo-only passes. */
  cutscene?: boolean
  fieldOfView?: number
  near?: number
  far?: number
  /** Slide the eye and target together (default) or rotate about a fixed eye. */
  shakeMode?: 'offset' | 'rotate'
  /** Fraction of camera shake to apply, from zero to one. Defaults to one. */
  shakeShare?: number
  /** Sweep radius kept clear around the eye, in metres. Defaults to 0.3. */
  shakeRoom?: number
  mask?: ShotMask
  sway?: ShotSway
  playerFieldOfView?: { base: number; most: number }
}
export const defaultShot3D: Shot = { position3D: { x: 0, y: 4, z: 10 }, target3D: { x: 0, y: 0, z: 0 } }
export function focalLength3D(height: number, fieldOfView = 50) {
  return height / (2 * Math.tan((fieldOfView * Math.PI) / 360))
}
/** Describes the shot with its projection resolved. */
export type CameraView = Readonly<Omit<Shot, 'fieldOfView' | 'near' | 'far' | 'projection'>> & {
  readonly projection: Projection
  readonly near: number
  readonly far: number
}
/** Pairs the view and projection matrices with the active lens. */
export type CameraMatrices = {
  readonly toView: Matrix4
  readonly toPicture: Matrix4
  readonly projection: Projection
}

/**
 * Builds an orthographic projection matrix.
 * @param height - Vertical span in world units.
 * @param aspect - Width divided by height.
 * @param near - Near clipping distance.
 * @param far - Far clipping distance.
 * @param signed - Use a depth range from minus one to one.
 */
export function orthoLens(height: number, aspect: number, near: number, far: number, signed = false) {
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

export function cameraAxes({ position3D: eye, target3D, up3D = { x: 0, y: 1, z: 0 } }: Shot) {
  const back = normalize3D(subtract3D(eye, target3D))
  const across = cross(up3D, back)
  const right = normalize3D(dot(across, across) ? across : cross({ x: 0, y: 0, z: -1 }, back))
  const up = cross(back, right)
  return { right, up, back }
}

export function orientation(shot: Shot) {
  const { right, up, back } = cameraAxes(shot)
  return decompose3D(
    new Float32Array([right.x, right.y, right.z, 0, up.x, up.y, up.z, 0, back.x, back.y, back.z, 0, 0, 0, 0, 1]),
  )?.rotation3D
}

function viewMatrix(shot: Shot) {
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
    -dot(right, eye),
    -dot(up, eye),
    -dot(back, eye),
    1,
  ])
}
export function matricesForShot(
  shot: Shot,
  [width, height]: readonly [number, number],
  view: View,
  signed = false,
): CameraMatrices {
  const {
    near = 0.1,
    far = 400,
    projection: mode = { type: 'perspective', fieldOfView: shot.fieldOfView ?? 50 },
  } = shot
  const toView = viewMatrix(shot)
  const across = view.right - view.left,
    down = view.bottom - view.top
  const offsetX = (width - view.left - view.right) / across
  const offsetY = (view.top + view.bottom - height) / down
  let lens: Matrix4
  if (mode.type === 'orthographic') {
    lens = orthoLens((mode.height * down) / height, across / down, near, far, signed)
    lens[12] = offsetX
    lens[13] = offsetY
  } else {
    const extent = 2 * focalLength3D(height, mode.fieldOfView)
    lens = lens3D(extent / across, extent / down, offsetX, offsetY, near, far, signed)
  }
  return { toView, toPicture: multiply(lens, toView), projection: mode }
}
/** Build the view and projection transforms for a camera.
 * @param camera - Camera pose, lens and clipping distances.
 * @param shown - Visible screen bounds.
 * @example `cameraMatrices(camera, screen)`
 */
export function cameraMatrices(camera: CameraView, shown: View): CameraMatrices {
  const width = shown.right - shown.left,
    height = shown.bottom - shown.top
  return matricesForShot(camera, [width, height], { left: 0, top: 0, right: width, bottom: height })
}
/**
 * Builds the projection for a shot in the current view.
 * @param shot - Shot and lens settings.
 * @param size - Render target dimensions.
 * @param view - Active viewport.
 * @param signed - Use signed clip depth.
 */
export function projection(shot: Shot, size: readonly [number, number], view: View, signed = false) {
  return matricesForShot(shot, size, view, signed).toPicture
}
/** Cast a world-space ray through a point on the screen.
 * @param camera - Camera pose, lens and clipping distances.
 * @param shown - Visible screen bounds.
 * @param pointer - Point in those screen coordinates.
 * @example `cameraRay(camera, screen, pointer)`
 */
export function cameraRay(camera: CameraView, shown: View, pointer: Vector2D) {
  const { right, up, back } = cameraAxes(camera)
  const { position3D, projection: mode, near } = camera
  const height = shown.bottom - shown.top
  const scale = mode.type === 'orthographic' ? mode.height / height : 1 / focalLength3D(height, mode.fieldOfView)
  const offset = add3D(
    scale3D(right, (pointer.x - (shown.left + shown.right) / 2) * scale),
    scale3D(up, ((shown.top + shown.bottom) / 2 - pointer.y) * scale),
  )
  if (mode.type === 'orthographic')
    return { origin3D: add3D(position3D, subtract3D(offset, scale3D(back, near))), direction3D: scale3D(back, -1) }
  return { origin3D: { ...position3D }, direction3D: normalize3D(subtract3D(offset, back)) }
}
/** Reports a projected point's screen coordinates and visibility. */
export type Projected = { x: number; y: number; visible: boolean }
/** Map a world point to screen coordinates and report whether it lies inside the view.
 * @param matrix - Camera matrices or combined projection matrix.
 * @param view - Screen bounds.
 * @param point - World position.
 * @example `project(cameraMatrices(camera, screen), screen, position3D)`
 */
export function project(matrix: CameraMatrices | Matrix4, view: View, point: Vector3D): Projected {
  const { x, y, visible } = picture(matrix instanceof Float32Array ? matrix : matrix.toPicture, view, point)
  return { x, y, visible }
}
function picture(matrix: Matrix4, view: View, point: Vector3D) {
  const { x, y, z, w } = transform(matrix, point)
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

/**
 * Projects a world point into the viewport and retains its depth.
 * @param camera - View and projection transforms.
 * @param view - Destination viewport.
 * @param point - World position to project.
 */
export function projectWithDepth(camera: CameraMatrices, view: View, point: Vector3D) {
  const projected = picture(camera.toPicture, view, point)
  if (camera.projection.type === 'orthographic') projected.distance = -transform(camera.toView, point).z
  return projected
}

export type CameraOverride = (
  shot: Shot,
  size: readonly [number, number],
  view: View,
) => { shot: Shot; matrix: Matrix4; projection: Projection } | undefined
