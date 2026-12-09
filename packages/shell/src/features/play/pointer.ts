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

/** True while any pad has a button held or a stick pushed: a new press hides the arrow at once. */
export const padBusy = (pads: readonly (Gamepad | null)[]): boolean =>
  pads.some((pad) => pad?.buttons.some((button) => button.pressed) || pad?.axes.some((axis) => Math.abs(axis) > 0.5))
