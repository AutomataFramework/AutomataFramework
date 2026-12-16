// Where the buttons for a thing you can use sit (step 10a, criteria 10 and 10a). Touch first: the buttons go where the
// right thumb already is, beside the game's own touch controls, found by their drawn boxes. Pure: boxes in, boxes out,
// in px from the safe box's top left corner, so the bar never depends on what a play recorded (the game never sees it).
import { clamp } from '@automataframework/core'
import { type Box, type Rect, gapBetween, gridPx } from '../touch-places/places.ts'

/** A touch button's least size, and a key or pad row's height; the small Next is at least this tall. */
export const touchHeight = 48
export const touchWidth = 88
export const keyHeight = 40
const nextHeight = 32
/** How far in from the corner a key or pad row sits; touch sits one grid step in. */
const keyInset = 12
/** How far above the highest touch control on the right half an upright column ends. */
const aboveControls = 12

/**
 * What the bar is asked to place: the safe box; the touch controls as drawn (`controls`, which the bar may hide when it
 * has no room) and the rest it keeps clear of (`others`: the pause button, HUD chips); each action's own width in px;
 * the lit action's index; and the "..." (touch) and Next (keys or pad, 0 for none) widths.
 */
export type BarAsk = {
  box: Box
  controls: Rect[]
  others: Rect[]
  touch: boolean
  widths: number[]
  lit: number
  more: number
  next: number
}
/** The group shown (`from`, `count`), each shown action's box, the "..." or Next box, and the controls hidden under it. */
export type BarPlace = {
  way: 'row' | 'column'
  from: number
  count: number
  buttons: Rect[]
  extra?: Rect
  hidden: number[]
}

type Item = { width: number; height: number }
type Spot = { x: number; y: number }

/** Items in a row, left to right, ending at `right`, standing on `bottom`, each centred on the row's height. */
function rowAt(items: Item[], right: number, bottom: number): Rect[] {
  const high = Math.max(...items.map((item) => item.height))
  let left = right - items.reduce((sum, item) => sum + item.width, 0) - gridPx * (items.length - 1)
  return items.map((item) => {
    const top = bottom - high + (high - item.height) / 2
    const rect = { left, top, right: left + item.width, bottom: top + item.height }
    left = rect.right + gridPx
    return rect
  })
}

/** Items in a column, top to bottom, ending at `bottom`, each right-aligned on `right`. */
function columnAt(items: Item[], right: number, bottom: number): Rect[] {
  let top = bottom - items.reduce((sum, item) => sum + item.height, 0) - gridPx * (items.length - 1)
  return items.map((item) => {
    const rect = { left: right - item.width, top, right, bottom: top + item.height }
    top = rect.bottom + gridPx
    return rect
  })
}

/** The ones of `things` nearer than a grid step to any of `rects`. */
const near = (rects: Rect[], things: Rect[]): Rect[] =>
  things.filter((thing) => rects.some((rect) => gapBetween(rect, thing) < gridPx))

/** A row from the corner, slid left until it is a grid step clear of every one of `things`; none if it runs out. */
function slidRow(items: Item[], box: Box, inset: number, things: Rect[]): Rect[] | undefined {
  let right = box.width - inset
  for (;;) {
    const rects = rowAt(items, right, box.height - inset)
    if ((rects[0]?.left ?? 0) < inset) return undefined
    const inWay = near(rects, things)
    if (inWay.length === 0) return rects
    right = Math.min(right - 1, ...inWay.map((thing) => thing.left - gridPx))
  }
}

/** An upright column ending above the highest control on the right half; none if it meets anything or the top. */
function aboveRow(items: Item[], box: Box, controls: Rect[], things: Rect[]): Rect[] | undefined {
  const right = controls.filter((rect) => rect.left + rect.right > box.width).map((rect) => rect.top - aboveControls)
  const rects = columnAt(items, box.width - gridPx, Math.min(box.height - gridPx, ...right))
  return (rects[0]?.top ?? 0) < gridPx || near(rects, things).length > 0 ? undefined : rects
}

