import { clamp } from '../numbers/numbers.ts'

/**
 * How many times bigger than the game's own size the canvas is shown in a box. Pixel art keeps whole numbers, except
 * in a box smaller than the game itself, where it is shrunk rather than cropped; anything else fills the box and keeps
 * its shape.
 * @param boxWidth - Available width.
 * @param boxHeight - Available height.
 * @param width - Game width.
 * @param height - Game height.
 * @param whole - Whether to prefer integer scaling.
 */
export function fitScale(boxWidth: number, boxHeight: number, width: number, height: number, whole: boolean): number {
  const fit = Math.min(boxWidth / width, boxHeight / height)
  if (!(fit > 0)) return 1
  return whole && fit >= 1 ? Math.floor(fit) : fit
}

/** Which ways a game may show more of its world than its `size` (`automata.json`'s `grows`). */
export type Grows = 'both' | 'wider' | 'taller' | 'none'
/** Defines a rectangular area by origin and dimensions. */
export type Rectangle = { left: number; top: number; width: number; height: number }
/** What a game sees, in its own pixels: the part always seen is 0, 0 to its `size`, and there may be more each side. */
export type View = { left: number; top: number; right: number; bottom: number }
/** How a game is shown in a box: `canvas` and `origin` (the game's 0, 0) are in the box's pixels. */
export type Shown = { scale: number; canvas: Rectangle; origin: [number, number]; view: View }

// A hair under a whole pixel is that pixel, so a sum that lands a float's width past a whole number is not one more.
const hair = 1e-6
const roundOut = (value: number): number => Math.ceil(value - hair) + 0

/**
 * A box in page units, clipped and rounded inwards to whole game pixels.
 * @param box - Optional rectangle restricting the view.
 */
export function insideView({ scale, origin: [x, y], view }: Shown, box?: Rectangle): View {
  if (!box) return view
  const left = clamp(roundOut((box.left - x) / scale), view.left, view.right)
  const top = clamp(roundOut((box.top - y) / scale), view.top, view.bottom)
  return {
    left,
    top,
    right: clamp(-roundOut((x - box.left - box.width) / scale) + 0, left, view.right),
    bottom: clamp(-roundOut((y - box.top - box.height) / scale) + 0, top, view.bottom),
  }
}

/**
 * One way across (or down). Where the way grows the canvas runs from the box's start to its end; pixel art keeps the
 * game's pixels on whole steps from its 0, so its canvas may start up to a pixel early and run over (the box clips it).
 */
function along(
  box: number,
  keepFrom: number,
  keepLength: number,
  size: number,
  scale: number,
  grows: boolean,
  whole: boolean,
) {
  const origin = keepFrom + (keepLength - size * scale) / 2
  if (!grows) return { origin, at: origin, length: size * scale, from: 0, to: size }
  const before = whole ? roundOut(origin / scale) : origin / scale
  const at = origin - before * scale
  const count = whole ? roundOut((box - at) / scale) : (box - at) / scale
  return { origin, at, length: count * scale, from: -roundOut(before) + 0, to: roundOut(count - before) }
}

/**
 * Shows a game of `size` in `box` (step 10c): as big as it fits in `keep`, the part of the box a player can always see,
 * one scale both ways so nothing is stretched, and along every way it `grows`, the whole box covered with more of the
 * world. Pure: `run`, the shell and their tests all show a game through this one rule.
 * @param options - Game and container sizing rules.
 */
export function viewOf(options: {
  box: { width: number; height: number }
  keep: Rectangle
  size: readonly [number, number]
  grows: Grows
  wholeSteps: boolean
}): Shown {
  const { box, keep, size, grows, wholeSteps } = options
  const scale = fitScale(keep.width, keep.height, size[0], size[1], wholeSteps)
  const across = along(
    box.width,
    keep.left,
    keep.width,
    size[0],
    scale,
    grows === 'both' || grows === 'wider',
    wholeSteps,
  )
  const down = along(
    box.height,
    keep.top,
    keep.height,
    size[1],
    scale,
    grows === 'both' || grows === 'taller',
    wholeSteps,
  )
  return {
    scale,
    canvas: { left: across.at, top: down.at, width: across.length, height: down.length },
    origin: [across.origin, down.origin],
    view: { left: across.from, top: down.from, right: across.to, bottom: down.to },
  }
}
