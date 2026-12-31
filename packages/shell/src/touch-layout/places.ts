import { type Action, type Vector2D, clamp, distance2D } from '@automataframework/core'
import { type TouchPlace, touchSizes } from '../settings/settings.ts'
import { type ArcLevel, type BoxShape, arcLevels, buttonPlaces } from './arcs.ts'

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

export type { BoxShape } from './arcs.ts'

/** The stick starts on the left. Button positions are measured from the right. */
export function firstPlaces(actions: Action[], shape: BoxShape = 'sideways', level = 0): TouchPlace[] {
  const { stick, main, others, arc } = arcLevels[shape][clamp(level, 0, 2)] as ArcLevel
  const [, left, right] = actions.filter((action) => action.kind === 'button')
  const buttons = buttonPlaces(shape, level, arc, left?.label === '←' && right?.label === '→')
  let button = 0
  return actions.map((action): TouchPlace => {
    if (action.kind === 'stick') return { from: 'left', across: stick[0], up: stick[1], size: stick[2] }
    const [across, up] = buttons[button] ?? [0, 0]
    button += 1
    return { from: 'right', across, up, size: button === 1 ? main : others }
  })
}

const sameAs = (a: TouchPlace[], b: TouchPlace[]): boolean => JSON.stringify(a) === JSON.stringify(b)
/** The size level whose drawn layout, in any box shape, a kept layout is; none for a layout a player moved or sized. */
export const arcLevel = (actions: Action[], kept: TouchPlace[]): number | undefined =>
  [0, 1, 2].find((level) =>
    (['sideways', 'upright', 'short'] as const).some((shape) => sameAs(kept, firstPlaces(actions, shape, level))),
  )

/** The kept places, or the drawn layout at their level for this box, or the first places when nothing is kept. */
export function placesFor(
  actions: Action[],
  kept: TouchPlace[],
  shape: BoxShape = 'sideways',
  width = Infinity,
): TouchPlace[] {
  const level = kept.length === actions.length ? arcLevel(actions, kept) : 0
  if (level === undefined) return kept
  const requested = firstPlaces(actions, shape, level)
  const fits = (p: TouchPlace) => p.from === 'left' || p.across + (buttonPx * p.size) / 2 + 2 <= width / 2
  if (shape !== 'upright' || !width || requested.every(fits)) return requested
  const places = firstPlaces(actions, shape)
  for (const place of places) {
    if (place.from === 'left') continue
    const limit = width / 2 - (buttonPx * place.size) / 2 - 2
    place.across = place.size === 1 ? 48 : Math.min(place.across, limit)
  }
  return places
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

// Player-edited positions are physical coordinates. A standard stick uses the
// container's logical start edge until a finger takes it away from home.
export function padStyle(control: Placed, standard: boolean, floating: [number, number] | null) {
  const { place, kind } = control
  const px = pxOf(control)
  const middle = (value: string) => `clamp(${px / 2}px, ${value}, 100% - ${px / 2}px)`
  const left = floating
    ? floating[0] + 'px'
    : middle(place.from === 'left' ? place.across + 'px' : `100% - ${place.across}px`)
  const top = floating ? floating[1] + 'px' : middle(`100% - ${place.up}px`)
  const position = `left:${left};top:${top}`
  if (standard && kind === 'stick') return floating ? position : ''
  const size = standard ? `var(--button-size, ${px}px)` : px + 'px'
  return `width:${size};height:${size};${position}`
}
