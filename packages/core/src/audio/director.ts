import type { TrackOptions } from '../requests/queue.ts'
import { clamp } from '../numbers/numbers.ts'
/** How long music or background sound takes to fade in or out, in seconds. */
export const fadeSeconds = 1.5

/**
 * The level `progress` (0 to 1) of the way through a fade from `from` to `to`. Loudness is heard on a log scale, so a
 * straight line from 1 to 0 under one from 0 to 1 dips in the middle. This is equal-power: the level is the sine of an
 * angle that moves evenly, so two tracks crossing keep the sum of their squared levels at 1. A fade from part way picks
 * up at the angle of its level, so it never jumps.
 */
export function fadeLevel(from: number, to: number, progress: number): number {
  const start = Math.asin(clamp(from))
  const end = Math.asin(clamp(to))
  return Math.sin(start + (end - start) * clamp(progress))
}

/** What the page must do to carry out a decision: start a track, ramp its own volume, or stop it. */
export type Order =
  | { start: string; offset: number; at: number }
  | { fade: string; from: number; to: number; at: number; until: number }
  | { stop: string }

type Track = {
  /** Seconds for this ramp, including zero for a cut. */
  duration: number
  from: number
  to: number
  at: number
  /** The time it started, and where in the track that was. */
  began: number
  offset: number
}

/**
 * Decides what one bus of tracks does (music, or background sound): which one plays, the fade between them, and where
 * each one had got to. It knows no Web Audio and reads no clock: every call is handed the time (ports and adapters;
 * `createAudio` carries the orders out). A track is silent, fading in, playing or fading out (State), read from its
 * fade and the time.
 */
export function createDirector(
  lengthOf: (id: string) => number,
  tracks = new Map<string, Track>(),
  places = new Map<string, number>(),
) {
  const levelOf = (track: Track, now: number): number => {
    return track.duration === 0 ? track.to : fadeLevel(track.from, track.to, (now - track.at) / track.duration)
  }
  const placeOf = (id: string, track: Track, now: number): number => {
    const length = lengthOf(id)
    const place = track.offset + now - track.began
    return length > 0 ? place % length : place
  }
  const fade = (id: string, track: Track, to: number, now: number, duration: number): Order => {
    track.from = levelOf(track, now)
    track.to = to
    track.at = now
    track.duration = duration
    return { fade: id, from: track.from, to, at: now, until: now + duration }
  }
  const fadeOutAll = (now: number, duration: number, but?: string): Order[] => {
    const orders: Order[] = []
    for (const [id, track] of tracks) {
      if (id === but) continue
      if (track.to !== 0) places.set(id, placeOf(id, track, now))
      if (duration === 0) {
        tracks.delete(id)
        orders.push({ stop: id })
      } else if (track.to !== 0) orders.push(fade(id, track, 0, now, duration))
    }
    return orders
  }
  /** Forgets the tracks whose fade out has ended, and says to stop them. */
  const settle = (now: number): Order[] => {
    const orders: Order[] = []
    for (const [id, track] of tracks) {
      if (track.to === 0 && now - track.at >= track.duration) {
        tracks.delete(id)
        orders.push({ stop: id })
      }
    }
    return orders
  }

  return {
    preview() {
      return createDirector(lengthOf, new Map([...tracks].map(([id, track]) => [id, { ...track }])), new Map(places))
    },
    ramps(now: number): Order[] {
      return [...tracks].map(([id, track]) => ({
        fade: id,
        from: levelOf(track, now),
        to: track.to,
        at: now,
        until: Math.max(now, track.at + track.duration),
      }))
    },
    /** Plays a track, fading out any other. The track already playing or fading in, asked again, does nothing. */
    play(id: string, options: TrackOptions, now: number): Order[] {
      const orders = settle(now)
      const there = tracks.get(id)
      if (there?.to === 1) return orders
      const duration = options.fadeSeconds ?? fadeSeconds
      orders.push(...fadeOutAll(now, duration, id))
      if (there) return [...orders, fade(id, there, 1, now, duration)]
      const offset = options.resume === true ? (places.get(id) ?? 0) : 0
      const track: Track = { duration, from: 0, to: 0, at: now, began: now, offset }
      tracks.set(id, track)
      return [...orders, { start: id, offset, at: now }, fade(id, track, 1, now, duration)]
    },
    /** Fades out whatever plays. */
    stop(now: number): Order[] {
      return [...settle(now), ...fadeOutAll(now, fadeSeconds)]
    },
    settle,
    /** Each track still heard, with its own level from 0 to 1, in the order they started. */
    levels(now: number): { id: string; level: number }[] {
      return [...tracks].map(([id, track]) => ({ id, level: levelOf(track, now) }))
    },
  }
}
