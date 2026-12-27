import { type Vector2D, normalize2D } from '@automataframework/core'

/**
 * Converts a hit direction into weights for the screen edges.
 * @param from2D - Direction of the hit.
 */
export function sidesFrom2D(from2D?: Vector2D) {
  const { x, y } = normalize2D(from2D ?? { x: 0, y: 0 })
  if (x === 0 && y === 0) return { left: 1, right: 1, top: 1, bottom: 1 }
  return {
    left: Math.max(0, -x),
    right: Math.max(0, x),
    top: Math.max(0, -y),
    bottom: Math.max(0, y),
  }
}

/**
 * Clip the segment from a point in the box. The angle is clockwise from the right, in radians.
 * @param box - Rectangle to intersect.
 * @param from - Ray origin.
 * @param to - Point determining the ray direction.
 */
export function edgePoint2D(
  box: { left: number; top: number; width: number; height: number },
  from: Vector2D,
  to: Vector2D & { visible?: boolean },
) {
  const { left, top, width, height } = box
  // An off-camera target can project inside a letterboxed page. Extend its ray to the edge.
  const x = to.visible === false && to.x === from.x && to.y === from.y ? 1 : to.x - from.x
  const y = to.y - from.y
  const angle = Math.atan2(y, x)
  const right = left + width
  const bottom = top + height
  if (to.visible !== false && to.x >= left && to.x <= right && to.y >= top && to.y <= bottom)
    return { ...to, angle, inside: true }
  const across = x === 0 ? Infinity : ((x > 0 ? right : left) - from.x) / x
  const down = y === 0 ? Infinity : ((y > 0 ? bottom : top) - from.y) / y
  const share = Math.min(across, down)
  return { x: from.x + share * x, y: from.y + share * y, angle, inside: false }
}
