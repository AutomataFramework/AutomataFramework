import type { Renderer } from '../engine/types.ts'
import { rendererHost } from '../simulation/renderer.ts'
import type { Facing, InsideHost, SimulationHost } from '../world/host.ts'

export type { Facing } from '../world/host.ts'

/**
 * Supplies the view's position and heading for the HUD, outside saved simulation state.
 * @param own - Host or renderer for this view.
 * @param facing - Ground position and clockwise heading in degrees from north.
 */
export function faceFrom(own: SimulationHost | Renderer, facing: Facing): void {
  const host = 'shared' in own ? rendererHost(own) : own
  host.facing = { position2D: { ...facing.position2D }, degrees: facing.degrees }
}

/**
 * Consumes the latest facing supplied for this view.
 * @param own - Host for the view.
 */
export function takeFacing(own: SimulationHost): Facing | undefined {
  const current = own.facing
  if (current) (own as InsideHost).facing = undefined
  return current
}
