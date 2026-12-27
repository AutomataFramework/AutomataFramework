import type { MusicTempo, MusicTransition } from '../audio-content/tempo.ts'
import type { Simulation } from '../engine/types.ts'
import { gameTick } from '../numbers/timers.ts'
import { request } from '../events/effects.ts'
import { takeEffects } from '../simulation/run.ts'
import type { Vector2D } from '../numbers/vector-2d.ts'

/** Controls playback of a music or background track. */
export type TrackOptions = {
  tempo?: MusicTempo
  transitions?: readonly MusicTransition[]
  fadeSeconds?: number
  layers?: readonly { sound: string; gain: number }[]
  /** Start where the track had got to when it last stopped or faded out, instead of from its beginning. */
  resume?: boolean
}

export type SoundOptions = {
  clip?: string
  position2D?: Vector2D
  reach?: { near: number; far: number }
  mark?: string
  markKind?: 'steps' | 'door' | 'bell' | 'voice' | 'pickup' | 'beast'
  danger?: boolean
  lift?: 'above' | 'below'
  volume?: number
  bus?: string
  loop?: boolean
  /** How far each copy may play higher or lower, from 0 (none: a voice line, a tune) to 0.5. 0.05 when not named. */
  pitch?: number
  playbackRate?: number
}
export type QueuedSound = { tick?: number; id: string; options: SoundOptions }
/** Music or background sound asked for by name; no name stops it. */
export type QueuedTrack = {
  tick?: number
  track: 'music' | 'background'
  id: string | undefined
  options: TrackOptions
}
export type Ask = QueuedSound | QueuedTrack

const sounds = request<Ask>('sounds', 256)

// Preserve the wire shape while retaining each request's own tick across a batched frame.
function enqueue(simulation: Simulation, asked: Ask) {
  simulation.emit(sounds, Object.defineProperty(asked, 'tick', { value: gameTick(simulation) }))
}

/** Asks for a sound. A game's `update` calls this; it only writes a line in its simulation's queue. The browser plays the list (`createAudio().playQueued(simulation)`); in Node nobody does, so it is silent and keeps no more than the newest 256. */
export function playSound(simulation: Simulation, id: string, options: SoundOptions = {}): void {
  const asked = {
    id,
    options: options.position2D ? { ...options, position2D: { ...options.position2D } } : options,
  }
  enqueue(simulation, asked)
}

function assertFadeSeconds(seconds: number | undefined) {
  if (seconds !== undefined && (!Number.isFinite(seconds) || seconds < 0))
    throw new RangeError('Use a finite, nonnegative fade duration.')
}

/** Request a track without restarting it if it is already playing.
 * @param simulation - Running game.
 * @param id - Music id.
 * @param options - Fade, layers, tempo and transition settings.
 * @example `playMusic(simulation, 'theme')`
 */
export function playMusic(simulation: Simulation, id: string, options: TrackOptions = {}): void {
  assertFadeSeconds(options.fadeSeconds)
  if (!options.layers && simulation.plan.requestMusic) return simulation.plan.requestMusic(simulation, id, options)
  enqueue(simulation, { track: 'music', id, options })
}

/**
 * Fades the music out over 1.5 s.
 * @param simulation - Simulation requesting the stop.
 */
export function stopMusic(simulation: Simulation): void {
  simulation.emit(sounds, { track: 'music', id: undefined, options: {} })
}

/**
 * Asks for background sound (wind, a crowd) by name, on its own bus under the music; it behaves as `playMusic` does.
 * @param simulation - Simulation requesting playback.
 * @param id - Background track ID.
 * @param options - Playback settings.
 */
export function playBackground(simulation: Simulation, id: string, options: TrackOptions = {}): void {
  assertFadeSeconds(options.fadeSeconds)
  enqueue(simulation, { track: 'background', id, options })
}

/**
 * Fades the background sound out over 1.5 s.
 * @param simulation - Simulation requesting the stop.
 */
export function stopBackground(simulation: Simulation): void {
  simulation.emit(sounds, { track: 'background', id: undefined, options: {} })
}

export function takeSounds(simulation: Simulation | undefined, keepEffects = false): Ask[] {
  if (!simulation) return []
  const requests = takeEffects(simulation, sounds)
  if (keepEffects) for (const item of requests) if (!('track' in item)) simulation.emit(sounds, item)
  return requests
}
