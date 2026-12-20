import type { Vector2D } from '../maths/vector-2d.ts'
import { boundedQueue } from '../../lib/queue.ts'
import { type Context, context, partOf } from '../context/context.ts'
import type { TrackOptions } from './director.ts'

export type { TrackOptions } from './director.ts'
export type SoundOptions = {
  position2D?: Vector2D
  reach?: { near: number; far: number }
  mark?: string
  markKind?: 'steps' | 'door' | 'bell' | 'voice' | 'pickup' | 'beast'
  danger?: boolean
  lift?: 'above' | 'below'
  volume?: number
  bus?: 'effects' | 'music' | 'background'
  loop?: boolean
  /** How far each copy may play higher or lower, from 0 (none: a voice line, a tune) to 0.5. 0.05 when not named. */
  pitch?: number
}
export type QueuedSound = { id: string; options: SoundOptions }
/** Music or background sound asked for by name; no name stops it. */
export type QueuedTrack = { track: 'music' | 'background'; id: string | undefined; options: TrackOptions }
export type Ask = QueuedSound | QueuedTrack

const key = Symbol('sounds')
const asks = (own: Context) => partOf(key, () => boundedQueue<Ask>(256), own)

/** Asks for a sound. A game's `update` calls this; it only writes a line in its context's list. The browser plays the list (`createAudio().playQueued(own)`); in Node nobody does, so it is silent and keeps no more than the newest 256. */
export function playSound(id: string, options: SoundOptions = {}): void {
  asks(context()).push({
    id,
    options: options.position2D ? { ...options, position2D: { ...options.position2D } } : options,
  })
}

/**
 * Asks for music by name: it fades in over 1.5 s, fading out what played before. Music always loops. Asking for the
 * track that already plays does nothing, so ask every step, from the state: after a load the right track plays.
 */
export function playMusic(id: string, options: TrackOptions = {}): void {
  asks(context()).push({ track: 'music', id, options })
}

/** Fades the music out over 1.5 s. */
export function stopMusic(): void {
  asks(context()).push({ track: 'music', id: undefined, options: {} })
}

/** Asks for background sound (wind, a crowd) by name, on its own bus under the music; it behaves as `playMusic` does. */
export function playBackground(id: string, options: TrackOptions = {}): void {
  asks(context()).push({ track: 'background', id, options })
}

/** Fades the background sound out over 1.5 s. */
export function stopBackground(): void {
  asks(context()).push({ track: 'background', id: undefined, options: {} })
}

/** Hands over the sounds, music and background sound `own` asked for since the last call, and forgets them. */
export function takeSounds(own: Context = context()): Ask[] {
  return asks(own).take()
}
