import type { Renderer } from '../engine/types.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { angleOf } from '../numbers/angles.ts'
import { type Listener3D, type SimulationHost, type InsideHost } from '../world/host.ts'
import { clamp } from '../numbers/numbers.ts'
import { type Vector3D, cross, dot, length3D, normalize3D, subtract3D } from '../numbers/vector-3d.ts'

export type { Listener3D } from '../world/host.ts'

/**
 * Positions and orients the listener in 3D space.
 * @param renderer - Renderer for the current view.
 * @param position3D - Listener location.
 * @param forward - Forward direction.
 * @param up3D - Up direction.
 * @param options - Use head-related panning for headphones.
 */
export function listenFrom3D(
  renderer: Renderer,
  position3D: Vector3D,
  forward: Vector3D,
  up3D: Vector3D,
  options?: { head?: boolean },
): void {
  rendererHost(renderer).listener3D = {
    position3D: { ...position3D },
    forward3D: { ...forward },
    up3D: { ...up3D },
    ...(options?.head && { head: true }),
  }
}

/**
 * Checks whether a listener is available.
 * @param own - Owner of the listener state.
 */
export function hasListener(own: SimulationHost | Renderer): boolean {
  return ('shared' in own ? rendererHost(own) : own).listener3D !== undefined
}

/**
 * Consumes a host's pending 3D listener placement.
 * @param own - Host supplying listener state.
 */
export function takeListener3D(own: SimulationHost): Listener3D | undefined {
  const current = own.listener3D
  if (current) (own as InsideHost).listener3D = undefined
  return current
}

/**
 * Calculates pan, gain, bearing and elevation cues for a spatial sound.
 * @param position3D - Sound source position.
 * @param listener - Listener position and orientation.
 */
export function placeSound3D(
  position3D: Vector3D,
  listener: Listener3D,
  { near, far } = { near: 2, far: 30 },
): { pan: number; gain: number; bearing: number; lift?: 'above' | 'below' } {
  const offset = subtract3D(position3D, listener.position3D)
  const distance = length3D(offset)
  const forward = normalize3D(listener.forward3D)
  const right = normalize3D(cross(forward, listener.up3D))
  const across = dot(offset, right)
  const height = distance ? dot(offset, cross(right, forward)) / distance : 0
  return {
    pan: distance ? clamp(across / distance, -0.8, 0.8) : 0,
    gain: distance <= near ? 1 : distance >= far ? 0 : (far - distance) / (far - near),
    bearing: angleOf(-dot(offset, forward), across),
    ...(Math.abs(height) > 0.5 && { lift: height > 0 ? 'above' : 'below' }),
  }
}
