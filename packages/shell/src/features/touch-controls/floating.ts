import { clamp, distance2D } from '@automataframework/core'
import type { Spot } from '../touch-places/nearest.ts'

/** The box the controls are drawn in, in pixels; a point in it is measured from its top left corner. */
type Box = { width: number; height: number }

/**
 * True when a finger at `point` is the floating stick's to take: inside the box, on the half of it where the stick's
 * home is, and clear of every control's ring (its own home's ring included: that is a near miss on the stick).
 */
export function stickTakes(point: [number, number], box: Box, home: Spot, controls: Spot[]): boolean {
  const [x, y] = point
  if (x < 0 || y < 0 || x > box.width || y > box.height) return false
  if (home.x < box.width / 2 !== x < box.width / 2) return false
  return controls.every((spot) => distance2D({ x, y }, spot) > spot.radius * 2)
}

/** Where the stick's middle sits for a finger at `point`: right under it, but always whole inside the box. */
export function stickPlace(point: [number, number], box: Box, radius: number): [number, number] {
  const keep = (at: number, across: number): number => clamp(at, radius, across - radius)
  return [keep(point[0], box.width), keep(point[1], box.height)]
}
