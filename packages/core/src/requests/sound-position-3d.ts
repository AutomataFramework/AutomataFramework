import type { Renderer } from '../engine/types.ts'
import { rendererContext } from '../simulation/renderer.ts'
import { angleOf } from '../numbers/angles.ts'
import { type Context, context, partOf } from '../world/context.ts'
import { clamp } from '../numbers/numbers.ts'
import { type Vector3D, cross3D, dot3D, length3D, normalize3D, subtract3D } from '../numbers/vector-3d.ts'

export type Listener3D = { position3D: Vector3D; forward3D: Vector3D; up3D: Vector3D }
const key = Symbol('listener3D')
const listenerOf = (own: Context) => partOf(key, (): { current?: Listener3D } => ({}), own)

export function listenFrom3D(renderer: Renderer, position3D: Vector3D, forward3D: Vector3D, up3D: Vector3D): void {
  listenerOf(rendererContext(renderer)).current = {
    position3D: { ...position3D },
    forward3D: { ...forward3D },
    up3D: { ...up3D },
  }
}

export function hasListener3D(own: Context | Renderer = context()): boolean {
  return listenerOf('plan' in own ? rendererContext(own) : own).current !== undefined
}

export function takeListener3D(own: Context = context()): Listener3D | undefined {
  const view = listenerOf(own)
  const current = view.current
  delete view.current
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
