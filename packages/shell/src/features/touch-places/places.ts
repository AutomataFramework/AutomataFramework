import { type Action, type Vector2D, clamp, distance2D } from '@automataframework/core'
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

/** A box held upright, one held sideways, and a sideways box 260 px tall or less (an example's frame on a phone). */
export type BoxShape = 'upright' | 'sideways' | 'short'
/**
 * An arc round the main button, in px from the safe box's bottom right corner (the arc mockup): the main button's
 * middle, the inner and outer rings' radii, and the inner ring's first and last angle, in degrees up from straight left.
 */
type Arc = { main: number; inner: number; outer: number; from: number; to: number }
const table: Record<BoxShape, { stick: readonly [number, number, number]; arc: Arc }> = {
  upright: { stick: [76, 76, 1], arc: { main: 62, inner: 92, outer: 152, from: 0, to: 90 } },
  sideways: { stick: [76, 76, 1], arc: { main: 62, inner: 92, outer: 152, from: 0, to: 90 } },
  short: { stick: [66, 64, 0.75], arc: { main: 80, inner: 100, outer: 156, from: -25, to: 55 } },
}

/** The main button's place, then three on the inner ring, then two on the outer ring in the gaps between them. */
function onArc({ main, inner, outer, from, to }: Arc): [number, number][] {
  const step = (to - from) / 2
  const rings: [number, number][] = [
    [inner, from],
    [inner, from + step],
    [inner, to],
    [outer, from + step / 2],
    [outer, to - step / 2],
  ]
  const at = ([radius, degrees]: [number, number]): [number, number] => {
    const angle = (degrees * Math.PI) / 180
    return [Math.round(main + radius * Math.cos(angle)), Math.round(main + radius * Math.sin(angle))]
  }
  return [[main, main], ...rings.map(at)]
}

/** Where the controls sit at first: the stick from the left; the main button size 1, the others smaller round it. */
export function firstPlaces(actions: Action[], shape: BoxShape = 'sideways'): TouchPlace[] {
  const { stick, arc } = table[shape]
  const buttons = onArc(arc)
  let button = 0
  return actions.map((action): TouchPlace => {
    if (action.kind === 'stick') return { from: 'left', across: stick[0], up: stick[1], size: stick[2] }
    const [across, up] = buttons[button] ?? [0, 0]
    button += 1
    return { from: 'right', across, up, size: button === 1 ? 1 : 0.75 }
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
  const keep = (at: number, length: number): number => clamp(at, half, length - half)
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
  touchSizes[clamp(levelOf(size) + by, 0, touchSizes.length - 1)] ?? 1

/** A place one size bigger (`by` 1) or smaller (`by` -1), never past the ends; it stays where it is. */
export const resized = (place: TouchPlace, by: number): TouchPlace => ({ ...place, size: stepped(place.size, by) })

/** The size's level, 0 for the smallest, for its name. */
export const sizeLevel = (place: TouchPlace): number => levelOf(place.size)

/**
 * How many times its distances a layout resized from `before` to `after` is drawn: as much as its smallest control
 * grew. Up, that control grows most, so the gaps hold; down, it shrinks most; and down again undoes up exactly.
 */
export function scaleBetween(before: TouchPlace[], after: TouchPlace[]): number {
  const smallest = before.reduce((least, place, at) => (place.size < (before[least]?.size ?? 0) ? at : least), 0)
  return (after[smallest]?.size ?? 1) / (before[smallest]?.size ?? 1)
}

/**
 * A layout grown as one: every control `levels` sizes bigger (or smaller), held at the ends, and every distance from
 * its corner multiplied by `scaleBetween`, so the layout keeps its shape and its gaps.
 */
export function grown(places: TouchPlace[], levels: number): TouchPlace[] {
  const sized = places.map((place) => ({ ...place, size: stepped(place.size, levels) }))
  const by = scaleBetween(places, sized)
  // `sized` is this call's own copy, so it is changed in place.
  return sized.map((place) => Object.assign(place, { across: place.across * by, up: place.up * by }))
}

/** The gap between two boxes along the axis that parts them most (negative when they overlap). */
export const gapBetween = (a: Rect, b: Rect): number =>
  Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom)

const middleOf = (rect: Rect): Vector2D => ({ x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 })
/** The room between two drawn controls, measured between their circles as they are round (negative when they meet). */
export const roomBetween = (a: Rect, b: Rect): number =>
  distance2D(middleOf(a), middleOf(b)) - (a.right - a.left) / 2 - (b.right - b.left) / 2

/** True when every control is 8 px or more from every other and from the pause button. */
function apart(controls: Placed[], box: Box, pause: Rect): boolean {
  const rects = controls.map((control) => drawnBox(control, box))
  return rects.every(
    (one, index) =>
      gapBetween(one, pause) >= gridPx && rects.slice(index + 1).every((other) => roomBetween(one, other) >= gridPx),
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