/**
 * Where the bar sits. On touch: a row along the bottom from the bottom right corner, slid left clear of the touch
 * controls (a column above them when the box is upright); with keys or a pad, a row 12 px in from the corner. It shows
 * as many actions as fit, in groups: the group the lit one is in, with "..." last on touch for the next group. The
 * least is one action and "..."; when even that has no room, it keeps its corner and hides the controls under it.
 */
export function barPlace(ask: BarAsk): BarPlace {
  const { box, touch, lit } = ask
  const height = touch ? touchHeight : keyHeight
  const widths = ask.widths.map((width) => (touch ? Math.max(touchWidth, width) : width))
  const upright = touch && box.height > box.width
  const inset = touch ? gridPx : keyInset
  const things = [...ask.controls, ...ask.others]
  const extraOf = (each: number): Item | undefined =>
    touch && each < widths.length
      ? { width: Math.max(touchWidth, ask.more), height }
      : !touch && ask.next > 0
        ? { width: ask.next, height: nextHeight }
        : undefined
  const items = (shown: number[], each: number): Item[] => {
    const extra = extraOf(each)
    return [...shown.map((width) => ({ width, height })), ...(extra ? [extra] : [])]
  }
  const lay = (all: Item[], avoid: Rect[]): Rect[] | undefined =>
    upright ? aboveRow(all, box, ask.controls, avoid) : slidRow(all, box, inset, avoid)
  const widest = widths.toSorted((a, b) => b - a)
  let each = widths.length
  while (each > 1 && !lay(items(widest.slice(0, each), each), things)) each -= 1
  const from = Math.floor(Math.max(0, lit) / Math.max(1, each)) * each
  const count = Math.min(each, widths.length - from)
  const all = items(widths.slice(from, from + count), each)
  // No room anywhere: the corner, over the controls there, which hide while the bar shows.
  const rects = lay(all, things) ?? (upright ? columnAt : rowAt)(all, box.width - inset, box.height - inset)
  const extra = extraOf(each) ? rects.at(-1) : undefined
  const buttons = extra ? rects.slice(0, -1) : rects
  const hidden = ask.controls.flatMap((control, index) => (near(rects, [control]).length > 0 ? [index] : []))
  return { way: upright ? 'column' : 'row', from, count, buttons, ...(extra ? { extra } : {}), hidden }
}

/**
 * Where a thing's marker is drawn, `size` px across: at the thing's place, kept whole inside `picture`, and moved
 * below any HUD chip it would meet (chips sit at the top), so the marker is always seen.
 */
export function markerPlace(at: Spot, size: number, picture: Rect, chips: Rect[]) {
  const half = size / 2
  const x = clamp(at.x, picture.left + half, picture.right - half)
  let y = clamp(at.y, picture.top + half, picture.bottom - half)
  for (const chip of chips)
    if (chip.left < x + half && x - half < chip.right && chip.top < y + half && y - half < chip.bottom)
      y = chip.bottom + 4 + half
  return { x, y }
}

/**
 * Where each hollow ring's Hold chip (keys or a pad) is drawn, ring by ring: centred above its marker, below it when above
 * would leave the picture or meet one of `others` (HUD chips, rings) or a chip placed before it, and moved in to stay
 * whole. The lit ring shows no chip, so it takes no room from the rest.
 */
export function holdsPlace(rings: Spot[], lit: number, size: number, chip: Item, picture: Rect, others: Rect[]) {
  const placed: Rect[] = []
  return rings.map((ring, index) => {
    const left = clamp(ring.x - chip.width / 2, picture.left, picture.right - chip.width)
    const at = (top: number): Rect => ({ left, top, right: left + chip.width, bottom: top + chip.height })
    const above = at(ring.y - size / 2 - gridPx - chip.height)
    const clear = above.top >= picture.top && [...others, ...placed].every((other) => gapBetween(above, other) > 0)
    const hold = clear ? above : at(ring.y + size / 2 + gridPx)
    if (index !== lit) placed.push(hold)
    return hold
  })
}
