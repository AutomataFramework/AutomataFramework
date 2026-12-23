import type { Simulation } from '../engine/types.ts'
import { type Context, context, partOf } from '../world/context.ts'
import { type Vector2D, distance2D } from '../numbers/vector-2d.ts'
import { clamp } from '../numbers/numbers.ts'

import type { Position } from '../view/stage.ts'
import { playSound as enqueue, type QueuedSound, type QueuedTrack, takeSounds as drain } from './queue.ts'
export type SoundOptions = Omit<QueuedSound['options'], 'position2D'> & Partial<Position>
export type Ask = QueuedTrack | { id: string; options: SoundOptions }
export const takeSounds: (simulation: Simulation | undefined) => Ask[] = drain
export function playSound(simulation: Simulation, id: string, options: SoundOptions = {}): void {
  const request = options.position3D ? { ...options, position3D: { ...options.position3D } } : options
  enqueue(simulation, id, request)
}
export type Listener2D = { position2D: Vector2D; width: number; facing?: number }
export type Heard = Position &
  Pick<SoundOptions, 'markKind' | 'danger' | 'lift'> & {
    near: boolean
    bearing?: number
    facing?: number
    id: string
    mark: string
    pan: number
    gain: number
    seconds: number
  }
const key = Symbol('listener')
const listenerOf = (own: Context) => partOf(key, (): { current?: Listener2D } => ({}), own)
export function listenFrom2D(position2D: Vector2D, width: number, facing?: number): void {
  listenerOf(context()).current = { position2D: { ...position2D }, width, ...(facing !== undefined && { facing }) }
}
export function takeListener2D(own: Context = context()): Listener2D | undefined {
  const view = listenerOf(own)
  const current = view.current
  delete view.current
  return current
}
export function placeSound2D(position2D: Vector2D, listener: Listener2D, { near, far } = { near: 200, far: 900 }) {
  const x = position2D.x - listener.position2D.x
  const distance = distance2D(position2D, listener.position2D)
  return {
    pan: listener.width > 0 ? clamp((2 * x) / listener.width, -0.8, 0.8) : 0,
    gain: distance <= near ? 1 : distance >= far ? 0 : (far - distance) / (far - near),
  }
}
