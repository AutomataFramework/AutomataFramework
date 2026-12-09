import type { Action } from '@automataframework/core'
import { type TouchPlace, touchSizes } from '../settings/settings.ts'

/** A stick and a button, in px across, at size level 1. Both stay over 44 px at the smallest size. */
export const stickPx = 104
export const buttonPx = 80
/** One push of a move button: this share of the stage. */
export const nudge = 0.04

/** The actions that get an on-screen control: the first stick and the first four buttons in the controls file. */
export function touchActions(actions: Action[]): Action[] {
  const stick = actions.find((action) => action.kind === 'stick')
  const buttons = actions.filter((action) => action.kind === 'button').slice(0, 4)
  return [...(stick ? [stick] : []), ...buttons]
}

/**
 * Where the controls sit at first: the stick low on the left, the first button on the right with the second low and to
 * its left, as the mockup draws Jump and Run, both below the layout editor's panel on a phone held upright. No two
 * overlap, with 8 px between, from a small phone held upright to a computer, at every size (4-o).
 */
export function firstPlaces(actions: Action[]): TouchPlace[] {
  let button = 0
  const curve: [number, number][] = [
    [0.9, 0.7],
    [0.7, 0.92],
    [0.78, 0.32],
    [0.46, 0.54],
  ]
  return actions.map((action) => {
    if (action.kind === 'stick') return { x: 0.15, y: 0.78, size: 1 }
    const [x, y] = curve[button] ?? [0.86, 0.8]
    button += 1
    return { x, y, size: 1 }
  })
}

/** The places kept in settings when there is one for each control, else the first places. */
export function placesFor(actions: Action[], kept: TouchPlace[]): TouchPlace[] {
  return kept.length === actions.length ? kept : firstPlaces(actions)
}

const clamp = (n: number): number => Math.min(1, Math.max(0, n))

/** The editor's grid: a line every 4% of the stage. */
const gridStep = 0.04
/** A share of the stage on its nearest grid line (to 4 places, so 13 steps is 0.52, not 0.52000000000000002). */
const onGrid = (n: number): number => Number((Math.round(n / gridStep) * gridStep).toFixed(4))

/** A place moved to `x`, `y` (shares of the stage), on the grid and kept on the stage. */
export const moved = (place: TouchPlace, x: number, y: number): TouchPlace => ({
  ...place,
  x: clamp(onGrid(x)),
  y: clamp(onGrid(y)),
})

/** A place one size bigger (`by` 1) or smaller (`by` -1), never past the ends. */
export function resized(place: TouchPlace, by: number): TouchPlace {
  const at = touchSizes.indexOf(place.size as 1)
  const next = Math.min(touchSizes.length - 1, Math.max(0, (at < 0 ? 1 : at) + by))
  return { ...place, size: touchSizes[next] ?? 1 }
}

/** The size's level, 0 for the smallest, for its name. */
export const sizeLevel = (place: TouchPlace): number => Math.max(0, touchSizes.indexOf(place.size as 1))

/** A stick's push from where a finger is: `dx`, `dy` from the stick's middle, as a share of its radius, at most 1 long. */
export function stickPush(dx: number, dy: number, radius: number): [number, number] {
  const x = dx / radius
  const y = dy / radius
  const length = Math.hypot(x, y)
  if (length < 0.2) return [0, 0]
  return length > 1 ? [x / length, y / length] : [x, y]
}
