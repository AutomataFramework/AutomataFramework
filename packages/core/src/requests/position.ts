import type { Renderer, Simulation } from '../engine/types.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { type Listener2D, type SimulationHost, type InsideHost } from '../world/host.ts'
import { type Vector2D, distance2D } from '../numbers/vector-2d.ts'
import { clamp } from '../numbers/numbers.ts'

import type { Vector3D } from '../numbers/vector-3d.ts'
import type { Position } from '../view/stage.ts'
import { playSound as enqueue, type QueuedSound, type QueuedTrack, takeSounds as drain } from './queue.ts'
/** Controls playback of a sound request. */
export type SoundOptions = Omit<QueuedSound['options'], 'position2D'> &
  Partial<Position> & {
    /** Source velocity relative to the listener, in metres per second. */
    velocity3D?: Vector3D
  }
/** Queues a track change or sound playback with its options. */
export type Ask = QueuedTrack | { tick?: number; id: string; options: SoundOptions }
/**
 * Collects pending sound requests.
 * @param simulation - Simulation holding the sounds.
 * @param keepEffects - Whether to requeue sound effects after draining tracks.
 */
export const takeSounds: (simulation: Simulation | undefined, keepEffects?: boolean) => Ask[] = drain
/** Queue a sound for the host after this tick.
 * @param simulation - Run that produced the sound.
 * @param id - Sound in the game manifest.
 * @param options - Playback and spatial settings.
 * @example `playSound(simulation, 'coin')`
 */
export function playSound(simulation: Simulation, id: string, options: SoundOptions = {}): void {
  const request = options.position3D
    ? {
        ...options,
        position3D: { ...options.position3D },
        ...(options.velocity3D && { velocity3D: { ...options.velocity3D } }),
      }
    : options
  enqueue(simulation, id, request)
}
export type { Listener2D } from '../world/host.ts'
/** Describes how a sound reaches the listener. */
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
/**
 * Places the audio listener in the 2D view.
 * @param renderer - Renderer for the current view.
 * @param position2D - Listener position.
 * @param width - Width of the listening view.
 * @param facing - Listener orientation.
 */
export function listenFrom2D(renderer: Renderer, position2D: Vector2D, width: number, facing?: number): void {
  rendererHost(renderer).listener2D = { position2D: { ...position2D }, width, ...(facing !== undefined && { facing }) }
}
/**
 * Consumes a host's pending 2D listener placement.
 * @param own - Host supplying listener state.
 */
export function takeListener2D(own: SimulationHost): Listener2D | undefined {
  const current = own.listener2D
  if (current) (own as InsideHost).listener2D = undefined
  return current
}
/**
 * Calculates stereo pan and distance gain for a planar sound.
 * @param position2D - Sound source position.
 * @param listener - Listener position and view width.
 */
export function placeSound2D(position2D: Vector2D, listener: Listener2D, { near, far } = { near: 200, far: 900 }) {
  const x = position2D.x - listener.position2D.x
  const distance = distance2D(position2D, listener.position2D)
  return {
    pan: listener.width > 0 ? clamp((2 * x) / listener.width, -0.8, 0.8) : 0,
    gain: distance <= near ? 1 : distance >= far ? 0 : (far - distance) / (far - near),
  }
}
