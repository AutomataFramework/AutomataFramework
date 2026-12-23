import type { Renderer } from '../engine/types.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { angleOf } from '../numbers/angles.ts'
import { type Listener3D, type SimulationHost, type InsideHost } from '../world/host.ts'
import { clamp } from '../numbers/numbers.ts'
import { type Vector3D, cross3D, dot3D, length3D, normalize3D, subtract3D } from '../numbers/vector-3d.ts'

export type { Listener3D } from '../world/host.ts'

export function listenFrom3D(renderer: Renderer, position3D: Vector3D, forward3D: Vector3D, up3D: Vector3D): void {
  rendererHost(renderer).listener3D = {
    position3D: { ...position3D },
    forward3D: { ...forward3D },
    up3D: { ...up3D },
  }
}

export function hasListener3D(own: SimulationHost | Renderer): boolean {
  return ('shared' in own ? rendererHost(own) : own).listener3D !== undefined
}

export function takeListener3D(own: SimulationHost): Listener3D | undefined {
  const current = own.listener3D
  if (current) (own as InsideHost).listener3D = undefined
  return current
}

export function placeSound3D(
  position3D: Vector3D,
  listener: Listener3D,
  { near, far } = { near: 2, far: 30 },
): { pan: number; gain: number; bearing: number; lift?: 'above' | 'below' } {
  const offset = subtract3D(position3D, listener.position3D)
  const distance = length3D(offset)
  const forward = normalize3D(listener.forward3D)
  const right = normalize3D(cross3D(forward, listener.up3D))
  const across = dot3D(offset, right)
  const height = distance ? dot3D(offset, cross3D(right, forward)) / distance : 0
  return {
    pan: distance ? clamp(across / distance, -0.8, 0.8) : 0,
    gain: distance <= near ? 1 : distance >= far ? 0 : (far - distance) / (far - near),
    bearing: angleOf(-dot3D(offset, forward), across),
    ...(Math.abs(height) > 0.5 && { lift: height > 0 ? 'above' : 'below' }),
  }
}
