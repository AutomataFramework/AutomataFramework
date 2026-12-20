import { clamp } from '@automataframework/core'
import { shortBoxHeight } from '../touch-arcs/arcs.ts'
import { type Spot, controlMeant } from '../touch-places/nearest.ts'
import type { Box } from '../touch-places/places.ts'

/** In a short picture the floating stick's usual ring would cover most of its half. Only its drawn disc stays put. */
export function nearbyControl(point: [number, number], box: Box, controls: Spot[], home?: Spot): number | undefined {
  return controlMeant(point, controls, box.height <= shortBoxHeight ? home : undefined)
}

/**
 * True when a finger at `point` is the floating stick's to take: inside the box, on the half of it where the stick's
 * home is, and clear of every control's ring.
 */
export function stickTakes(point: [number, number], box: Box, home: Spot, controls: Spot[]): boolean {
  const [x, y] = point
  if (x < 0 || y < 0 || x > box.width || y > box.height) return false
  if (home.x < box.width / 2 !== x < box.width / 2) return false
  return nearbyControl(point, box, controls, home) === undefined
}

/** Where the stick's middle sits for a finger at `point`: right under it, but always whole inside the box. */
export function stickPlace(point: [number, number], box: Box, radius: number): [number, number] {
  const keep = (at: number, across: number): number => clamp(at, radius, across - radius)
  return [keep(point[0], box.width), keep(point[1], box.height)]
}
