import type { Action } from '@automataframework/core'
import { type TouchPlace, touchSizes } from '../settings/settings.ts'

/** A stick and a button, in px across, at size level 1. Both stay over 44 px at the smallest size. */
export const stickPx = 104
export const buttonPx = 80
/** The editor's grid, one move button's push, and the room kept between controls: 8 px. */
export const gridPx = 8

type Kind = 'button' | 'stick'
/** A control's kind and where it sits: what the rules below measure. */
export type Placed = { kind: Kind; place: TouchPlace }
/** The safe box the controls sit in, in px. */
export type Box = { width: number; height: number }
/** A drawn box, in px from the safe box's top left corner. */
export type Rect = { left: number; top: number; right: number; bottom: number }

/** The actions that get an on-screen control: the first stick and the first six buttons in the controls file. */
export function touchActions(actions: Action[]): Action[] {
  const stick = actions.find((action) => action.kind === 'stick')
  const buttons = actions.filter((action) => action.kind === 'button' && action.touch !== false).slice(0, 6)
  return [...(stick ? [stick] : []), ...buttons]
}

/**
 * First places, `across` then `up` in px from the safe box's bottom corners: the stick from the left, the buttons from
 * the right, the main one first, low in the corner, and the others around it (boards 2 and 3 of the mockup). Columns
 * and rows sit 91 px apart, so the layout grown a level smaller or two bigger still keeps 8 px between any two.
 */
const table = {
  upright: {
    stick: [76, 76, 1],
    buttons: [
      [62, 51],
      [62, 142],
      [153, 167],
      [62, 233],
      [153, 258],
      [62, 324],
    ],
  },
  sideways: {
    stick: [76, 76, 1],
    buttons: [
      [62, 51],
      [153, 51],
      [153, 142],
      [62, 142],
      [244, 51],
      [244, 142],
    ],
  },
  short: {
    stick: [66, 64, 0.75],
    buttons: [
      [90, 51],
      [181, 51],
      [272, 51],
      [181, 142],
      [272, 142],
      [363, 51],
    ],
  },
} as const
/** A box held upright, one held sideways, and a sideways box 260 px tall or less (an example's frame on a phone). */
export type BoxShape = keyof typeof table

/** Where the controls sit at first. With one or two buttons both are size 1; from three, the others are smaller. */
export function firstPlaces(actions: Action[], shape: BoxShape = 'sideways'): TouchPlace[] {
  const { stick, buttons } = table[shape]
  const count = actions.filter((action) => action.kind === 'button').length
  let button = 0
  return actions.map((action): TouchPlace => {
    if (action.kind === 'stick') return { from: 'left', across: stick[0], up: stick[1], size: stick[2] }
    const [across, up] = buttons[button] ?? [0, 0]
    button += 1
    return { from: 'right', across, up, size: button === 1 || count < 3 ? 1 : 0.75 }
  })
}

/** The places kept in settings when there is one for each control, else the first places. */
export function placesFor(actions: Action[], kept: TouchPlace[], shape: BoxShape = 'sideways'): TouchPlace[] {
  return kept.length === actions.length ? kept : firstPlaces(actions, shape)
}

/** A control's width in px. */
export const pxOf = ({ kind, place }: Placed): number => (kind === 'stick' ? stickPx : buttonPx) * place.size

/** Where a control is drawn: its middle at its place, held whole inside the box. */
export function drawnBox(control: Placed, box: Box): Rect {
  const { from, across, up } = control.place
  const half = pxOf(control) / 2
  const keep = (at: number, length: number): number => Math.min(length - half, Math.max(half, at))
  const x = keep(from === 'left' ? across : box.width - across, box.width)
  const y = keep(box.height - up, box.height)
  return { left: x - half, top: y - half, right: x + half, bottom: y + half }
}

/**
 * A place moved so its middle is at `x`, `y` (px in the box), on a grid from its corner: 8 px for a drag, whole px
 * for a move button's push. Past the middle of the box it belongs to the other side. Drawn `by` times its distances
 * (a layout shown smaller), it is kept that much farther, so it is drawn at `x`, `y`.
 */
export function moved(place: TouchPlace, x: number, y: number, box: Box, grid = gridPx, by = 1): TouchPlace {
  const from = x < box.width / 2 ? 'left' : 'right'
  const onGrid = (n: number): number => Math.max(0, Math.round(n / by / grid) * grid)
  return { ...place, from, across: onGrid(from === 'left' ? x : box.width - x), up: onGrid(box.height - y) }
}

const levelOf = (size: number): number => Math.max(0, touchSizes.indexOf(size as 1))
const stepped = (size: number, by: number): number =>
  touchSizes[Math.min(touchSizes.length - 1, Math.max(0, levelOf(size) + by))] ?? 1

/** A place one size bigger (`by` 1) or smaller (`by` -1), never past the ends; it stays where it is. */
export const resized = (place: TouchPlace, by: number): TouchPlace => ({ ...place, size: stepped(place.size, by) })

/** The size's level, 0 for the smallest, for its name. */
export const sizeLevel = (place: TouchPlace): number => levelOf(place.size)

/**
 * A layout grown as one: every control `levels` sizes bigger (or smaller), held at the ends, and every distance from
 * its corner multiplied by how much the biggest control grew, so the layout keeps its shape around its corners.
 */
export function grown(places: TouchPlace[], levels: number): TouchPlace[] {
  const biggest = Math.max(...places.map((place) => place.size))
  const by = stepped(biggest, levels) / biggest
  return places.map((place) => ({
    ...place,
    across: place.across * by,
    up: place.up * by,
    size: stepped(place.size, levels),
  }))
}

/** The gap between two boxes along the axis that parts them most (negative when they overlap). */
export const gapBetween = (a: Rect, b: Rect): number =>
  Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom)

/** True when every control is 8 px or more from every other and from the pause button. */
function apart(controls: Placed[], box: Box, pause: Rect): boolean {
  const rects = controls.map((control) => drawnBox(control, box))
  return rects.every(
    (one, index) =>
      gapBetween(one, pause) >= gridPx && rects.slice(index + 1).every((other) => gapBetween(one, other) >= gridPx),
  )
}

/**
 * What is drawn: the kept places when they fit the box, else the same layout a level smaller, then two, down to every
 * control at the smallest size; if they still meet there, the kept places as they are. The kept layout never changes.
 */
export function shown(controls: Placed[], box: Box, pause: Rect): Placed[] {
  const places = controls.map((control) => control.place)
  for (let levels = 0; levels >= -(touchSizes.length - 1); levels -= 1) {
    const tried = grown(places, levels).map((place, at) => ({ kind: controls[at]?.kind ?? 'button', place }))
    if (apart(tried, box, pause)) return levels === 0 ? controls : tried
    if (tried.every(({ place }) => place.size === touchSizes[0])) break
  }
  return controls
}

/** The pause button's box: the safe box's top right 64 by 68 px. */
export const pauseOf = (box: Box): Rect => ({ left: box.width - 64, top: 0, right: box.width, bottom: 68 })

/** The room the controls take at the bottom of the box: up to the highest one's top, and 8 px more. */
export function thumbRoom(controls: Placed[], box: Box): number {
  const tops = controls.map((control) => drawnBox(control, box).top)
  return tops.length === 0 ? 0 : Math.min(box.height, box.height - Math.min(...tops) + gridPx)
}
