import { cross, dot, normalize3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'
import { Vector4 } from 'three/webgpu'
import { cameraAxes, type CameraView } from '../../cameras/camera.ts'
import { multiply, transform, type Matrix4 } from '../../geometry/matrix.ts'
import type { FrameView3D } from '../../render-graph/types.ts'
import type { Mirror } from '../../scene/placed/mirror.ts'

/** Reflect the camera basis and keep the half-space containing the original eye. */
export function reflectedView(camera: CameraView, world: Matrix4, main: Matrix4) {
  const axis = (index: number) => ({ x: world[index]!, y: world[index + 1]!, z: world[index + 2]! })
  const centre = axis(12)
  const normal = normalize3D(cross(axis(0), axis(4)))
  const normal3D = dot(subtract3D(camera.position3D, centre), normal) < 0 ? scale3D(normal, -1) : normal
  const distance = dot(centre, normal3D)
  const reflect = (point: Vector3D, offset = distance) =>
    subtract3D(point, scale3D(normal3D, 2 * (dot(point, normal3D) - offset)))
  // Preserve the main viewport, including asymmetric crops. Reverse x to restore handedness.
  const projection = main.slice()
  const direction = transform(main, normal3D, 0)
  const rows = [direction.x, direction.y, direction.z, direction.w]
  for (const [column, factor] of [normal3D.x, normal3D.y, normal3D.z, -distance].entries()) {
    for (const [row, delta] of rows.entries()) {
      const index = column * 4 + row
      projection[index] = (main[index]! - 2 * factor * delta) * (row === 0 ? -1 : 1)
    }
  }
  return {
    projection,
    camera: {
      ...camera,
      position3D: reflect(camera.position3D),
      target3D: reflect(camera.target3D),
      up3D: reflect(cameraAxes(camera).up, 0),
    },
    clip: { normal3D, distance },
  }
}

// Clip before dividing by w. A near edge can cross the eye or extend far off screen.
function coverage(matrix: Matrix4) {
  let polygon = [-1, 1, 1, -1].map((x, index) => {
    const point = transform(matrix, { x: x / 2, y: index < 2 ? -0.5 : 0.5, z: 0 })
    return new Vector4().copy(point)
  })
  for (const plane of [
    new Vector4(1, 0, 0, 1),
    new Vector4(-1, 0, 0, 1),
    new Vector4(0, 1, 0, 1),
    new Vector4(0, -1, 0, 1),
    new Vector4(0, 0, 1, 0),
    new Vector4(0, 0, -1, 1),
  ]) {
    const clipped: Vector4[] = []
    let prior = polygon.at(-1)!
    for (const point of polygon) {
      const a = prior.dot(plane),
        b = point.dot(plane)
      if (a < 0 !== b < 0) clipped.push(prior.clone().lerp(point, a / (a - b)))
      if (b >= 0) clipped.push(point)
      prior = point
    }
    polygon = clipped
  }
  let area = 0
  for (const [index, point] of polygon.entries()) {
    const next = polygon[(index + 1) % polygon.length]!
    area += (point.x * next.y - point.y * next.x) / (point.w * next.w)
  }
  return Math.abs(area) / 8
}

/** Rank visible rectangles by clipped area, retaining the other surfaces for sky light. */
export function mirrorSurfaces({ draws, quality }: FrameView3D, available: number) {
  const limit = Math.min(available, quality === 'ultra' ? 2 : quality === 'high' ? 1 : 0)
  return (draws.scene?.objects ?? [])
    .flatMap(({ id, visible, components, world }) => {
      const mirror = components?.mirror3D as Mirror | undefined
      if (!visible || !mirror?.strength) return []
      const material = (components?.material3D as { material: string } | undefined)?.material
      const placement = draws.scene?.currentWorld?.(id) ?? world
      const matrix = multiply(draws.projection, placement)
      for (let i = 0; i < 8; i++) matrix[i] = matrix[i]! * mirror.size2D[i < 4 ? 0 : 1]
      const area = coverage(matrix)
      return area > 0 ? [{ id, mirror, material, placement, matrix, area }] : []
    })
    .toSorted((a, b) => b.area - a.area)
    .map((surface, index) => Object.assign(surface, { selected: index < limit }))
}
