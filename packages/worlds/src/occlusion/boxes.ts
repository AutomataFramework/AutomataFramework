import type { Point2D } from '@automataframework/3d/scene'
import type { Vector3D } from '@automataframework/core'

export type Portal = {
  id: string
  from: string
  to: string
  a2D: Point2D
  b2D: Point2D
  bottom: number
  top: number
  clearance: { width: number }
  kind?: unknown
  door?: { closed: boolean } | undefined
}

// Project onto the portal's tangent and normal without normalizing. The door
// extends two centimetres to each side of its plane, as in openBuiltWorld.
export function box(portal: Portal) {
  const {
    a2D: [x, z],
    b2D: [endX, endZ],
    bottom,
    top,
    clearance,
  } = portal
  const along = endX - x
  const across = endZ - z
  const widthSquared = along * along + across * across
  const depth = clearance.width * 0.02
  function project(point: Vector3D) {
    return [(point.x - x) * along + (point.z - z) * across, point.y, (point.z - z) * along - (point.x - x) * across]
  }
  const lower = [0, bottom, -depth]
  const upper = [widthSquared, top, depth]
  return {
    open: portal.door?.closed === false,
    crosses(from3D: Vector3D, to3D: Vector3D) {
      const start = project(from3D)
      const end = project(to3D)
      // Clip the segment to three slabs. Keep both bounds as fractions.
      let enter = 0,
        enterScale = 1,
        leave = 1,
        leaveScale = 1
      for (let axis = 0; axis < 3; axis++) {
        const first = start[axis]!
        const last = end[axis]!
        const low = lower[axis]!
        const high = upper[axis]!
        if (first === last) {
          if (first < low || first > high) return false
          continue
        }
        const forward = first < last
        const scale = forward ? last - first : first - last
        const near = forward ? low - first : first - high
        const far = forward ? high - first : first - low
        if (near * enterScale > enter * scale) {
          enter = near
          enterScale = scale
        }
        if (far * leaveScale < leave * scale) {
          leave = far
          leaveScale = scale
        }
        if (enter * leaveScale > leave * enterScale) return false
      }
      return leave > 0 && enter < enterScale
    },
  }
}
