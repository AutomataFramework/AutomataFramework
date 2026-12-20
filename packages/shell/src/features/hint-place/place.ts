// Where the buttons for a thing you can use sit (step 10a, criteria 10 and 10a). Touch first: the buttons go where the
// right thumb already is, beside the game's own touch controls, found by their drawn boxes. Pure: boxes in, boxes out,
// in px from the safe box's top left corner, so the bar never depends on what a play recorded (the game never sees it).
import { clamp } from '@automataframework/core'
import { type Box, type Rect, gapBetween, gridPx } from '../touch-places/places.ts'

import { type ActionRow, barRoom, touchHeight, touchWidth } from '../hint-row/row.ts'
export { touchHeight, touchWidth }
export const keyHeight = 40
const nextHeight = 32
/** How far in from the corner a key or pad row sits. */
const keyInset = 12

/**
 * What the bar is asked to place: the safe box; the touch controls as drawn (`controls`, which the bar may hide when it
 * has no room) and the rest it keeps clear of (`others`: the pause button, HUD chips); each action's own width in px;
 * the lit action's index; and the reserved touch row or Next width.
 */
export type BarAsk = {
  box: Box
  controls: Rect[]
  others: Rect[]
  touch: boolean
  widths: number[]
  lit: number
  row?: ActionRow | undefined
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

/** The touch row stays put even on the last, incomplete page. */
function touchPlace(ask: BarAsk): BarPlace {
  const { box, controls, widths, lit } = ask
  const { slots, kept } = ask.row ?? barRoom(box, controls, ask.others, touchHeight)
  const each = slots.length - 1
  const from = Math.floor(Math.max(0, lit) / each) * each
  const buttons = widths.slice(from, from + each).map((width, index) => {
    const slot = slots[index]!
    return {
      top: slot.top,
      bottom: slot.bottom,
      right: slot.right,
      left: slot.right - clamp(width, touchWidth, slot.right - slot.left),
    }
  })
  const extra = widths.length > each ? slots.at(-1) : undefined
  const shown = extra ? [...buttons, extra] : buttons
  const hidden = kept
    ? []
    : controls.flatMap((control, index) => (shown.some((rect) => gapBetween(rect, control) < 12) ? [index] : []))
  return {
    way: box.height > box.width ? 'column' : 'row',
    from,
    count: buttons.length,
    buttons,
    ...(extra ? { extra } : {}),
    hidden,
  }
}

/** Keys and gamepads keep as many actions as fit, with Next at the right. */
export function barPlace(ask: BarAsk): BarPlace {
  if (ask.touch) return touchPlace(ask)
  const { box, widths, lit, next } = ask
  const items = (shown: number[]): Item[] => [
    ...shown.map((width) => ({ width, height: keyHeight })),
    ...(next > 0 ? [{ width: next, height: nextHeight }] : []),
  ]
  const lay = (all: Item[]) => slidRow(all, box, keyInset, [...ask.controls, ...ask.others])
  const widest = widths.toSorted((a, b) => b - a)
  let each = widths.length
  while (each > 1 && !lay(items(widest.slice(0, each)))) each--
  const from = Math.floor(Math.max(0, lit) / Math.max(1, each)) * each
  const all = items(widths.slice(from, from + each))
  const buttons = lay(all) ?? rowAt(all, box.width - keyInset, box.height - keyInset)
  const extra = next > 0 ? buttons.pop() : undefined
  return { way: 'row', from, count: buttons.length, buttons, ...(extra ? { extra } : {}), hidden: [] }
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
