import { watchDrag, type TouchLook } from './drag.ts'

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

/** True while the `?debug` window is on the page: the arrow stays, and leaving the window pauses nothing. */
export const debugShowing = (): boolean => document.querySelector('.automata-debug') !== null

/**
 * The pointer over the game's picture: where the finger or mouse holding it is (`at`), in game units, and the arrow
 * shown or hidden each frame (`show`). A finger a touch control took comes here handled; only the picture's own finger
 * lifted or cancelled lets go (4-h2).
 */
export function watchPointer(
  canvas: HTMLCanvasElement,
  pointAt: (x: number, y: number) => readonly [number, number],
  look?: TouchLook,
) {
  const controller = new AbortController()
  const options = { signal: controller.signal }
  if (look) watchDrag(canvas, look, undefined, options)
  let pointer: [number, number] | null = null
  let finger = -1
  const held = (e: PointerEvent): unknown =>
    !e.defaultPrevented && ((finger = e.pointerId), (pointer = [...pointAt(e.clientX, e.clientY)]))
  canvas.addEventListener('pointerdown', held, options)
  canvas.addEventListener('pointermove', (e) => pointer && e.pointerId === finger && held(e), options)
  for (const ends of ['pointerup', 'pointercancel', 'blur'])
    window.addEventListener(
      ends,
      (e) => (!(e instanceof PointerEvent) || e.pointerId === finger) && (pointer = null),
      options,
    )
  // The mouse arrow over the game in play: what was used last, and when the mouse last moved.
  let used: 'mouse' | 'keys' | 'pad' = 'mouse'
  let moved = performance.now()
  let padBefore = false
  // Anywhere on the page: a mouse used on the pause screen is the mouse in use when play comes back.
  for (const type of ['pointermove', 'pointerdown'])
    window.addEventListener(
      type,
      (e) => (e as PointerEvent).pointerType === 'mouse' && ([used, moved] = ['mouse', performance.now()]),
      options,
    )
  window.addEventListener('keydown', () => void (used = 'keys'), options)
  return {
    stop: () => controller.abort(),
    at: (): [number, number] | null => pointer,
    /** `playing` is asked only without the debug window, whose one-step hold a question would spend. */
    show(playing: () => boolean): void {
      const pad = padBusy(navigator.getGamepads?.() ?? [])
      if (pad && !padBefore) used = 'pad'
      padBefore = pad
      const still = performance.now() - moved
      const debug = debugShowing()
      const cursor = pointerShows({ playing: !debug && playing(), debug, used, still }) ? '' : 'none'
      if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor
    },
  }
}
