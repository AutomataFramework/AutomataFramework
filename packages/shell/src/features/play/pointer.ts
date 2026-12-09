/** How long a still mouse keeps its arrow over the game in play, in milliseconds. */
const stillMouseMs = 3000

/**
 * Whether the mouse arrow shows over the game (State, read each frame): always off play and while the `?debug` window
 * is open; in play, hidden while keys or a pad are in use, and once the mouse has been still for `stillMouseMs`.
 */
export function pointerShows(now: {
  playing: boolean
  debug: boolean
  /** The device used last: a mouse that moved, or keys or a pad. */
  used: 'mouse' | 'keys' | 'pad'
  /** Milliseconds since the mouse last moved. */
  still: number
}): boolean {
  if (!now.playing || now.debug) return true
  return now.used === 'mouse' && now.still < stillMouseMs
}
