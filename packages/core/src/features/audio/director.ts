/** How long music or background sound takes to fade in or out, in seconds. */
export const fadeSeconds = 1.5

export type TrackOptions = {
  /** Start where the track had got to when it last stopped or faded out, instead of from its beginning. */
  resume?: boolean
}

/** What the page must do to carry out a decision: start a track, ramp its own volume, or stop it. */
export type Order =
  | { start: string; offset: number; at: number }
  | { fade: string; from: number; to: number; at: number; until: number }
  | { stop: string }

type Track = {
  /** A fade, from one level to another, starting at `at` and taking `fadeSeconds`. */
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
export function createDirector(lengthOf: (id: string) => number) {
  const tracks = new Map<string, Track>()
  /** Where each track had got to when it last stopped or faded out, in seconds. */
  const places = new Map<string, number>()

  const levelOf = (track: Track, now: number): number => {
    const done = Math.min(1, Math.max(0, (now - track.at) / fadeSeconds))
    return track.from + (track.to - track.from) * done
  }
  const placeOf = (id: string, track: Track, now: number): number => {
    const length = lengthOf(id)
    const place = track.offset + now - track.began
    return length > 0 ? place % length : place
  }
  const fade = (id: string, track: Track, to: number, now: number): Order => {
    track.from = levelOf(track, now)
    track.to = to
    track.at = now
    return { fade: id, from: track.from, to, at: now, until: now + fadeSeconds }
  }
  const fadeOutAll = (now: number, but?: string): Order[] => {
    const orders: Order[] = []
    for (const [id, track] of tracks) {
      if (id === but || track.to === 0) continue
      places.set(id, placeOf(id, track, now))
      orders.push(fade(id, track, 0, now))
    }
    return orders
  }
  /** Forgets the tracks whose fade out has ended, and says to stop them. */
  const settle = (now: number): Order[] => {
    const orders: Order[] = []
    for (const [id, track] of tracks) {
      if (track.to === 0 && now - track.at >= fadeSeconds) {
        tracks.delete(id)
        orders.push({ stop: id })
      }
    }
    return orders
  }

  return {
    /** Plays a track, fading out any other. The track already playing or fading in, asked again, does nothing. */
    play(id: string, options: TrackOptions, now: number): Order[] {
      const orders = settle(now)
      const there = tracks.get(id)
      if (there?.to === 1) return orders
      orders.push(...fadeOutAll(now, id))
      if (there) return [...orders, fade(id, there, 1, now)]
      const offset = options.resume === true ? (places.get(id) ?? 0) : 0
      const track: Track = { from: 0, to: 0, at: now, began: now, offset }
      tracks.set(id, track)
      return [...orders, { start: id, offset, at: now }, fade(id, track, 1, now)]
    },
    /** Fades out whatever plays. */
    stop(now: number): Order[] {
      return [...settle(now), ...fadeOutAll(now)]
    },
    settle,
    /** Each track still heard, with its own level from 0 to 1, in the order they started. */
    levels(now: number): { id: string; level: number }[] {
      return [...tracks].map(([id, track]) => ({ id, level: levelOf(track, now) }))
    },
  }
}
